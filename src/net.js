// Two-player networking with no server of our own.
// 1. Both devices listen on a topic (derived from the room code) on several public MQTT relays.
// 2. They use it to set up a direct WebRTC link. Many phone networks refuse that, so the relays must be good enough to play on:
//    messages are packed into about ten packets a second, sent through the two quickest relays at once, and anything important is repeated until confirmed.
// 3. A lobby lets two people on the same site find each other without typing a code. The room code is only handed over after a yes.
// Everything is encrypted with a key derived from the room code, so relays only see random bytes.
import { Emitter, clamp } from './util.js';
import { BROKERS, Relay } from './mqtt.js';
export { mq } from './mqtt.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], GAP = 95, BIG = 9000;
const te = new TextEncoder(), td = new TextDecoder(), clock = () => performance.now(), rid = (n) => Math.random().toString(36).slice(2, 2 + n);
const b64 = (u) => btoa(String.fromCharCode(...u)), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// ---------------------------------------------------------------- room codes and encryption
const WORDS = ['PAW', 'CUDDLE', 'MOCHI', 'PEACH', 'COOKIE', 'STAR', 'MOON', 'BERRY', 'HONEY', 'CLOUD', 'CHERRY', 'MANGO', 'BUBBLE', 'WAFFLE', 'PICKLE', 'TOFFEE', 'NOODLE', 'PEPPER', 'SUNNY', 'PIXEL', 'COCOA', 'LUCKY', 'DAISY', 'MAPLE'];
export function newCode() { const r = crypto.getRandomValues(new Uint32Array(3)); return `${WORDS[r[0] % WORDS.length]}-${WORDS[r[1] % WORDS.length]}-${1000 + (r[2] % 9000)}`; }
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
async function keys(code) {
  const base = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']); const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('kitty-and-wolfie-v2'), iterations: 60000 }, base, 512));
  return { topic: 'kw2/' + [...bits.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(32, 64), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
async function seal(key, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(o)))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return u; }
async function unseal(key, u) { return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)))); }
// One-time keys, so the room code can cross the open lobby without anyone else reading it.
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const pair = async () => { const k = await crypto.subtle.generateKey(EC, false, ['deriveKey']); return { priv: k.privateKey, pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))) }; };
const shared = async (priv, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(pub), EC, false, []) }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

// Events: status(mode), join(peer hello), leave(), msg(kind, data), near(), asked({id, who, dev}), declined(who), code(room code)
export class Net extends Emitter {
  constructor(id, hello, site = '', dev = 'computer') {
    super(); Object.assign(this, { id, hello, site, dev, peer: null, relays: [], seq: 0, seen: new Map(), gone: new Map(), n: rid(6), mode: 'off', born: clock(), rtt: 0, bytes: 0, code: null, direct: false, hc: 0, near: new Map(), knocks: new Map(), given: new Map(), asked: null, lobbyOn: false }); this.clean();
  }
  get online() { return !!this.peer; }
  get host() { return !this.peer || this.id < this.peer.id; }
  get ups() { return this.relays.filter((r) => r.up).length; }
  clean() { this.rel = []; this.fast = new Map(); this.acks = new Set(); this.echo = new Map(); this.sent = -1e9; }

  // ---------------------------------------------------------------- connections
  makeRelay(b) { return new Relay(b, (d, r, t) => this.recv(d, r, t), () => this.relayState()); }
  open() { clearTimeout(this.shut); if (!this.relays.length) this.relays = BROKERS.map((b) => this.makeRelay(b)); if (!this.timer) this.timer = setInterval(() => this.tick(), 1000); }
  stop() { clearInterval(this.timer); clearTimeout(this.pt); clearTimeout(this.ht); this.timer = this.pt = this.ht = 0; this.relays.forEach((r) => r.close()); this.relays = []; }
  idle() { clearTimeout(this.shut); this.shut = setTimeout(() => { if (!this.code && !this.lobbyOn) this.stop(); }, 300); }
  async join(code) {
    this.leave(true); if (!globalThis.crypto || !crypto.subtle) throw new Error('insecure'); this.code = code; const k = await keys(code); if (this.code !== code) return; this.key = k.key; this.topic = k.topic; this.t0 = clock(); this.hc = 0; this.setMode('connecting');
    this.open(); this.relays.forEach((r) => { r.sub(k.topic); r.sub(k.topic + '/' + this.id); }); if (this.ups) this.setMode('waiting');
  }
  leave(quiet) {
    if (this.peer) this.post('bye', 0, 'all'); const t = this.topic, had = this.peer; this.closeRtc(); this.peer = null; this.code = this.topic = null; this.clean(); if (t) this.relays.forEach((r) => { r.unsub(t); r.unsub(t + '/' + this.id); });
    if (had) { this.emit('leave'); this.lobbyBack(); } if (!quiet) this.setMode('off'); this.idle();
  }
  wake() { this.relays.forEach((r) => r.wake()); this.hc = 2; if (this.timer) this.tick(); }
  setMode(m) { if (this.mode !== m) { this.mode = m; this.emit('status', m); } }
  relayState() { if (this.code && this.topic && !this.peer && this.mode !== 'full') this.setMode(this.ups ? 'waiting' : 'connecting'); if (this.ups && !this.ht) this.ht = setTimeout(() => { this.ht = 0; if (this.code) this.hi(); if (this.lobbyOn && !this.peer) this.call('who'); }, 60); }
  rl() { return this.relays.map((r) => (r.up ? Math.max(1, Math.round(r.ms || 300)) : 0)); }
  hi(re) { this.post('hi', { ...this.hello(), re: re ? 1 : 0, pw: this.peer ? this.peer.id : 0, up: Math.round(clock() - this.born), rl: this.rl() }, 'all'); }
  tick() {
    const n = clock(); this.lobbyTick(n); if (!this.code || !this.topic) return;
    if (!this.peer) { if (++this.hc % 3 === 0) this.hi(); if (this.mode === 'full' && n - this.fullAt > 9000) this.setMode('waiting'); if (!this.ups && n - this.t0 > 12000) this.setMode('blocked'); return; }
    if (n - this.peer.last > 14000) { this.drop(); return; } if (n - this.peer.last > 4000) this.hi(1);
    if (this.direct && n - this.dAt > 2600) { this.direct = false; this.setMode('relay'); } // the link went silent: carry on through the relays at once
    const d = { t: n, rl: this.rl() }; if (this.dc && this.dc.readyState === 'open') this.wireSend(this.dc, { f: this.id, n: this.n, s: ++this.seq, k: 'ping', d }); if (!this.direct || ++this.hc % 4 === 0) this.post('ping', d, 'all');
    if (this.pc && !this.direct && this.offerer && this.pc.signalingState === 'have-local-offer' && this.sdpT && n - this.sdpT > 900) this.sendSdp(); if (!this.direct && this.offerer && this.peer.ok && n - (this.rtcT || 0) > ((this.rtcN || 0) < 5 ? 13000 : 60000)) this.startRtc();
  }
  drop() { this.closeRtc(); this.peer = null; this.clean(); this.setMode(this.ups ? 'waiting' : 'connecting'); this.emit('leave'); this.lobbyBack(); }

  // ---------------------------------------------------------------- sending
  // how: 'all' = every relay, now (greetings). 'fast' = only the newest of its kind matters (positions). Otherwise repeated until confirmed.
  post(k, d, how) {
    const s = ++this.seq; if (how === 'all') { this.shout({ f: this.id, n: this.n, s, k, d }); return; } if (!this.peer) return;
    if (how === 'fast') this.fast.set(k, [s, k, d]); else this.rel.push({ s, k, d, z: (JSON.stringify(d) || '').length + 20, t: -1e9, c: 0 }); this.soon(0);
  }
  soon(wait) {
    const left = Math.max(wait, this.direct ? 0 : GAP - (clock() - this.sent)); if (left > 0) { const at = clock() + left; if (this.pt && this.ptAt <= at + 2) return; clearTimeout(this.pt); this.ptAt = at; this.pt = setTimeout(() => { this.pt = 0; this.flush(); }, left); return; }
    if (this.mt) return; this.mt = 1; queueMicrotask(() => { this.mt = 0; this.flush(); }); // everything posted in this game step travels together
  }
  flush() {
    if (!this.peer) return; const n = clock(), rto = this.direct ? 2500 : clamp(this.rtt * 1.5 + 120, 320, 2500), list = []; let size = 0, more = 0, next = 1e9;
    for (const m of this.rel) { const due = m.t + rto * (1 + Math.min(m.c, 6) * 0.35); if (due > n) { next = Math.min(next, due - n); continue; } if (size && size + m.z > BIG) { more = 1; break; } m.t = n; m.c++; size += m.z; list.push([m.s, m.k, m.d, 1]); next = Math.min(next, rto); }
    if (!this.direct && this.live) { const l = this.live(); if (l) this.fast.set(l[0], [++this.seq, ...l]); }
    const quick = [...this.fast.values()], a = [...this.acks]; this.fast.clear(); this.acks.clear(); this.sent = n; const o = { f: this.id, n: this.n };
    if (this.direct) { const u = this.dcU && this.dcU.readyState === 'open' && this.dcU.bufferedAmount < 60000 ? this.dcU : null; if (quick.length) this.wireSend(u || this.dc, { ...o, m: quick }); if (list.length || a.length) this.wireSend(this.dc, { ...o, a, m: list }); }
    else if (list.length || quick.length || a.length) this.relaySend({ ...o, a, m: [...list, ...quick] }); if (more) this.soon(GAP); else if (next < 1e9) this.soon(next);
  }
  wireSend(ch, o) { if (!ch || ch.readyState !== 'open' || ch.bufferedAmount > 400000) return; const m = JSON.stringify(o); this.bytes += m.length; try { ch.send(m); } catch { /* closing */ } }
  // Every relay has a budget per second. Greetings may overdraw it a little.
  may(r, n, force) { const cap = 2; r.tok = r.tt ? Math.min(cap, r.tok + ((n - r.tt) * r.b.r) / 1000) : cap; r.tt = n; if (r.tok < 1 && !force) return false; r.tok--; return true; }
  // Quickest first: our own way to the relay plus the friend's. Relays that swallow messages sink down the list.
  best() { const p = (this.peer && this.peer.rl) || [], sc = (r, i) => (r.ms || 300) + (p[i] || 300) + Math.max(0, (r.wait || 0) - 1) * 250; const l = this.relays.map((r, i) => [r, sc(r, i), p[i] !== 0]).filter((x) => x[0].up); const both = l.filter((x) => x[2]); return (both.length ? both : l).sort((x, y) => x[1] - y[1]).map((x) => x[0]); }
  async relaySend(o) { const t = this.topic + '/' + this.peer.id, u = await seal(this.key, o), n = clock(); let left = 2; for (const r of this.best()) { if (!left) break; if (this.may(r, n) && r.send(t, u)) { left--; this.bytes += u.length; } } }
  async shout(o) { const t = this.topic, key = this.key; if (!t) return; const rs = this.relays, u = await seal(key, o), n = clock(); if (o.k === 'ping') { this.echo.set(b64(u.slice(0, 9)), n); if (this.echo.size > 20) this.echo.delete(this.echo.keys().next().value); } for (const r of rs) if (r.up) { this.may(r, n, true); if (r.send(t, u)) { this.bytes += u.length; if (o.k === 'ping') r.wait = (r.wait || 0) + 1; } } }

  // ---------------------------------------------------------------- receiving
  async recv(d, r, t) {
    try {
      if (this.lk && t === this.lk.topic) { this.lob(await unseal(this.lk.key, d)); return; } if (!this.topic || !t.startsWith(this.topic)) return;
      const e = this.echo.get(b64(d.slice(0, 9))); if (e) { const ms = clock() - e; r.ms = r.ms ? r.ms * 0.7 + ms * 0.3 : ms; r.wait = 0; return; } this.take(await unseal(this.key, d));
    } catch { /* not ours or damaged */ }
  }
  take(o) {
    if (!o || !Array.isArray(o.m)) { this.handle(o); return; } const p = this.peer; if (!p || p.n !== o.n || o.f === this.id) return; p.last = clock(); // unknown friend: not confirmed, so it comes again
    if (o.a && o.a.length) this.rel = this.rel.filter((m) => !o.a.includes(m.s)); let ack = 0; for (const [s, k, d, sure] of o.m) { if (sure) { this.acks.add(s); ack = 1; } this.handle({ f: o.f, n: o.n, s, k, d }); } if (ack && this.peer) this.soon(40);
  }
  once(m) { let w = this.seen.get(m.n); if (!w) this.seen.set(m.n, (w = new Set())); if (w.has(m.s)) return false; w.add(m.s); if (w.size > 3000) this.seen.set(m.n, new Set([...w].slice(-1500))); return true; }
  // A copied browser tab copies our id too. Then the two would ignore each other, so take a new one.
  twin(m) { if (m.n === this.n || this.peer || clock() - this.born < 2500) return; if ((this.tw = (this.tw || 0) + 1) < 2) return; this.tw = 0; const old = this.id; this.id = rid(8); if (this.topic) this.relays.forEach((r) => { r.unsub(this.topic + '/' + old); r.sub(this.topic + '/' + this.id); }); this.emit('id', this.id); }
  // Relays may deliver late, twice or out of order. n is random per page load, s counts up within it.
  handle(m) {
    if (!m || typeof m.k !== 'string') return; if (m.f === this.id) { if (m.k === 'hi') this.twin(m); return; } if (!this.once(m)) return;
    if (m.s <= (this.gone.get(m.n) || 0)) return; // sent before they said goodbye
    const now = clock();
    if (m.k === 'hi') {
      if (m.d.pw && m.d.pw !== this.id) { if (!this.peer) this.full(); return; } // already playing with someone else
      if (this.peer && this.peer.id !== m.f) { if (now - this.peer.last < 6000) { this.post('full', { to: m.f }, 'all'); return; } this.drop(); }
      const fresh = !this.peer || this.peer.n !== m.n, knows = m.d.pw === this.id;
      if (!fresh) { this.peer.rl = m.d.rl; this.peer.last = now; if (!m.d.re) this.hi(1); this.ack(m.s, knows); return; }
      if (this.peer) { this.gone.set(this.peer.n, Infinity); this.closeRtc(); } // same friend, page reloaded
      this.clean(); this.peer = { id: m.f, n: m.n, last: now, rl: m.d.rl, as: 0, ok: 0 }; this.hi(1); this.older = now - this.born > m.d.up; this.offerer = this.id > m.f; this.lobbyGone(); this.setMode('relay'); this.emit('join', m.d); this.ack(m.s, knows); return;
    }
    if (m.k === 'full') { if (m.d.to === this.id && !this.peer) this.full(); return; }
    if (m.k === 'bye') { this.gone.set(m.n, m.s); if (this.peer && this.peer.n === m.n) this.drop(); return; }
    if (!this.peer || this.peer.n !== m.n) return; this.peer.last = now;
    if (m.k === 'ping') { this.peer.rl = m.d.rl; this.ack(m.s, true); this.post('pong', m.d.t, 'fast'); return; } if (m.k === 'pong') { const ms = now - m.d; this.rtt = this.rtt ? this.rtt * 0.7 + ms * 0.3 : ms; return; } if (m.k === 'sdp') { this.onSdp(m.d); return; }
    this.emit('msg', m.k, m.d);
  }
  full() { this.fullAt = clock(); this.setMode('full'); }
  // Does the friend see us too? Only then is a direct link worth trying. If they lost us, start over.
  ack(s, ok) { const p = this.peer; if (!p || s < p.as) return; p.as = s; if (ok && !p.ok) { p.ok = 1; this.rtcN = 0; if (this.offerer) setTimeout(() => this.peer === p && this.startRtc(), 150); } else if (!ok && p.ok) { p.ok = 0; this.closeRtc(); this.setMode('relay'); } }

  // ---------------------------------------------------------------- lobby: who else is waiting on this site?
  waiting(me) { return [...this.near.values()].sort((a, b) => (a.who === me) - (b.who === me)); } // the other character first
  async lobby(on) {
    if (on === this.lobbyOn) return; this.lobbyOn = on; if (!on) { if (this.lk) this.relays.forEach((r) => r.unsub(this.lk.topic)); this.near.clear(); this.asked = null; this.idle(); return; }
    if (!globalThis.crypto || !crypto.subtle) { this.lobbyOn = false; return; } const k = this.lk || (await keys('lobby of ' + this.site)); if (!this.lobbyOn) return; this.lk = k; this.open(); if (!this.peer) this.relays.forEach((r) => r.sub(k.topic));
  }
  lobbyGone() { if (this.lobbyOn && this.lk) { this.call('gone'); this.relays.forEach((r) => r.unsub(this.lk.topic)); } this.near.clear(); this.knocks.clear(); this.given.clear(); this.asked = null; this.emit('near'); }
  lobbyBack() { if (this.lobbyOn && this.lk) this.relays.forEach((r) => r.sub(this.lk.topic)); }
  async call(k, d) { if (!this.lk) return; const rs = this.relays, u = await seal(this.lk.key, { ...d, f: this.id, n: this.n, s: ++this.seq, k }), n = clock(); for (const r of rs) if (r.up) { this.may(r, n, true); r.send(this.lk.topic, u); } }
  here() { if (this.lobbyOn && this.code && !this.peer) this.call('here', { who: this.hello().who, dev: this.dev }); }
  lobbyTick(n) {
    if (!this.lobbyOn || this.peer) return; if ((this.lc = (this.lc || 0) + 1) % 4 === 0) this.here(); let ch = 0; for (const [i, p] of this.near) if (n - p.at > 13000) { this.near.delete(i); ch = 1; } if (ch) this.emit('near');
    const a = this.asked; if (a && a.pub) { if (n - a.t > 90000) { this.asked = null; this.emit('near'); } else if (this.lc % 2 === 0) this.knock(); }
  }
  lob(m) {
    if (!m || !this.lobbyOn || this.peer) return; if (m.f === this.id) { if (m.k === 'here') this.twin(m); return; } if (!this.once(m)) return; const id = m.f, who = m.who === 'kitty' ? 'kitty' : 'wolfie', dev = m.dev === 'phone' ? 'phone' : 'computer';
    if (m.k === 'who') { clearTimeout(this.lt); this.lt = setTimeout(() => this.here(), 40 + Math.random() * 80); } else if (m.k === 'here') { const o = this.near.get(id); if (!o && this.near.size > 7) return; this.near.set(id, { id, who, dev, at: clock() }); if (!o || o.who !== who) this.emit('near'); } else if (m.k === 'gone') { const o = this.near.get(id); this.knocks.delete(id); if (this.near.delete(id)) this.emit('near'); if (this.asked && this.asked.id === id) { this.asked = null; this.emit('declined', o ? o.who : who); } }
    if (m.to !== this.id) return;
    if (m.k === 'knock') { if (this.given.has(id)) { this.call('code', this.given.get(id)); return; } const had = this.knocks.has(id); this.knocks.set(id, { id, who, dev, pub: m.pub }); if (this.asked && this.asked.id === id) { if (this.id < id) this.accept(id); } else if (!had) this.emit('asked', { id, who, dev }); }
    else if (m.k === 'code' && this.asked && this.asked.id === id && this.asked.priv) { const a = this.asked; (async () => { try { const c = await unseal(await shared(a.priv, m.pub), un64(m.c)); if (this.asked !== a) return; this.asked = null; this.emit('code', cleanCode(c)); } catch { /* not meant for us */ } })(); }
    else if (m.k === 'no' && this.asked && this.asked.id === id) { this.asked = null; this.emit('declined', who); }
  }
  knock() { const a = this.asked; if (a && a.pub) this.call('knock', { to: a.id, who: this.hello().who, dev: this.dev, pub: a.pub }); }
  // Ask someone in the lobby to play. If they asked us first, that is a yes from both.
  async ask(id) { if (this.knocks.has(id) && this.code) { this.accept(id); return; } const a = (this.asked = { id, t: clock() }); Object.assign(a, await pair()); if (this.asked === a) this.knock(); }
  async accept(id) { const k = this.knocks.get(id); if (!k || !this.code) return; const me = await pair(), c = b64(await seal(await shared(me.priv, k.pub), this.code)); if (this.asked && this.asked.id === id) this.asked = null; const g = { to: id, pub: me.pub, c }; this.given.set(id, g); this.call('code', g); }
  decline(id) { this.knocks.delete(id); this.call('no', { to: id, who: this.hello().who }); }

  // ---------------------------------------------------------------- WebRTC
  closeRtc() { this.direct = false; if (this.pc) { this.pc.onconnectionstatechange = null; this.pc.close(); } this.pc = this.dc = this.dcU = null; this.sdpT = 0; this.offer = null; }
  linked(pc) { if (this.pc !== pc || !this.peer || !this.dc || this.dc.readyState !== 'open') return; this.dAt = clock(); if (!this.direct) { this.direct = true; this.rtcN = this.rtt = 0; this.setMode('direct'); } }
  sendSdp() { const l = this.pc && this.pc.localDescription; if (l) { this.sdpT = clock(); this.post('sdp', { type: l.type, sdp: l.sdp }, 'all'); } }
  makePc() { this.closeRtc(); if (typeof RTCPeerConnection === 'undefined') return null; const pc = (this.pc = new RTCPeerConnection({ iceServers: ICE })); pc.onconnectionstatechange = () => { if (this.pc !== pc) return; const s = pc.connectionState; if (s === 'failed' || s === 'closed') { this.closeRtc(); this.rtcT = clock() - 10000; if (this.peer) this.setMode('relay'); } else if (s === 'disconnected') { this.direct = false; if (this.peer) this.setMode('relay'); } else if (s === 'connected') this.linked(pc); }; return pc; }
  wire(ch) { const pc = this.pc; if (ch.label === 'u') this.dcU = ch; else this.dc = ch; ch.onmessage = (e) => { if (this.pc !== pc) return; this.linked(pc); try { this.take(JSON.parse(e.data)); } catch { /* ignore */ } }; ch.onopen = () => this.linked(pc); ch.onclose = () => { if (this.pc === pc && ch.label !== 'u') { this.direct = false; if (this.peer) this.setMode('relay'); } }; if (ch.readyState === 'open') this.linked(pc); }
  gather(pc) { return new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; }); }
  async startRtc() { if (this.direct) return; this.rtcT = clock(); this.rtcN = (this.rtcN || 0) + 1; const pc = this.makePc(); if (!pc) return; try { this.wire(pc.createDataChannel('r')); this.wire(pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc); if (this.pc === pc) this.sendSdp(); } catch { this.closeRtc(); } }
  async onSdp(d) { try { if (d.type === 'offer') { if (this.pc && this.offer === d.sdp) { if (this.sdpT) this.sendSdp(); return; } const pc = this.makePc(); if (!pc) return; this.offer = d.sdp; pc.ondatachannel = (e) => this.wire(e.channel); await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc); if (this.pc === pc) this.sendSdp(); } else if (this.pc && this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription(d); } catch { this.closeRtc(); } }
}
