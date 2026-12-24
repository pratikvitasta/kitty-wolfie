// Two-player networking with no server of our own.
// 1. Both devices join a topic (derived from the room code) on public MQTT brokers.
// 2. They use it to set up a direct WebRTC link. If that fails, messages keep going through the broker.
// Everything is encrypted with a key derived from the room code, so brokers only see random bytes.
import { Emitter } from './util.js';

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const te = new TextEncoder(), td = new TextDecoder();

// ---------------------------------------------------------------- tiny MQTT 3.1.1 client (QoS 0)
export const mq = {
  len(n) { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; },
  str(s) { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; },
  packet(head, body) { return new Uint8Array([head, ...mq.len(body.length), ...body]); },
  connect(id) { return mq.packet(0x10, [...mq.str('MQTT'), 4, 2, 0, 45, ...mq.str(id)]); },
  subscribe(topic) { return mq.packet(0x82, [0, 1, ...mq.str(topic), 0]); },
  publish(topic, data) { const t = mq.str(topic), l = mq.len(t.length + data.length), u = new Uint8Array(1 + l.length + t.length + data.length); u[0] = 0x30; u.set(l, 1); u.set(t, 1 + l.length); u.set(data, 1 + l.length + t.length); return u; },
  // Split a byte stream into packets. Returns [packets, rest].
  parse(buf) {
    const out = []; let i = 0;
    while (i < buf.length) {
      let n = 0, m = 1, j = i + 1, b; do { if (j >= buf.length) return [out, buf.slice(i)]; b = buf[j++]; n += (b & 127) * m; m *= 128; } while (b & 128);
      if (j + n > buf.length) return [out, buf.slice(i)];
      const type = buf[i] >> 4, body = buf.subarray(j, j + n); if (type === 3) { const tl = (body[0] << 8) | body[1], q = (buf[i] >> 1) & 3; out.push({ type, topic: td.decode(body.subarray(2, 2 + tl)), data: body.slice(2 + tl + (q ? 2 : 0)) }); } else out.push({ type, body: body.slice() }); i = j + n;
    }
    return [out, new Uint8Array(0)];
  },
};
class Relay {
  constructor(url, topic, onData, onState) { this.url = url; this.topic = topic; this.onData = onData; this.onState = onState; this.up = false; this.tries = 0; this.dead = false; this.open(); }
  open() {
    if (this.dead) return; let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch { return; } this.ws = ws; ws.binaryType = 'arraybuffer'; let rest = new Uint8Array(0);
    const kill = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => ws.send(mq.connect('kw' + Math.random().toString(36).slice(2, 12)));
    ws.onmessage = (e) => { this.at = Date.now(); const d = new Uint8Array(e.data), b = new Uint8Array(rest.length + d.length); b.set(rest); b.set(d, rest.length); const [ps, r] = mq.parse(b); rest = r; for (const p of ps) { if (p.type === 2) ws.send(mq.subscribe(this.topic)); else if (p.type === 9) { clearTimeout(kill); this.up = true; this.tries = 0; this.onState(); this.ping = setInterval(() => { if (Date.now() - this.at > 60000) ws.close(); else if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 25000); } else if (p.type === 3) this.onData(p.data, this); } };
    ws.onclose = () => { clearTimeout(kill); clearInterval(this.ping); const was = this.up; this.up = false; if (was) this.onState(); if (!this.dead) this.again = setTimeout(() => this.open(), Math.min(15000, 1500 * 2 ** this.tries++)); };
  }
  send(d) { if (this.up && this.ws.readyState === 1 && this.ws.bufferedAmount < 200000) { this.ws.send(mq.publish(this.topic, d)); return true; } return false; }
  // A phone that slept may hold a dead socket: swap it for a new one right away.
  wake() { if (this.dead) return; if (this.up && Date.now() - this.at < 28000) return; const w = this.ws; if (w) { w.onclose = w.onmessage = null; w.close(); } clearInterval(this.ping); clearTimeout(this.again); this.up = false; this.tries = 0; this.open(); }
  close() { this.dead = true; clearTimeout(this.again); if (this.ws) this.ws.close(); }
}

// ---------------------------------------------------------------- room codes
const WORDS = ['PAW', 'CUDDLE', 'MOCHI', 'PEACH', 'COOKIE', 'STAR', 'MOON', 'BERRY', 'HONEY', 'CLOUD', 'CHERRY', 'MANGO', 'BUBBLE', 'WAFFLE', 'PICKLE', 'TOFFEE', 'NOODLE', 'PEPPER', 'SUNNY', 'PIXEL', 'COCOA', 'LUCKY', 'DAISY', 'MAPLE'];
export function newCode() { const r = crypto.getRandomValues(new Uint32Array(3)); return `${WORDS[r[0] % WORDS.length]}-${WORDS[r[1] % WORDS.length]}-${1000 + (r[2] % 9000)}`; }
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

async function keys(code) {
  const base = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']); const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('kitty-and-wolfie-v1'), iterations: 60000 }, base, 512));
  return { topic: 'kw1/' + [...bits.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(32, 64), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}

// Events: status(text state), join(peer hello), leave(), msg(kind, data)
export class Net extends Emitter {
  constructor(id, hello) { super(); this.id = id; this.hello = hello; this.peer = null; this.relays = []; this.seq = 0; this.seen = new Map(); this.gone = new Map(); this.n = Math.random().toString(36).slice(2, 7); this.mode = 'off'; this.born = performance.now(); this.rtt = 0; this.bytes = 0; }
  get online() { return !!this.peer; }
  get host() { return !this.peer || this.id < this.peer.id; }
  async join(code) {
    this.leave(true); if (!globalThis.crypto || !crypto.subtle) throw new Error('insecure'); this.code = code; const k = await keys(code); if (this.code !== code) return; this.key = k.key; this.setMode('connecting');
    this.relays = BROKERS.map((u) => new Relay(u, k.topic, (d, r) => this.recv(d, r), () => this.relayState())); this.t0 = performance.now(); this.timer = setInterval(() => this.tick(), 1000);
  }
  leave(quiet) { if (this.peer) this.post('bye', 0, 'all'); clearInterval(this.timer); const rs = this.relays; this.relays = []; setTimeout(() => rs.forEach((r) => r.close()), 200); this.closeRtc(); const had = this.peer; this.peer = null; this.code = null; if (had) this.emit('leave'); if (!quiet) this.setMode('off'); }
  wake() { this.relays.forEach((r) => r.wake()); this.hc = 2; this.tick && this.code && this.tick(); }
  setMode(m) { if (this.mode !== m) { this.mode = m; this.emit('status', m); } }
  relayState() { const up = this.relays.some((r) => r.up); if (!this.peer) this.setMode(up ? 'waiting' : 'connecting'); if (up) this.hi(); }
  hi(re) { this.post('hi', { ...this.hello(), re: re ? 1 : 0, pw: this.peer ? this.peer.id : 0, up: Math.round(performance.now() - this.born), rl: this.relays.map((r) => (r.up ? 1 : 0)) }, 'all'); }
  tick() {
    const n = performance.now(); if (!this.peer) { if (++this.hc % 3 === 0 || !this.hc) { this.hc = this.hc || 1; this.hi(); } if (!this.relays.some((r) => r.up) && n - this.t0 > 12000) this.emit('status', 'blocked'); return; }
    if (n - this.peer.last > 14000) { this.drop(); return; } if (n - this.peer.last > 5000) this.hi(1);
    this.post('ping', n); if (this.pc && !this.direct && this.offerer && this.pc.signalingState === 'have-local-offer' && this.sdpT && n - this.sdpT > 900) this.sendSdp(); if (!this.direct && this.offerer && this.peer.ok && n - (this.rtcT || 0) > 13000 && (this.rtcN || 0) < 6) this.startRtc();
  }
  drop() { this.closeRtc(); this.peer = null; this.setMode(this.relays.some((r) => r.up) ? 'waiting' : 'connecting'); this.emit('leave'); }

  // how: 'all' every broker, 'fast' may be lost (positions), otherwise best path
  async post(k, d, how) {
    const m = JSON.stringify({ f: this.id, n: this.n, s: ++this.seq, k, d });
    if (how !== 'all' && this.direct) { const ch = how === 'fast' && this.dcU && this.dcU.readyState === 'open' ? this.dcU : this.dc; if (ch && ch.readyState === 'open' && ch.bufferedAmount < 400000) { ch.send(m); this.bytes += m.length; return; } }
    if (!this.key) return; const rs = this.relays, iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, te.encode(m))), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); this.bytes += o.length;
    if (how === 'all') { rs.forEach((r) => r.send(o)); return; } const pr = this.peer && this.peer.rl; let sent = false; for (let i = 0; i < rs.length; i++) if (rs[i].up && (!pr || pr[i])) { sent = rs[i].send(o); if (sent) break; } if (!sent) rs.forEach((r) => r.send(o));
  }
  async recv(d) { try { const t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)); this.handle(JSON.parse(td.decode(t))); } catch { /* not ours or damaged */ } }
  // Relays may deliver late, twice or out of order. n is random per page load, s counts up within it.
  handle(m) {
    if (!m || m.f === this.id || typeof m.k !== 'string') return; let w = this.seen.get(m.n); if (!w) this.seen.set(m.n, (w = new Set())); if (w.has(m.s)) return; w.add(m.s); if (w.size > 600) this.seen.set(m.n, new Set([...w].slice(-300)));
    if (m.s <= (this.gone.get(m.n) || 0)) return; // sent before they said goodbye
    const now = performance.now();
    if (m.k === 'hi') {
      if (m.d.pw && m.d.pw !== this.id) { if (!this.peer) this.emit('status', 'full'); return; } // already playing with someone else
      if (this.peer && this.peer.id !== m.f) { if (now - this.peer.last < 6000) { this.post('full', { to: m.f }, 'all'); return; } this.drop(); }
      const fresh = !this.peer || this.peer.n !== m.n, knows = m.d.pw === this.id;
      if (!fresh) { this.peer.rl = m.d.rl; this.peer.last = now; if (!m.d.re) this.hi(1); this.ack(m.s, knows); return; }
      if (this.peer) { this.gone.set(this.peer.n, Infinity); this.closeRtc(); } // same friend, page reloaded
      this.peer = { id: m.f, n: m.n, last: now, rl: m.d.rl, as: 0, ok: 0 }; this.hi(1); this.older = performance.now() - this.born > m.d.up; this.offerer = this.id > m.f; this.setMode('relay'); this.emit('join', m.d); this.ack(m.s, knows); return;
    }
    if (m.k === 'full') { if (m.d.to === this.id && !this.peer) this.emit('status', 'full'); return; }
    if (m.k === 'bye') { this.gone.set(m.n, m.s); if (this.peer && this.peer.n === m.n) this.drop(); return; }
    if (!this.peer || this.peer.n !== m.n) return; this.peer.last = now;
    if (m.k === 'ping') { this.ack(m.s, true); this.post('pong', m.d, 'fast'); return; } if (m.k === 'pong') { this.rtt = this.rtt ? this.rtt * 0.7 + (now - m.d) * 0.3 : now - m.d; return; } if (m.k === 'sdp') { this.onSdp(m.d); return; }
    this.emit('msg', m.k, m.d);
  }
  // Does the friend see us too? Only then is a direct link worth trying. If they lost us, start over.
  ack(s, ok) { const p = this.peer; if (!p || s < p.as) return; p.as = s; if (ok && !p.ok) { p.ok = 1; this.rtcN = 0; if (this.offerer) setTimeout(() => this.peer === p && this.startRtc(), 150); } else if (!ok && p.ok) { p.ok = 0; this.closeRtc(); this.setMode('relay'); } }

  // ---------------------------------------------------------------- WebRTC
  closeRtc() { this.direct = false; if (this.pc) { this.pc.onconnectionstatechange = null; this.pc.close(); } this.pc = this.dc = this.dcU = null; this.sdpT = 0; this.offer = null; }
  sendSdp() { const l = this.pc && this.pc.localDescription; if (l) { this.sdpT = performance.now(); this.post('sdp', { type: l.type, sdp: l.sdp }, 'all'); } }
  makePc() { this.closeRtc(); if (typeof RTCPeerConnection === 'undefined') return null; const pc = (this.pc = new RTCPeerConnection({ iceServers: ICE })); pc.onconnectionstatechange = () => { if (this.pc !== pc) return; const s = pc.connectionState; if (s === 'failed' || s === 'closed') { this.closeRtc(); this.rtcT = performance.now() - 10000; if (this.peer) this.setMode('relay'); } else if (s === 'disconnected') { this.direct = false; if (this.peer) this.setMode('relay'); } else if (s === 'connected' && this.dc && this.dc.readyState === 'open') { this.direct = true; if (this.peer) this.setMode('direct'); } }; return pc; }
  wire(ch) { const pc = this.pc; if (ch.label === 'u') this.dcU = ch; else this.dc = ch; ch.onmessage = (e) => { try { this.handle(JSON.parse(e.data)); } catch { /* ignore */ } }; const open = () => { if (this.pc === pc && this.dc && this.dc.readyState === 'open') { this.direct = true; if (this.peer) this.setMode('direct'); } }; ch.onopen = open; ch.onclose = () => { if (this.pc === pc && ch.label !== 'u') { this.direct = false; if (this.peer) this.setMode('relay'); } }; if (ch.readyState === 'open') open(); }
  gather(pc) { return new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; }); }
  async startRtc() { if (this.direct) return; this.rtcT = performance.now(); this.rtcN = (this.rtcN || 0) + 1; const pc = this.makePc(); if (!pc) return; try { this.wire(pc.createDataChannel('r')); this.wire(pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc); if (this.pc === pc) this.sendSdp(); } catch { this.closeRtc(); } }
  async onSdp(d) { try { if (d.type === 'offer') { if (this.pc && this.offer === d.sdp) { if (this.sdpT) this.sendSdp(); return; } const pc = this.makePc(); if (!pc) return; this.offer = d.sdp; pc.ondatachannel = (e) => this.wire(e.channel); await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc); if (this.pc === pc) this.sendSdp(); } else if (this.pc && this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription(d); } catch { this.closeRtc(); } }
}
