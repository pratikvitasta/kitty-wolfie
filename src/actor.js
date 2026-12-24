// A playable body: physics against the voxel world, forms, riding and presentation.
// Driven by player input, by the computer friend, or by network snapshots.
import * as THREE from '../vendor/three.module.min.js';
import { B, SOLID, LEAFY, DEF, KIND } from './blocks.js';
import { FORMS, FORM_LIST, makeForm } from './characters.js';
import { animate } from './anim.js';
import { clamp, damp, dampA, wrapA, dist2, rand, r2 } from './util.js';
import { W, SEA } from './world.js';

const G9 = 25;
const wet = (b) => b === B.water || b === B.p_kelp;

export class Actor {
  constructor(G, who, look) {
    this.G = G; this.who = who; this.look = look; this.form = who; this.F = FORMS[who];
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.lookY = 0; this.turn = 0;
    this.int = { x: 0, z: 0, run: false, jump: false, held: false, down: false, pitch: 0 };
    this.hp = this.maxHp = 6; this.inv = 0; this.gnd = false; this.water = false; this.fly = false; this.stepV = 0; this.regen = 0;
    this.act = null; this.emo = null; this.cd = {}; this.shield = 0; this.speedUp = 0; this.giant = 0; this.safe = new THREE.Vector3(); this.safeT = 0;
    this.rig = makeForm(this.form, look); G.scene.add(this.rig.g); this.remote = false; this.buf = []; this.time = rand(10);
    this.blob = G.makeBlob(); this.pop = 1; this.sit = null; this.fishing = 0; this.talk = 0; this.coyote = 0; this.jumps = 0;
  }
  get other() { return this === this.G.me ? this.G.mate : this.G.me; }
  get h() { return this.F.h; }
  get mid() { return this._m ? this._m.set(this.pos.x, this.pos.y + this.F.h * 0.55, this.pos.z) : (this._m = new THREE.Vector3(this.pos.x, this.pos.y + this.F.h * 0.55, this.pos.z)); }
  dir(out = new THREE.Vector3(), pitch = 0) { const c = Math.cos(pitch); return out.set(Math.sin(this.yaw) * c, Math.sin(pitch), Math.cos(this.yaw) * c); }

  setLook(look) { this.look = look; this.rebuild(); }
  rebuild() { const o = this.rig, k = o.k; this.rig = makeForm(this.form, this.look); this.rig.phase = o.phase; this.rig.k = k; this.rig.g.position.copy(o.g.position); this.rig.g.rotation.copy(o.g.rotation); this.G.scene.add(this.rig.g); o.dispose(); }
  setForm(form, { fx = true, force = false } = {}) {
    if (form === this.form || !FORMS[form] || FORMS[form].who !== this.who) return false;
    const F = FORMS[form];
    if (!force && !this.remote && this.blocked(this.pos.x, this.pos.y, this.pos.z, F)) {
      let ok = false; for (const up of [0, 1, 2]) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (!this.blocked(this.pos.x + a, this.pos.y + up, this.pos.z + b, F)) { this.pos.x += a; this.pos.y += up; this.pos.z += b; ok = true; break; } if (ok) break; }
      if (!ok) return 'tight';
    }
    const ot = this.other; if (ot && ot.riding === this) ot.dismount(); if (this.riding) this.dismount();
    this.form = form; this.F = F; this.fly = false; this.sit = null; this.emo = null; this.act = null; this.rebuild(); this.pop = 0.25;
    if (fx) this.G.fx.transform(this); return true;
  }

  // ---------------------------------------------------------------- collisions
  // nearest standable spot around x,z (so nobody lands inside a wall or in water)
  free(x, y, z, r = 4, F = this.F) {
    const w = this.G.world; let best = null, bd = 1e9;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const px = a || b ? Math.floor(x + a) + 0.5 : x, pz = a || b ? Math.floor(z + b) + 0.5 : z, py = w.ground(px, pz, Math.min(78, Math.floor(y) + 3)) + 0.02, d = a * a + b * b + (py - y) * (py - y) * 2;
      if (d >= bd || py < 2 || this.blocked(px, py, pz, F) || w.getf(px, py + 0.2, pz) === B.water || w.getf(px, py - 0.4, pz) === B.lava) continue; best = [px, py, pz]; bd = d;
    }
    return best;
  }
  blocked(x, y, z, F = this.F, leafy = F.big) {
    const w = this.G.world, hw = F.hw - 1e-3, y1 = y + F.h - 1e-3;
    for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw); bx++) for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw); bz++) for (let by = Math.floor(y + 1e-3) - 0; by <= Math.floor(y1); by++) {
      const id = w.get(bx, by, bz); let s = SOLID[id]; if (id === B.lava && F.fire) s = 14; if (!s || (leafy && LEAFY[id])) continue; if (y < by + s / 16 - 1e-3) return true;
    }
    return false;
  }
  floorAt(x, y, z, depth = 1.2) { // highest solid top under the feet within depth
    const w = this.G.world, F = this.F, hw = F.hw - 1e-3; let best = -1;
    for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw); bx++) for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw); bz++) for (let by = Math.floor(y); by >= Math.floor(y - depth); by--) { const id = w.get(bx, by, bz); let s = SOLID[id]; if (id === B.lava && F.fire) s = 14; if (s && !(F.big && LEAFY[id])) { const t = by + s / 16; if (t <= y + 0.02 && t > best) { best = t; this.under = id; } break; } }
    return best;
  }

  step(dt) {
    if (this.remote) return this.stepRemote(dt);
    const w = this.G.world, F = this.F, I = this.int, p = this.pos, v = this.vel;
    this.time += dt; this.inv = Math.max(0, this.inv - dt); this.shield = Math.max(0, this.shield - dt); this.speedUp = Math.max(0, this.speedUp - dt);
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.act) { this.act.t += dt / this.act.d; if (this.act.t >= 1) { const a = this.act; this.act = null; if (a.end) a.end(); } }
    if (this.hp < this.maxHp && (this.regen += dt) > 5) { this.regen = 3.6; this.hp = Math.min(this.maxHp, this.hp + 0.5); }
    let mx = I.x, mz = I.z, m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; m = 1; }
    if (this.ko || this.G.frozen === this) { mx = mz = m = 0; I.jump = I.held = false; }
    if ((m > 0.2 || I.jump) && (this.emo || this.sit)) { this.emo = null; if (this.sit) { this.sit = null; p.y += 0.2; I.jump = false; } }
    if (this.riding) { if (I.jump && !this.ko) { this.dismount(); I.jump = false; } else { this.follow(dt); return; } }
    if (this.sit) { v.set(0, 0, 0); this.gnd = true; return; }

    const chest = w.getf(p.x, p.y + F.h * 0.45, p.z), feet = w.getf(p.x, p.y + 0.12, p.z); this.water = wet(chest) || (F.aqua && wet(feet)); this.under = this.under || 0;
    if ((feet === B.lava || chest === B.lava) && !F.fire) { this.hurt(1.5, null, 'hot'); v.y = 12; const a = Math.atan2(this.safe.x - p.x, this.safe.z - p.z); v.x = Math.sin(a) * 9; v.z = Math.cos(a) * 9; this.burn = 0.7; }
    const boost = (this.speedUp > 0 ? 1.45 : 1), slowAct = this.act && this.act.slow ? this.act.slow : 1; let sp = (I.run ? F.run : F.walk) * boost * slowAct;
    // --- flying, swimming, walking
    if (F.fly && I.jump && !this.gnd && !this.fly && !this.water) { this.fly = true; I.jump = false; v.y = Math.max(v.y, 5); this.G.ev.emit('fly', this); }
    const tY = Math.atan2(mx, mz);
    if (this.fly) {
      const s = (I.run ? F.flyRun : F.flyV) * boost, cp = Math.cos(I.pitch), fwd = m > 0.05 ? Math.cos(wrapA(tY - (I.aim ?? tY))) : 0;
      v.x = damp(v.x, mx * s * (fwd > 0 ? cp : 1), 2.6, dt); v.z = damp(v.z, mz * s * (fwd > 0 ? cp : 1), 2.6, dt); v.y = damp(v.y, Math.sin(I.pitch) * s * m * Math.max(0, fwd) + (I.held ? 8 : 0) - (I.down ? 8 : 0), 4, dt); if (p.y > 118 && v.y > 0) v.y = 0;
    } else if (this.water && F.aqua) {
      const s = F.swim * (I.run ? 1.25 : 0.85) * boost, fwd = m > 0.05 ? Math.max(0, Math.cos(wrapA(tY - (I.aim ?? tY)))) : 0; v.x = damp(v.x, mx * s * (fwd ? Math.cos(I.pitch) : 1), 4, dt); v.z = damp(v.z, mz * s * (fwd ? Math.cos(I.pitch) : 1), 4, dt); let ty = Math.sin(I.pitch) * s * m * fwd + (I.held ? 6 : 0) - (I.down ? 6 : 0); const surf = !wet(w.getf(p.x, p.y + F.h * 0.8, p.z)); if (surf && Math.abs(ty) < 1) ty = 0; if (surf && ty > 5) { v.y = Math.min(12.5, 6 + Math.hypot(v.x, v.z) * 0.5); p.y += 0.3; } else v.y = damp(v.y, ty, 5, dt);
    } else if (this.water) {
      const s = sp * (F.big ? 0.75 : 0.55); v.x = damp(v.x, mx * s, 5, dt); v.z = damp(v.z, mz * s, 5, dt); const head = wet(w.getf(p.x, p.y + F.h * 0.82, p.z)); v.y = damp(v.y, I.down ? -4 : I.held ? 4.6 : head ? 2.6 : 0.1, 5, dt); if (I.held && !head) v.y = 6.4;
    } else {
      const acc = this.gnd ? 13 : 4.5; v.x = damp(v.x, mx * sp, acc, dt); v.z = damp(v.z, mz * sp, acc, dt); v.y -= G9 * dt; if (F.small && !this.F.dbl && I.held && v.y < -3) v.y = damp(v.y, -3.5, 3, dt); if (v.y < -34) v.y = -34;
      this.coyote = this.gnd ? 0.12 : this.coyote - dt; if (this.gnd) this.jumps = 0;
      if (I.jump) { if (this.coyote > 0) { v.y = F.jump * (this.speedUp > 0 ? 1.12 : 1); this.coyote = 0; this.gnd = false; this.G.ev.emit('jump', this); } else if (F.dbl && this.jumps < 1) { this.jumps++; v.y = F.jump * 0.95; this.G.ev.emit('jump', this, 2); } }
    }
    I.jump = false;
    // wind lift to the Cloud Castle
    const L = w.spots.lift; if (L && p.y < L[3] && p.y > L[1] - 2 && dist2(p.x, p.z, L[0], L[2]) < 3) { v.y = damp(v.y, 14, 3, dt); if (p.y > L[3] - 5) { v.x = 5; v.z = 5; } this.fly = false; if (Math.random() < 0.5) this.G.parts.add({ x: p.x + rand(-2, 2), y: p.y - 1, z: p.z + rand(-2, 2), vy: 9, c: 0xffffff, s: 0.2, life: 0.7, icon: 'puff', a: 0.7 }); }
    // keep players on the map
    const lim = 40; if (p.x < -lim) v.x = Math.max(v.x, 6); if (p.z < -lim) v.z = Math.max(v.z, 6); if (p.x > W + lim) v.x = Math.min(v.x, -6); if (p.z > W + lim) v.z = Math.min(v.z, -6);

    // --- move one axis at a time
    const n = Math.max(1, Math.ceil((Math.hypot(v.x, v.y, v.z) * dt) / 0.45)), h = dt / n; this.climb = false; const wasV = v.y;
    for (let i = 0; i < n; i++) {
      for (const ax of ['x', 'z']) { const d = v[ax] * h; if (!d) continue; const o = p[ax]; p[ax] += d; if (!this.blocked(p.x, p.y, p.z)) continue;
        let ok = false; if (this.gnd || this.water || this.coyote > 0 || (v.y <= 0 && v.y > -4)) for (const up of F.big ? [0.52, 1.02, 2.02] : F.h < 1 ? [0.52, 1.02] : [0.52, 1.02]) if (!this.blocked(p.x, p.y + up, p.z)) { const b4 = p.y; p.y += up; const f = this.floorAt(p.x, p.y, p.z, up + 0.1); if (f > b4) p.y = f; this.stepV -= p.y - b4; if (v.y < 0) v.y = 0; ok = true; break; }
        if (!ok) { p[ax] = o; if (F.climb && m > 0.3 && !this.water) { this.climb = true; v.y = Math.max(v.y, 5.2); } v[ax] *= 0.2; } }
      const o = p.y; p.y += v.y * h; if (this.blocked(p.x, p.y, p.z, F, F.big || (F.climb && v.y > 0))) { if (v.y <= 0) { const f = this.floorAt(p.x, o, p.z, Math.max(1.2, -v.y * h + 1)); p.y = f > 0 && f <= o + 0.02 ? f : o; const bn = DEF[this.under] && DEF[this.under].bounce; if (bn && wasV < (bn > 10 ? -3 : -13) && !I.down) { v.y = bn; this.G.ev.emit('bounce', this); } else v.y = 0; } else { p.y = o; v.y = 0; } }
    }
    const f = this.floorAt(p.x, p.y, p.z, 0.3), was = this.gnd; this.gnd = f >= 0 && p.y - f < 0.06 && v.y <= 0.01; if (this.gnd && !was) { if (wasV < -5) this.G.ev.emit('land', this, wasV); this.fly = false; }
    if (this.gnd && !this.water && this.under !== B.lava && !DEF[this.under]?.bounce) { this.safeT += dt; if (this.safeT > 1) { this.safeT = 0; this.safe.copy(p); } }
    if (p.y < -8) this.respawn();
    // face the way we move, or the way we aim while attacking
    const oy = this.yaw; if (this.act && this.act.yaw != null) this.yaw = dampA(this.yaw, this.act.yaw, 22, dt); else if (m > 0.08) this.yaw = dampA(this.yaw, tY, F.big ? 6 : this.fly ? 4 : 12, dt); this.turn = damp(this.turn, clamp(wrapA(this.yaw - oy) / Math.max(dt, 0.001), -3, 3), 6, dt);
    this.steps = (this.steps || 0) + Math.hypot(v.x, v.z) * dt; if (this.gnd && this.steps > (F.big ? 2.6 : 1.7)) { this.steps = 0; this.G.ev.emit('step', this); }
  }

  // ---------------------------------------------------------------- riding
  canRide(o) { if (!o || !o.F.seat || this.riding || o.riding || this.F.big) return false; if (this.who === 'wolfie') return this.form === 'wolfie' && o.form === 'trex'; return this.form !== 'trex' && (this.form !== 'siren' || o.form !== 'wolfie'); }
  mount(o) { this.riding = o; this.fly = false; this.emo = null; this.vel.set(0, 0, 0); this.G.ev.emit('mount', this); }
  dismount() { const o = this.riding; if (!o) return; this.riding = null; const a = o.yaw + Math.PI / 2; for (const d of [1.2, -1.2, 0]) { const x = o.pos.x + Math.sin(a) * d * (o.F.hw + 0.5), z = o.pos.z + Math.cos(a) * d * (o.F.hw + 0.5); if (!this.blocked(x, o.pos.y + 0.3, z)) { this.pos.set(x, o.pos.y + 0.3, z); break; } } this.vel.set(0, 4, 0); this.coyote = 0; this.jumps = 0; this.G.ev.emit('mount', this); }
  seatPos(o, out) { // cat rides on top of a head or on a back
    const [sy, sz] = o.F.seat, onHead = this.form === 'cat' && (o.form === 'wolfie' || o.form === 'demon'); const y = onHead ? o.F.h - 0.1 : sy - (this.form === 'cat' ? 0.1 : 0), z = onHead ? 0 : sz, r = o.rig; const bob = r.j.root ? (r.j.root.position.y - r.base.root[4]) * r.px : 0;
    return out.set(o.pos.x + Math.sin(o.yaw) * z, o.pos.y + o.stepV + y + bob, o.pos.z + Math.cos(o.yaw) * z);
  }
  follow() { this.seatPos(this.riding, this.pos); this.yaw = this.riding.yaw; this.vel.copy(this.riding.vel); this.gnd = true; this.water = false; this.stepV = 0; }

  // ---------------------------------------------------------------- actions
  doAct(n, d = 0.5, o = {}) { this.act = { n, t: 0, d, ...o }; this.emo = null; }
  doEmote(n, d = 6) { if (this.riding && n !== 'wave') return; this.emo = { n, t: 0, d }; this.act = null; }
  hurt(n, from, why) {
    if (this.inv > 0 || this.ko || this.remote || this.G.peace) return false; if (this.shield > 0) { this.inv = 0.4; this.G.ev.emit('block', this); return false; }
    this.hp -= n; this.inv = 1; this.regen = 0; this.rig.flash = 1; if (from) { const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z), k = this.F.big ? 3 : 8; this.vel.x += Math.sin(a) * k; this.vel.z += Math.cos(a) * k; this.vel.y = Math.max(this.vel.y, this.F.big ? 2 : 5); }
    this.G.ev.emit('hurt', this, why); if (this.hp <= 0) this.knock(); else if (!this.act) this.doAct('hurt', 0.4); return true;
  }
  knock() { this.hp = 0; this.ko = true; if (this.riding) this.dismount(); this.fly = false; this.doAct('ko', 2.4, { end: () => { this.ko = false; this.hp = this.maxHp; this.inv = 3; this.respawn(); } }); this.G.ev.emit('ko', this); }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  respawn() { const m = this.other, near = m && !m.ko && !m.riding && dist2(m.pos.x, m.pos.z, this.pos.x, this.pos.z) < 60 && m.pos.y > 2 ? m.pos : null; if (this.safe.lengthSq() > 1) this.pos.copy(this.safe).y += 0.5; else if (near) this.pos.copy(near).y += 0.5; else this.pos.set(...this.G.world.spots.spawn); this.vel.set(0, 0, 0); this.G.fx.poof(this.pos, 0xffffff); }
  teleport(x, y, z) { if (this.riding) this.dismount(); this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.fly = false; this.sit = null; this.stepV = 0; this.safe.copy(this.pos); }

  // ---------------------------------------------------------------- network
  pack() { const a = this.act, p = this.pos, v = this.vel; return [r2(p.x), r2(p.y), r2(p.z), r2(this.yaw), r2(v.x), r2(v.y), r2(v.z), this.form, (this.gnd ? 1 : 0) | (this.water ? 2 : 0) | (this.fly ? 4 : 0) | (this.climb ? 8 : 0) | (this.sit ? 16 : 0) | (this.riding ? 32 : 0) | (this.ko ? 64 : 0) | (this.shield > 0 ? 128 : 0) | (this.fishing ? 256 : 0) | (this.speedUp > 0 ? 512 : 0), this.emo ? this.emo.n : 0, r2(this.hp), r2(this.pitch), a && a.n === 'fire' ? 1 : 0]; }
  receive(s, now) { this.buf.push([now, s]); if (this.buf.length > 30) this.buf.shift(); this.last = now; }
  stepRemote(dt) {
    this.time += dt; if (this.act) { this.act.t += dt / this.act.d; if (this.act.t >= 1) this.act = null; }
    const b = this.buf; if (!b.length) return; const lag = this.lag || 0.15, at = this.G.now - lag; while (b.length > 2 && b[1][0] <= at) b.shift();
    const [ta, a] = b[0], [tb, c] = b[1] || b[0], f = b[1] ? clamp((at - ta) / Math.max(0.001, tb - ta), 0, 1.35) : 0; const last = c;
    if (last[7] !== this.form) this.setForm(last[7], { fx: true, force: true });
    const px = a[0] + (c[0] - a[0]) * f, py = a[1] + (c[1] - a[1]) * f, pz = a[2] + (c[2] - a[2]) * f; const jump = (px - this.pos.x) ** 2 + (py - this.pos.y) ** 2 + (pz - this.pos.z) ** 2 > 80; const k = jump ? 1 : 1 - Math.exp(-18 * dt);
    const fl = last[8], ride = fl & 32; this.gnd = !!(fl & 1); this.water = !!(fl & 2); this.fly = !!(fl & 4); this.climb = !!(fl & 8); this.sit = fl & 16 ? this.sit || {} : null; this.ko = !!(fl & 64); this.shield = fl & 128 ? 1 : 0; this.fishing = fl & 256 ? 1 : 0; this.speedUp = fl & 512 ? 1 : 0;
    if (ride && !this.riding && this.other) { this.riding = this.other; this.G.ev.emit('mount', this); } else if (!ride && this.riding) { this.riding = null; this.G.ev.emit('mount', this); }
    if (this.riding) { this.follow(); } else { this.pos.x += (px - this.pos.x) * k; this.pos.y += (py - this.pos.y) * k; this.pos.z += (pz - this.pos.z) * k; const oy = this.yaw; this.yaw = dampA(this.yaw, a[3] + wrapA(c[3] - a[3]) * f, 16, dt); this.turn = damp(this.turn, clamp(wrapA(this.yaw - oy) / Math.max(dt, 0.001), -3, 3), 6, dt); this.vel.set(last[4], last[5], last[6]); }
    const e = last[9]; if (e && (!this.emo || this.emo.n !== e)) this.emo = { n: e, t: 0, d: 99 }; else if (!e) this.emo = null; this.hp = last[10]; this.pitch = last[11]; if (this.ko && !this.act) this.doAct('ko', 2.4); if (last[12]) this.act = { n: 'fire', t: 0.2, d: 1 };
    this.steps = (this.steps || 0) + Math.hypot(this.vel.x, this.vel.z) * dt; if (this.gnd && !this.riding && this.steps > (this.F.big ? 2.6 : 1.7)) { this.steps = 0; this.G.ev.emit('step', this); }
  }

  // ---------------------------------------------------------------- drawing
  present(dt) {
    const r = this.rig, p = this.pos; if (this.riding) this.seatPos(this.riding, p), (this.yaw = this.riding.yaw);
    this.stepV = damp(this.stepV, 0, 14, dt); this.pop = damp(this.pop, this.giant > 0 ? 1.5 : 1, 9, dt); r.pop = this.pop; if (this.giant > 0) this.giant -= dt; this.talk = Math.max(0, this.talk - dt);
    if (this.emo) { this.emo.t = Math.min(1, this.emo.t + dt / 1.2); this.emo.age = (this.emo.age || 0) + dt; if (!this.remote && this.emo.age > this.emo.d) this.emo = null; }
    r.g.position.set(p.x, p.y + this.stepV, p.z); r.g.rotation.y = this.yaw;
    if (this.inv > 0 && !this.ko && this.inv < 2.9) r.g.visible = ((this.inv * 14) | 0) % 2 === 0 || this.inv < 0.1; else r.g.visible = true; if (this.hideFor) r.g.visible = false;
    const m = this.other, near = m && dist2(m.pos.x, m.pos.z, p.x, p.z) < 7; let ly = this.lookY; if (near && !this.riding && this.vel.lengthSq() < 1) ly = clamp(wrapA(Math.atan2(m.pos.x - p.x, m.pos.z - p.z) - this.yaw), -1, 1);
    this.ls = damp(this.ls || 0, ly, 6, dt); let lk = this.pitch * 0.8; if (near && this.vel.lengthSq() < 1) lk = clamp((m.pos.y + m.F.h - p.y - this.F.h) / 3, -0.5, 0.5); this.lp = damp(this.lp || 0, lk, 6, dt);
    animate(r, { time: this.time, sp: this.riding || this.sit ? 0 : Math.hypot(this.vel.x, this.vel.z), gnd: this.gnd, vy: this.riding ? 0 : this.vel.y, water: this.water, fly: this.fly, climb: this.climb, act: this.act, emo: this.emo, sit: !!this.sit, ride: !!this.riding, carry: m && m.riding === this && (this.form === 'wolfie' || this.form === 'demon') && m.form !== 'cat', look: this.lp, lookY: this.ls, turn: this.turn, talk: this.talk > 0, fishing: this.fishing }, dt);
    this.blob.place(this, r.g.visible);
  }
  dispose() { this.rig.dispose(); this.blob.remove(); }
}
export { FORM_LIST, KIND, SEA };
