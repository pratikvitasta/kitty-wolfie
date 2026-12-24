// Everything drawn on top of the world: HUD, bubbles, markers, talking. Panels live in panels.js.
import * as THREE from '../vendor/three.module.min.js';
import { h, icon, img, heartSvg } from './dom.js';
import { FORMS, FORM_LIST } from './characters.js';
import { SKILLS } from './abilities.js';
import { DEF, blockIcon } from './blocks.js';
import { NPCS, QUESTS } from './quests.js';
import { portrait } from './portraits.js';
import { clamp, dist2, wrapA } from './util.js';
import { panels } from './panels.js';
import { dance } from './dance.js';

const KEYS = { build: 'F', map: 'M', bag: 'I', emo: 'G', menu: 'Esc' };
const HINTS = {
  move: ['WASD to walk, mouse to look, Space to jump. Click the game to grab the mouse.', 'Left thumb walks. Drag on the right to look around.'],
  forms: ['Press 1 to 4 to change shape.', 'Tap a picture below to change shape.'],
  build: ['Left click breaks, right click places. 1 to 8 or the wheel picks a block, B shows all blocks.', 'Tap a spot to place a block. Tap the hammer to break instead.'],
  fly: ['Space twice to take off. Space goes up, C goes down.', 'Tap jump twice to take off. Hold it to rise, use the arrow to sink.'],
  swim: ['Sirens dive where you look. Space goes up, C goes down.', 'Sirens dive where you look. Hold jump to rise.'],
  climb: ['Persian cats climb. Run into a wall!', 'Persian cats climb. Run into a wall!'],
};
export class UI {
  constructor(G, root) {
    this.G = G; this.root = root; this.v = new THREE.Vector3(); this.bubs = []; this.faces = new Map(); this.stack = []; Object.assign(this, {}); this.last = {};
    const T = (n, ic, label, fn) => h('button.tool.px', { onclick: () => { G.audio.start(); G.audio.sfx('click'); fn(); }, title: label, 'aria-label': label }, icon(ic), h('span.key', null, KEYS[n]));
    this.q = h('button.quest.px', { onclick: () => this.map('quests'), 'aria-label': 'Quests' }); this.duo = h('div.duo', { html: heartSvg('hud') + '<span class="d"></span><span class="net"></span>' }); this.dist = this.duo.querySelector('.d'); this.nets = this.duo.querySelector('.net'); this.fill = [0, 1].map((i) => this.duo.querySelector('.fill' + i)); this.hh = [0, 1].map((i) => this.duo.querySelector('.h' + i)); this.crack = this.duo.querySelectorAll('.crack');
    this.bBuild = T('build', '🧱', 'Build', () => G.build.toggle()); this.tools = h('div.tools', null, this.bBuild, T('map', '🗺️', 'Map', () => this.map()), T('bag', '🎒', 'Bag', () => this.bag()), T('emo', '😊', 'Feelings and chat', () => this.emotes()), T('menu', '⚙️', 'Menu', () => this.menu()));
    this.coin = h('div.coins', null, icon('🪙'), this.cn = h('span')); this.fb = h('div.forms'); this.hotb = h('div.hot', { hidden: true }); this.cx = h('div.ctx'); this.ac = h('div.acts'); this.mk = h('div.marks'); this.ts = h('div.toasts', { role: 'status' }); this.bb = h('div.boss', { hidden: true }, h('b', null, 'King Grump'), h('div.px', null, h('i'))); this.vg = h('div.vig'); this.fd = h('div.fade'); this.st = h('div.stick.idle', null, h('i'));
    this.hud = h('div', { id: 'hud', hidden: true }, this.vg, this.mk, h('div.cross'), this.st, this.q, this.duo, this.tools, this.coin, this.bb, this.ts, this.cx, this.fb, this.hotb, this.ac); root.append(this.hud, this.fd);
    this.mQ = this.marker('⭐'); this.mF = this.marker('💗'); this.mF.b.textContent = '';
  }
  get busy() { return this.stack.length > 0 || this.photoOn || this.dancing; }
  face(k, look) { const key = k + (look ? JSON.stringify(look) : ''); if (!this.faces.has(key)) this.faces.set(key, portrait(this.G.renderer, k, look)); return this.faces.get(key); }
  lookOf(k) { const F = FORMS[k]; return F ? this.G.save.look[F.who] : null; }
  show(v) { this.hud.hidden = !v; if (v) { this.forms(); this.quest(); this.mode(); this.coins(0); this.heart(); } }

  // ---------------------------------------------------------------- pieces
  forms() {
    const G = this.G, me = G.me; document.body.classList.toggle('wolfie', me.who === 'wolfie'); this.fb.replaceChildren(...FORM_LIST[me.who].map((f, i) => h('button.form.px' + (me.form === f ? '.on' : ''), { onclick: () => { G.audio.start(); G.changeForm(i); }, 'aria-label': 'Change into ' + FORMS[f].name, title: FORMS[f].name }, img(this.face(f, this.lookOf(f))), h('span.key', null, i + 1)))); this.skills();
  }
  skills() {
    const G = this.G, S = SKILLS[G.me.form]; const mk = (n, k, ic, label) => { const b = h(`button.act.btn.${n}`, { 'aria-label': label, tabIndex: -1 }, icon(ic), h('i.cd'), k ? h('span.key', null, k) : null, h('small', null, label)); const dn = (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') G.setTouch(true); b.classList.add('dn'); try { b.setPointerCapture(e.pointerId); } catch { /* fine */ } G.input.press(n, true); }, up = () => { b.classList.remove('dn'); G.input.press(n, false); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', (e) => e.preventDefault()); return b; };
    this.ab = { a: mk('a', 'Click', S.a.i, S.a.n), q: mk('q', 'Q', S.q.i, S.q.n), r: mk('r', 'R', S.r.i, S.r.n), jump: mk('jump', '', '⬆️', 'Jump'), down: mk('down', '', '⬇️', 'Down') }; this.ac.replaceChildren(...Object.values(this.ab));
  }
  deny(s) { const b = this.ab[s]; b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); }
  mode() { const on = this.G.build.on; document.body.classList.toggle('build', on); this.fb.hidden = on; this.hotb.hidden = !on; this.bBuild.classList.toggle('on', on); if (on) this.bar(); }
  bar() {
    const b = this.G.build, t = this.G.touch; const seg = h('button.btn' + (b.tool === 'break' ? '.main' : ''), { onclick: () => { b.tool = b.tool === 'break' ? 'place' : 'break'; this.G.audio.sfx('click'); this.bar(); }, 'aria-label': 'Switch between placing and breaking' }, icon(b.tool === 'break' ? '🔨' : '🧱'), b.tool === 'break' ? 'Break' : 'Place');
    this.hotb.replaceChildren(...(t ? [seg] : []), ...b.bar.slice(0, t ? 6 : 8).map((id, i) => h('button.slot.px' + (i === b.slot && b.tool === 'place' ? '.on' : ''), { onclick: () => { b.slot = i; b.tool = 'place'; this.bar(); this.G.audio.sfx('click'); }, title: DEF[id].label, 'aria-label': DEF[id].label }, img(blockIcon(id)), h('span.key', null, i + 1))), h('button.btn', { onclick: () => this.blocks() }, 'All')); if (b.slot >= (t ? 6 : 8)) b.slot = 0;
  }
  quest() {
    const G = this.G, Q = G.quests; if (!Q || !G.running) return; const q = Q.current(), e = G.acts.m.err; let ic, a, b, d = ''; if (q) { const i = Q.stepOf(q), s = q.steps[i]; if (!s) return; ic = q.icon; a = q.name; b = s.text + (s.k === 'count' ? ` (${Math.min(Q.count(s.pre), s.n)} of ${s.n})` : ''); d = s.hint || ''; } else if (e) { ic = '🧺'; a = 'Errand'; b = e.have >= e.n ? `All done! Farmer Bruno has ${e.pay} coins for you` : `${e.text[0].toUpperCase() + e.text.slice(1)} (${e.have} of ${e.n})`; } else { ic = '🏝️'; a = 'Free day'; b = 'Build, race, fish or nap. Farmer Bruno always has work.'; }
    const key = ic + a + b; if (key === this.last.q) return; const first = !this.last.q; this.last.q = key; this.qd = h('span'); this.qa = h('i.arr'); this.q.replaceChildren(icon(ic), h('b', null, a), h('span', null, b, d ? h('span', { style: 'display:block;opacity:.72' }, d) : null), h('em', null, this.qa, this.qd)); if (!first) { this.q.classList.remove('pulse'); void this.q.offsetWidth; this.q.classList.add('pulse'); } this.last.tip = null;
  }
  coins(n) { this.cn.textContent = this.G.acts.m.coins; if (n > 0) { this.coin.classList.remove('up'); void this.coin.offsetWidth; this.coin.classList.add('up'); } }
  got(ic, text) { this.toast(text, ic); }
  toast(text, ic) { const old = this.lastT; if (old && old.text === text && performance.now() - old.t < 3000) return; this.lastT = { text, t: performance.now() }; const e = h('div.toast.px', null, ic ? icon(ic) : null, h('span', null, text)); this.ts.append(e); while (this.ts.children.length > (innerHeight < 480 ? 3 : 4)) this.ts.firstChild.remove(); setTimeout(() => e.classList.add('bye'), 3400); setTimeout(() => e.remove(), 3800); }
  banner(a, b) { if (this.bn) this.bn.remove(); const e = (this.bn = h('div.banner', { role: 'status' }, h('b.px', null, a), b ? h('span', null, b) : null)); this.root.append(e); setTimeout(() => e.remove(), 3700); }
  hint(id) { const t = HINTS[id]; if (!t) return; if (this.hn) this.hn.remove(); const e = (this.hn = h('div.hint.px', null, t[this.G.touch ? 1 : 0])); this.hud.append(e); setTimeout(() => e.remove(), 7500); }
  heart() { this.lvl = this.G.acts.level(); }
  count(c) { const e = h('div.count', null, c); this.root.append(e); setTimeout(() => e.remove(), 800); }
  timer(t, prog, best) { if (t == null) { if (this.tm) this.tm.remove(); this.tm = null; return; } if (!this.tm) { this.tm = h('div.timer.px', null, this.tt = h('span'), this.tp = h('span'), h('button.btn', { onclick: () => this.G.acts.endRace() }, 'Stop')); this.hud.append(this.tm); } this.tt.textContent = t.toFixed(1) + ' s'; this.tp.textContent = prog; void best; }
  reel(f) { if (!f) { if (this.rl) this.rl.remove(); this.rl = null; return; } if (!this.rl) { this.rl = h('div.reel.px', null, h('div.tr', null, this.rz = h('i.zn'), this.rf = h('i.fi')), h('div.pr', null, this.rp = h('i'))); this.hud.append(this.rl); } this.rz.style.cssText = `left:${(f.m - f.sz / 2) * 100}%;width:${f.sz * 100}%`; this.rf.style.left = f.z * 100 + '%'; this.rp.style.width = clamp(f.p, 0, 1) * 100 + '%'; }
  fade(fn) { this.fd.classList.add('on'); setTimeout(() => { fn(); this.fd.classList.remove('on'); }, 2600); }
  stick(x, y, dx, dy) { if (x == null) { this.st.classList.add('idle'); this.st.style.cssText = ''; this.st.firstChild.style.transform = ''; return; } this.st.classList.remove('idle'); this.st.style.left = x + 'px'; this.st.style.top = y + 'px'; this.st.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  lock(v) { document.body.classList.toggle('locked', v); if (!v && this.G.running && !this.busy && !this.G.cut && !this.G.touch && !this.G.input.k.has('AltLeft')) this.freed = performance.now(); }
  tapWorld() { return false; }
  net() { const G = this.G, n = G.net, m = G.mate, nm = m ? (m.who === 'kitty' ? 'Kitty' : 'Wolfie') : ''; const t = { off: '', connecting: 'Connecting…', waiting: `Waiting for ${nm}`, relay: `${nm} is here`, direct: `${nm} is here`, full: 'Room is full', blocked: 'No connection' }[n.mode]; this.nets.textContent = n.lastProblem || t; this.nets.hidden = !t && !n.lastProblem; this.nets.classList.toggle('on', n.online); }

  // Someone is in the lobby, or knocks.
  friend() {
    const G = this.G, n = G.net, nm = (o) => FORMS[o.who].name, no = (this.nope = this.nope || new Set()); let a, b, yes, t, not; const k = G.knock, wait = n.asked && n.near.get(n.asked.id), o = n.waiting(G.me.who).find((x) => !no.has(x.id));
    if (n.online || !G.running) { /* nothing to ask */ } else if (k) { a = `${nm(k)} wants to play with you`; b = `They are on a ${k.dev}.`; t = 'Let them in'; yes = () => G.letIn(k); not = () => { G.knock = null; n.decline(k.id); no.add(k.id); this.friend(); }; } else if (wait) { a = `Asking ${nm(wait)}`; b = 'Waiting for a yes on the other side.'; } else if (o) { a = `${nm(o)} is online`; b = `On a ${o.dev}, waiting for a friend.`; t = 'Play together'; yes = () => G.askFriend(o.id); not = () => { no.add(o.id); this.friend(); }; }
    const key = a + t; if (key === this.frK) return; this.frK = key; if (this.fr) this.fr.remove(); this.fr = null; this.frY = yes; this.frN = not; if (!a) return;
    this.fr = h('div.knock.px', { role: 'status' }, h('b', null, a), h('span', null, b), yes ? h('div', null, h('button.btn.main', { onclick: yes }, h('span.key', null, 'Y'), t), h('button.btn', { onclick: not }, h('span.key', null, 'N'), 'Not now')) : null); this.hud.append(this.fr);
  }

  // ---------------------------------------------------------------- bubbles and markers
  bubble(who, text, hgt = 0, p) { this.bubs = this.bubs.filter((b) => { if (who && b.who === who) { b.e.remove(); return false; } return true; }); const e = h('div.bub', null, h('div.px', null, text)); this.mk.append(e); this.bubs.push({ who, p: p ? { ...p } : null, h: hgt, e, t: 1.8 + text.length * 0.055 }); if (this.bubs.length > 6) this.bubs.shift().e.remove(); }
  marker(ic) { const e = h('div.mk', null, icon(ic), h('b')); this.mk.append(e); return { e, b: e.lastChild, ic: e.firstChild }; }
  project(x, y, z) { const v = this.v.set(x, y, z).project(this.G.cam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, back: v.z > 1 }; }
  place(m, x, y, z, text, edge) { let { x: sx, y: sy, back } = this.project(x, y, z); const W = innerWidth, H = innerHeight; if (back) { sx = W - sx; sy = H - 60; } const out = back || sx < 40 || sx > W - 40 || sy < 40 || sy > H - 40; if (out && !edge) { m.e.hidden = true; return; } if (out) { const l = Math.max(60, W * 0.06); sx = clamp(sx, l, W - l); sy = clamp(sy, H * 0.3, H * (this.G.touch ? 0.4 : 0.62)); } m.e.hidden = false; m.e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%)`; if (m.b.textContent !== text) m.b.textContent = text; }

  // ---------------------------------------------------------------- talking
  talk(lines, onEnd, choices) { const G = this.G; this.close(true); G.cut = { lines, i: -1, onEnd, choices }; document.body.classList.add('talk'); this.tb = h('div.talkbox.px', { onpointerdown: (e) => { if (e.target.closest('.ch')) return; e.stopPropagation(); G.audio.start(); this.talkNext(); } }); this.root.append(this.tb); this.talkNext(); }
  talkNext() {
    const G = this.G, c = G.cut; if (!c) return; if (c.typing) { c.typing = 0; c.p.textContent = c.full; this.talkDone(); return; } if (c.asked) return; if (++c.i >= c.lines.length) return this.talkEnd();
    const [k, text] = c.lines[c.i], who = k === 'kitty' || k === 'wolfie'; c.who = k; const name = who ? FORMS[k].name : k === 'grump' ? 'King Grump' : NPCS[k].n; c.full = text; c.typing = 1; c.n = 0; this.tb.className = 'talkbox px ' + (who ? k : ''); c.p = h('p'); this.tb.replaceChildren(img(this.face(k, this.lookOf(k)), 'face'), h('div.who.px', null, name), c.p); if (who) { const a = G.me.who === k ? G.me : G.mate; a.talk = 1.6; } else if (G.quests.npc[k]) G.quests.npc[k].talk = 0.5 + text.length * 0.035;
  }
  talkDone() { const G = this.G, c = G.cut; c.typing = 0; if (c.i === c.lines.length - 1 && c.choices) { c.asked = 1; this.tb.append(h('div.ch', null, c.choices.map(([t, f], i) => h('button.btn' + (i ? '' : '.main'), { onclick: () => { G.audio.sfx('click'); this.talkEnd(); if (f) f(); } }, t)))); } else this.tb.append(h('i.more')); }
  talkEnd() { const c = this.G.cut; if (!c) return; this.G.cut = null; this.tb.remove(); document.body.classList.remove('talk'); if (c.onEnd) c.onEnd(); this.quest(); }
  typing(dt) { const c = this.G.cut; if (!c || !c.typing) return; c.n += dt * 46; const n = Math.min(c.full.length, c.n | 0); if (n !== c.p.textContent.length) { c.p.textContent = c.full.slice(0, n); if (n % 3 === 0) this.G.audio.sfx('talk'); } if (n >= c.full.length) this.talkDone(); }

  // ---------------------------------------------------------------- panel frame
  open(title, body, { side, foot, onClose, id, money, typing } = {}) {
    const G = this.G; if (G.cut || this.dancing) return; if (document.pointerLockElement) document.exitPointerLock(); G.audio.sfx('open'); this.close(true); const x = h('button.btn', { onclick: () => this.close(), 'aria-label': 'Close' }, '✕'); const m = h('div.modal' + (side ? '.side' : ''), { onpointerdown: (e) => { if (e.target === m) this.close(); } }, h('section.panel.px', { role: 'dialog', 'aria-label': title }, h('header', null, h('h2', null, title), money ? h('span.money', null, icon('🪙'), this.mny = h('span', null, G.acts.m.coins)) : null, x), ...[body].flat(), foot)); this.root.append(m); this.stack.push({ m, onClose, id, typing }); return m;
  }
  close(quiet) { const s = this.stack.pop(); if (!s) return; s.m.remove(); if (s.onClose) s.onClose(); if (!quiet) this.G.audio.sfx('click'); }
  key(c) { if (this.fr && this.frY && !this.busy && !this.G.cut && (c === 'KeyY' || c === 'KeyN')) { (c === 'KeyY' ? this.frY : this.frN)(); return true; } // keys while a panel is open
    if (this.dancing) return this.danceKey(c); if (this.photoOn) { if (c === 'Escape' || c === 'KeyP') { this.photoEnd(); return true; } return false; } const s = this.stack[this.stack.length - 1]; if (!s) return false; if (c === 'Escape' || { map: 'KeyM', bag: 'KeyI', blocks: 'KeyB', emotes: 'KeyG', wardrobe: 'KeyO', quests: 'KeyJ' }[s.id] === c) { this.close(); return true; } return false; }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const G = this.G, L = this.last, me = G.me, m = G.mate; this.typing(dt); if (this.dancing) this.danceTick(dt); const S = L.set || (L.set = {}); const set = (k, v, f) => { if (S[k] !== v) { S[k] = v; f(v); } };
    // heart
    const d = m ? Math.hypot(m.pos.x - me.pos.x, m.pos.y - me.pos.y, m.pos.z - me.pos.z) : 0, k = me.who === 'kitty' ? 0 : 1, gap = d < 7 ? 0 : clamp(0.5 + (d - 7) / 22, 0.5, 3.6); set('gap', Math.round(gap * 5) / 5, (v) => { this.hh[0].style.transform = `translate(${-v}px,${v * 0.12}px) rotate(${-v * 2.4}deg)`; this.hh[1].style.transform = `translate(${v}px,${v * 0.12}px) rotate(${v * 2.4}deg)`; this.hh[0].style.transformOrigin = this.hh[1].style.transformOrigin = '7px 13px'; this.crack.forEach((c) => (c.style.opacity = v ? 1 : 0)); this.duo.classList.toggle('near', !v); });
    set('hp' + k, Math.round(me.hp * 4), (v) => { if (v < (S.hpo ?? 24)) { this.duo.classList.remove('hurt'); void this.duo.offsetWidth; this.duo.classList.add('hurt'); } S.hpo = v; this.fill[k].setAttribute('y', 14 - 1 - (v / 24) * 12); }); if (m) set('hp' + (1 - k), Math.round(m.hp * 4), (v) => this.fill[1 - k].setAttribute('y', 14 - 1 - (v / 24) * 12)); set('low', me.hp <= 2 && !me.ko ? 0.55 : 0, (v) => (this.vg.style.opacity = v)); set('d', d < 7 ? `Friends level ${this.lvl}` : `${Math.round(d)} blocks apart`, (v) => (this.dist.textContent = v));
    const bo = G.mobs.boss, bv = bo && bo.st !== 8 && dist2(bo.pos.x, bo.pos.z, me.pos.x, me.pos.z) < 45; set('bb', !!bv, (v) => (this.bb.hidden = !v)); if (bv) set('bh', Math.max(0, Math.round((bo.hp / bo.c.hp) * 100)), (v) => (this.bb.lastChild.firstChild.style.width = v + '%'));
    // quest direction
    const Q = G.quests, q = Q.current(), st = q && q.steps[Q.stepOf(q)], t = q && Q.target(q); if (this.qa) { this.qa.parentNode.hidden = !t; if (t) { const dd = dist2(t[0], t[2], me.pos.x, me.pos.z); set('qd', Math.round(dd), (v) => (this.qd.textContent = v < 4 ? 'Right here' : v + ' blocks')); const an = wrapA(Math.atan2(t[0] - me.pos.x, t[2] - me.pos.z) - G.camYaw); set('qa', Math.round(-an * 30) / 30, (v) => (this.qa.style.transform = `rotate(${v}rad)`)); } }
    const near = t ? dist2(t[0], t[2], me.pos.x, me.pos.z) : 0; if (t && near > 5 && !G.cut && !(st.tip === 'hug')) this.place(this.mQ, t[0], t[1] + 2.6 + Math.sin(G.now * 3) * 0.15, t[2], Math.round(near) + '', true); else this.mQ.e.hidden = true; if (m && d > 16 && !G.cut && !m.hideFor) this.place(this.mF, m.pos.x, m.pos.y + m.h + 0.8, m.pos.z, m.who === 'kitty' ? 'Kitty' : 'Wolfie', true); else this.mF.e.hidden = true;
    set('tip', st && st.tip === 'form' ? 1 : 0, (v) => this.fb.classList.toggle('tip', !!v));
    // bubbles
    this.bubs = this.bubs.filter((b) => { b.t -= dt; if (b.t <= 0) { b.e.remove(); return false; } const p = b.who ? b.who.pos : b.p, hh = b.who ? b.who.h * Math.max(1, b.who.pop || 1) : b.h, s = this.project(p.x, p.y + hh + 0.45, p.z); b.e.style.display = s.back || G.cam.position.distanceTo(p) > 45 ? 'none' : ''; b.e.style.transform = `translate(${clamp(s.x, 100, innerWidth - 100).toFixed(1)}px,${Math.max(s.y, (b.oh || (b.oh = b.e.offsetHeight || 40)) + (this.bb.hidden ? 72 : 108)).toFixed(1)}px)`; return true; });
    // what E does here
    if (!this.busy && !G.cut && !(G.build.on && G.touch)) { const l = (G.ctx || []).slice(0, G.touch ? 2 : 3), key = l.map((x) => x[1]).join('|') + G.touch; set('ctx', key, () => this.cx.replaceChildren(...l.map((x, i) => h('button.btn' + (i ? '' : '.main'), { onclick: () => G.input.context(i), tabIndex: -1 }, icon(x[0]), x[1], h('kbd', null, 'EXZ'[i]))))); } else set('ctx', '', () => this.cx.replaceChildren());
    // cooldowns
    for (const s of ['a', 'q', 'r']) { const c = (me.cd[me.form + s] || 0) / SKILLS[me.form][s].cd; set('cd' + s + me.form, c > 0.02 && SKILLS[me.form][s].cd > 0.9 ? Math.round(c * 30) / 30 : 0, (v) => { const e = this.ab[s].querySelector('.cd'); e.style.transform = `scaleY(${v})`; }); } set('down', me.fly || (me.water && me.F.aqua) || (me.riding && me.riding.fly) ? 1 : 0, (v) => this.ab.down.classList.toggle('show', !!v)); set('dn' + me.form, 1, () => { S.down = -1; });
  }
}
Object.assign(UI.prototype, panels, dance);
export { QUESTS };
