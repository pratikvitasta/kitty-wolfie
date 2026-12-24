// Keyboard, mouse and touch. Turns them into the player's intents and actions.
import { clamp, wrapA, dist2 } from './util.js';
import { useSkill, SPOT_HINT } from './abilities.js';
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export class Input {
  constructor(G, el) {
    this.G = G; this.el = el; this.k = new Set(); this.ptr = new Map(); this.stick = { x: 0, y: 0, on: false }; this.btn = {}; this.lock = false; this.mouse = { l: 0, r: 0 }; this.jumpQ = 0; this.rep = 0;
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(window, 'keydown', (e) => this.key(e, true)); on(window, 'keyup', (e) => this.key(e, false)); on(window, 'blur', () => { this.k.clear(); this.mouse.l = this.mouse.r = 0; this.btn = {}; });
    on(document, 'pointerlockchange', () => { this.lock = document.pointerLockElement === el; G.ui.lock(this.lock); });
    on(el, 'pointerdown', (e) => this.down(e)); on(window, 'pointermove', (e) => this.move(e)); on(window, 'pointerup', (e) => this.up(e)); on(window, 'pointercancel', (e) => this.up(e, true)); on(el, 'contextmenu', (e) => e.preventDefault());
    on(el, 'wheel', (e) => { e.preventDefault(); if (G.build.on && !e.ctrlKey) { G.build.slot = (G.build.slot + (e.deltaY > 0 ? 1 : 7)) % 8; G.build.tool = 'place'; G.ui.bar(); } else G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 1.1 : 0.91), 0.45, 1.9); }, { passive: false });
    for (const t of ['gesturestart', 'dblclick']) on(document, t, (e) => e.preventDefault(), { passive: false });
  }
  get free() { const G = this.G; return G.running && !G.ui.busy && !G.cut; }
  look(dx, dy, s = 1) { const G = this.G, k = 0.0026 * (G.set.sens || 1) * s; G.camYaw -= dx * k; G.camPitch = clamp(G.camPitch + dy * k * (G.set.invert ? -1 : 1), -1.25, 1.35); G.camIdle = 0; }
  // ---------------------------------------------------------------- keyboard
  key(e, d) {
    const G = this.G; if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) { if (d && e.code === 'Escape') e.target.blur(); return; } const c = e.code; if (!G.running) return;
    if (d && ['Space', 'ArrowUp', 'ArrowDown', 'Tab', 'Slash'].includes(c)) e.preventDefault(); if (!d) { this.k.delete(c); return; } if (e.repeat || e.metaKey || (e.ctrlKey && c !== 'ControlLeft')) return; if (G.ui.key(c)) { e.preventDefault(); return; } if (G.cut) { if (['Space', 'Enter', 'KeyE'].includes(c)) G.ui.talkNext(); return; } if (G.ui.busy) return; this.k.add(c); G.camIdle = 0;
    if (c === 'Space') this.jump(); const n = /^Digit([1-8])$/.exec(c); if (n) { if (G.build.on) { G.build.slot = n[1] - 1; G.build.tool = 'place'; G.ui.bar(); } else if (n[1] <= 4) G.changeForm(n[1] - 1); }
    const f = { KeyQ: () => this.skill('q'), KeyR: () => this.skill('r'), KeyE: () => this.context(0), KeyX: () => this.context(1), KeyZ: () => this.context(2), KeyH: () => G.acts.hug(), KeyF: () => G.build.toggle(), KeyB: () => { G.build.toggle(true); G.ui.blocks(); }, KeyM: () => G.ui.map(), KeyI: () => G.ui.bag(), KeyG: () => G.ui.emotes(), KeyT: () => G.ui.emotes(true), Enter: () => G.ui.emotes(true), KeyP: () => G.ui.photo(), KeyJ: () => G.ui.map('quests'), KeyO: () => G.ui.wardrobe(), Escape: () => G.ui.menu() }[c]; if (f) { e.preventDefault(); f(); }
  }
  // ---------------------------------------------------------------- pointer
  down(e) {
    const G = this.G; if (!G.running) return; G.audio.start(); if (G.cut) { G.ui.talkNext(); return; } if (G.ui.busy && !G.ui.photoOn) { G.ui.close(); return; } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (e.pointerType !== 'touch') { G.setTouch(false); if (G.ui.photoOn) { this.ptr.set(e.pointerId, { look: 1, x: e.clientX, y: e.clientY }); return; } if (!this.lock && !this.noLock && this.el.requestPointerLock) { this.wantLock(); return; } if (e.button === 0) { this.mouse.l = 1; if (!this.lock) this.ptr.set(e.pointerId, { look: 1, x: e.clientX, y: e.clientY }); if (G.build.on) { G.build.cool = 0; G.build.use(G.build.aim(), 'break'); this.rep = 0.28; } } if (e.button === 2) { this.mouse.r = 1; if (G.build.on) { G.build.cool = 0; G.build.use(G.build.aim(), 'place'); this.rep = 0.28; } else this.skill('q'); } if (e.button === 1) { e.preventDefault(); G.build.copy(G.build.aim()); } return; }
    e.preventDefault(); G.setTouch(true); const left = e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.2 && !G.ui.photoOn; if (left && !this.stick.on) { this.stick.on = true; this.ptr.set(e.pointerId, { stick: 1, x: e.clientX, y: e.clientY }); G.ui.stick(e.clientX, e.clientY, 0, 0); } else this.ptr.set(e.pointerId, { look: 1, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mv: 0 });
  }
  wantLock() { try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => { this.noLock = true; }); } catch { this.noLock = true; } }
  move(e) {
    if (this.lock) { if (this.free) this.look(e.movementX, e.movementY); return; } const p = this.ptr.get(e.pointerId); if (!p) return;
    if (p.stick) { let x = e.clientX - p.x, y = e.clientY - p.y; const m = Math.hypot(x, y), R = 52; if (m > R) { p.x += (x / m) * (m - R) * 0.35; p.y += (y / m) * (m - R) * 0.35; x *= R / m; y *= R / m; } this.stick.x = x / R; this.stick.y = -y / R; this.G.ui.stick(p.x, p.y, x, y); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; const looks = [...this.ptr.values()].filter((q) => q.look); if (looks.length === 2) { const [a, b] = looks, d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y); if (d0 > 20) this.G.zoom = clamp(this.G.zoom * (d0 / d1), 0.45, 1.9); p.mv = 99; return; } p.x = e.clientX; p.y = e.clientY; p.mv = (p.mv || 0) + Math.abs(dx) + Math.abs(dy); if (this.free || this.G.ui.photoOn) this.look(dx, dy, e.pointerType === 'touch' ? 2.1 : 1.5);
  }
  up(e, cancel) {
    if (e.pointerType !== 'touch') { if (e.button === 0) this.mouse.l = 0; if (e.button === 2) this.mouse.r = 0; } const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); if (p.stick) { this.stick = { x: 0, y: 0, on: false }; this.G.ui.stick(null); return; }
    const G = this.G; if (!cancel && e.pointerType === 'touch' && this.free && p.mv < 12 && performance.now() - p.t < 350) { if (G.build.on) { const h = G.build.aim((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); if (h) { G.build.cool = 0; G.build.use(h); G.build.flash(h); } else G.toast('Too far away. Step closer.'); } else if (!G.ui.tapWorld(e.clientX, e.clientY)) this.attack(); }
  }
  // on-screen buttons call these
  press(n, d) { const G = this.G; this.btn[n] = d; if (!d) return; G.audio.start(); if (n === 'jump') this.jump(); if (n === 'q' || n === 'r') this.skill(n); if (n === 'a' && !G.acts.fish) this.attack(); }
  // ---------------------------------------------------------------- actions
  jump() { if (!this.free) return; const a = this.G.me; if (this.G.acts.fish) return; if (a.riding) a.int.fly = true; else this.jumpQ = 0.14; }
  context(i) { if (!this.free) return; const l = this.G.ctx || []; if (l[i]) { this.G.audio.sfx('click'); l[i][2](); this.G.ctxT = 0; } }
  target(wide) { // enemy or quest object in front of the camera
    const G = this.G, a = G.me, yaw = G.camYaw, cone = wide ? 1.1 : 0.45; let b = null, bs = 1e9; const test = (x, y, z, r, bonus = 0) => { const d = dist2(x, z, a.pos.x, a.pos.z); if (d > r) return; const an = Math.abs(wrapA(Math.atan2(x - a.pos.x, z - a.pos.z) - yaw)); if (an > (d < 3.5 ? Math.max(cone, 1.9) : cone)) return; const s = d + an * 7 + bonus; if (s < bs) { bs = s; b = [x, y, z]; } };
    const far = ['dragon', 'siren', 'kitty'].includes(a.form) ? 22 : 9; for (const o of G.mobs.list) if (o.c.bad && !o.hide && ![5, 7, 8].includes(o.st)) test(o.pos.x, o.pos.y + o.c.h * 0.55, o.pos.z, far); for (const s of G.quests.spots) if (!s.touch && !(s.f && G.quests.f[s.f]) && s.on() && SPOT_HINT[s.kind][0] === a.form) test(s.p[0], s.p[1], s.p[2], far, 2); return b;
  }
  aim() {
    const G = this.G, a = G.me, t = this.target(G.touch); if (t) return { yaw: Math.atan2(t[0] - a.pos.x, t[2] - a.pos.z), pitch: 0, t }; const c = G.cam, d = a.dir().set(0, 0, 0); c.getWorldDirection(d); const s = c.position.distanceTo(a.mid) + 1, o = c.position, h = G.world.raycast(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s, d.x, d.y, d.z, 40, { solidOnly: true }), k = s + (h ? Math.max(3, h.t) : 40); return { yaw: G.camYaw, pitch: Math.asin(clamp(d.y, -1, 1)), t: [o.x + d.x * k, o.y + d.y * k, o.z + d.z * k] };
  }
  attack() { if (!this.free || this.G.acts.fish || this.G.frozen === this.G.me) return; useSkill(this.G, this.G.me, 'a', this.aim()); }
  skill(s) { if (!this.free || this.G.acts.fish || this.G.frozen === this.G.me) return; const G = this.G; if (!useSkill(G, G.me, s, this.aim()) && (G.me.cd[G.me.form + s] || 0) > 0.3) G.ui.deny(s); }

  update(dt) {
    const G = this.G, a = G.me, I = a.int, k = this.k; I.x = I.z = 0; I.run = I.held = I.down = false; this.rep -= dt; this.hold = false; if (!this.free) { this.jumpQ = 0; I.jump = false; I.pitch = 0; return; }
    let x = this.stick.x, y = this.stick.y; for (const c in MOVE) if (k.has(c)) { x += MOVE[c][0]; y += MOVE[c][1]; } let m = Math.hypot(x, y); if (m < 0.14) { x = y = m = 0; } if (m > 1) { x /= m; y /= m; m = 1; } const touchMove = this.stick.on; this.hold = !!(this.mouse.l || k.has('Space') || k.has('KeyE') || this.btn.a || this.btn.jump);
    if (G.acts.fish) { if (m > 0.5 && G.acts.fish.st === 'wait') G.acts.stopFish(); else return; }
    if (a.charm > 0) { a.charm -= dt; const o = G.mate, dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z; if (Math.hypot(dx, dz) > 1.4) { I.x = dx; I.z = dz; } if (Math.random() < dt * 6) G.fx.hearts(a.pos, 1, 2); return; }
    const s = Math.sin(G.camYaw), c = Math.cos(G.camYaw); I.x = y * s - x * c; I.z = y * c + x * s; I.aim = G.camYaw; I.run = touchMove ? m > 0.86 : k.has('ShiftLeft') || k.has('ShiftRight') || !!G.set.run; I.held = k.has('Space') || !!this.btn.jump; I.down = k.has('KeyC') || k.has('ControlLeft') || !!this.btn.down; const p = 0.26 - G.camPitch; I.pitch = Math.abs(p) < 0.16 ? 0 : clamp(p - Math.sign(p) * 0.16, -1.1, 1.1);
    if (this.jumpQ > 0) { this.jumpQ -= dt; if (a.gnd || a.coyote > 0 || a.sit || a.F.fly || a.F.dbl) { I.jump = true; this.jumpQ = 0; } } else I.jump = false; if (a.riding) I.jump = false;
    if (m > 0.1) G.camIdle = Math.max(G.camIdle, 0); if (this.rep <= 0) { if (G.build.on && !G.touch) { if (this.mouse.l) { this.rep = 0.2; G.build.use(G.build.aim(), 'break'); } else if (this.mouse.r) { this.rep = 0.2; G.build.use(G.build.aim(), 'place'); } } else if ((this.mouse.l && this.lock) || this.btn.a) { this.rep = 0.08; this.attack(); } }
  }
}
