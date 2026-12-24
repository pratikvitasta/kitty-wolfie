// Animals, baddies and the boss. One device (the host) runs them; the friend's device shows snapshots.
import * as THREE from '../vendor/three.module.min.js';
import { makeMob, animateMob, isVillager } from './mobrigs.js';
import { makeForm } from './characters.js';
import { animate } from './anim.js';
import { B, SOLID } from './blocks.js';
import { SEA, W } from './world.js';
import { rand, pick, dist2, dampA, damp, r1, r2, clamp, wrapA } from './util.js';

const WILD = { plains: ['bunny', 'sheep', 'deer', 'fox', 'duck'], village: ['bunny', 'duck', 'sheep'], forest: ['fox', 'deer', 'redpanda', 'bunny'], sakura: ['bunnyw', 'redpanda', 'deer', 'flamingo'], peaks: ['penguin', 'snowfox', 'penguin'], volcano: ['emberling'], dino: ['babydino', 'turtle', 'babydino'], cove: ['crab', 'turtle', 'flamingo', 'crab'], candy: ['candybun', 'gummy', 'chick'], sky: ['cloudsheep'] };
export const PET_NAMES = { bunny: 'Bunny', bunnyw: 'Snow bunny', candybun: 'Candy bunny', fox: 'Fox', snowfox: 'Snow fox', redpanda: 'Red panda', deer: 'Deer', sheep: 'Sheep', cloudsheep: 'Cloud sheep', gummy: 'Gummy bear', babydino: 'Baby dino', emberling: 'Ember lizard', kitten: 'Kitten', turtle: 'Turtle', duck: 'Duck', chick: 'Chick', penguin: 'Penguin', flamingo: 'Flamingo', crab: 'Crab' };
const T = { gloom: { hp: 5, sp: 3.4, hw: 0.4, h: 0.65, see: 13, bad: 1, coin: 3 }, imp: { hp: 7, sp: 4, hw: 0.35, h: 1.2, see: 15, bad: 1, coin: 5, shoot: 1 }, pirate: { hp: 999, sp: 3.6, hw: 0.35, h: 1.8, see: 9, bad: 1, man: 1 }, boss: { hp: 150, sp: 4, hw: 1.6, h: 2.6, see: 40, bad: 1, boss: 1 }, chomper: { hp: 999, sp: 4, hw: 1, h: 3.4 } };
const cfg = (t) => T[t] || { hp: 9, sp: 2.2, hw: 0.3, h: 0.5, pet: 1 };
const IDLE = 0, WALK = 1, CHASE = 2, LURED = 3, STUN = 4, HAPPY = 5, ATK = 6, BUBBLE = 7, SAD = 8;
let uid = 1;

class Mob {
  constructor(G, id, type, x, y, z, v = 0) {
    this.G = G; this.id = id; this.type = type; this.c = cfg(type); this.v = v; this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3(); this.yaw = rand(6.28); this.hp = this.c.hp; this.st = IDLE; this.t = rand(2); this.time = rand(9); this.home = { x, y, z }; this.hw = this.c.hw; this.gnd = true; this.aim = this.yaw; this.pets = 0;
    this.rig = type === 'chomper' ? makeForm('trex', { dino: '#e5895a' }) : makeMob(type, v); if (type === 'chomper') { this.rig.px *= 1.12; if (this.rig.j.acc) this.rig.j.acc.visible = false; } G.scene.add(this.rig.g); this.blob = G.makeBlob();
  }
  draw(dt) {
    this.time += dt; const r = this.rig, bub = this.st === BUBBLE, a = this.act; if (a) { a.t += dt / a.d; if (a.t >= 1) this.act = null; }
    r.g.position.set(this.pos.x, this.pos.y + (bub ? Math.sin(this.time * 2) * 0.15 : 0), this.pos.z); r.g.rotation.y = this.yaw; r.g.rotation.z = bub ? Math.sin(this.time * 1.4) * 0.4 : 0;
    const s = { time: this.time, sp: bub ? 0 : Math.hypot(this.vel.x, this.vel.z), gnd: this.gnd, vy: this.vel.y, look: 0, lookY: this.look || 0, turn: 0, happy: this.st === HAPPY || this.st === LURED, act: this.act, emo: this.emo ? { n: this.emo, t: 0.5 } : bub ? { n: 'wave', t: 0.5 } : this.st === HAPPY && r.kind === 'biped' ? { n: 'dance', t: 0.5 } : this.st === LURED && r.kind === 'biped' ? null : this.st === SAD ? { n: 'cry', t: 0.5 } : null, talk: this.talk > 0, dizzy: this.st === STUN };
    if (this.talk > 0) this.talk -= dt; const d = this.G.cam.position.distanceTo(this.pos); r.g.visible = d < this.G.q.mobs && !this.hide; if (r.g.visible) { if (r.kind === 'biped' || r.kind === 'trex' || animateMob(r, s, dt)) { animate(r, s, dt); if (this.st === LURED || (this.st === HAPPY && r.kind !== 'biped')) r.mood = 'happy'; if (r.j.tool) r.j.tool.visible = this.st !== HAPPY && !bub; } }
    this.blob.place(this, r.g.visible && !bub);
    if (this.st === LURED && Math.random() < dt * 7) this.G.fx.hearts(this.pos, 1, this.c.h + 0.4); if (this.st === STUN && Math.random() < dt * 5) this.G.parts.add({ x: this.pos.x + rand(-0.4, 0.4), y: this.pos.y + this.c.h + 0.3, z: this.pos.z + rand(-0.4, 0.4), c: 0xffe27a, icon: 'star', s: 0.25, life: 0.6 }); if (bub && Math.random() < dt * 9) this.G.parts.add({ x: this.pos.x + rand(-1, 1), y: this.pos.y + rand(0, 2), z: this.pos.z + rand(-1, 1), c: 0xbdf3ff, icon: 'ring', s: 0.3, life: 0.8, vy: 0.4 }); if (this.type === 'emberling' && Math.random() < dt * 3) this.G.parts.add({ x: this.pos.x, y: this.pos.y + 0.4, z: this.pos.z, vy: 1, c: 0xff9a3c, s: 0.12, life: 0.7 });
  }
  dispose() { this.rig.dispose(); this.blob.remove(); }
}

export class Mobs {
  constructor(G) { this.G = G; this.m = new Map(); this.spawnT = 0; this.netT = 0; this.boss = null; }
  get list() { return this.m.values(); }
  add(type, x, y, z, v, id = 'm' + uid++) { const o = new Mob(this.G, id, type, x, y, z, v); this.m.set(id, o); if (type === 'boss') this.boss = o; return o; }
  del(o) { o.dispose(); this.m.delete(o.id); if (o === this.boss) this.boss = null; }
  clear() { for (const o of [...this.list]) this.del(o); }
  players() { return [this.G.me, this.G.mate].filter((p) => p && !p.ko && !p.hideFor); }
  nearest(p, r = 99) { let b = null, bd = r; for (const a of this.players()) { const d = dist2(a.pos.x, a.pos.z, p.x, p.z) + Math.abs(a.pos.y - p.y) * 0.8; if (d < bd) { bd = d; b = a; } } return [b, bd]; }

  // Commands may come from either player; only the host carries them out.
  cmd(n, d) { if (this.G.net.host) this.exec(n, d); else { this.G.net.post('mob', [n, d]); if (n === 'hit') for (const o of this.list) if (o.c.bad && this.inR(o, d)) o.rig.flash = 1; } }
  inR(o, d) { const dy = o.pos.y + o.c.h / 2 - d.y; return dist2(o.pos.x, o.pos.z, d.x, d.z) < d.r + o.c.hw && Math.abs(dy) < d.r + o.c.h * 0.6; }
  exec(n, d) {
    const G = this.G;
    if (n === 'hit') for (const o of [...this.list]) { if (!this.inR(o, d) || o.st === BUBBLE || o.st === HAPPY || o.st === SAD) continue; if (!o.c.bad) { if (o.c.pet) { const a = Math.atan2(o.pos.x - d.x, o.pos.z - d.z); o.aim = a; o.st = WALK; o.t = 2.5; o.run = 1; o.vel.y = 4; } continue; } const a = Math.atan2(o.pos.x - d.x, o.pos.z - d.z), k = (d.kb || 6) / (o.c.boss ? 9 : 1); o.kx = Math.sin(a) * k; o.kz = Math.cos(a) * k; o.vel.y = o.c.boss ? 0 : d.up || 4; o.gnd = false; this.fx('hit', o); if (o.type !== 'pirate') { o.hp -= d.kind === 'kiss' ? (o.c.boss ? 4 : 99) : d.dmg; if (o.hp <= 0) this.down(o, d.by); else if (o.st !== STUN) { o.st = CHASE; } } else { o.st = STUN; o.t = 1.4; } }
    if (n === 'stun') for (const o of this.list) if (this.inR(o, d) && o.st !== BUBBLE && o.st !== SAD && o.type !== 'chomper') { if (o.c.bad) { o.st = STUN; o.t = d.t * (o.c.boss ? 0.4 : 1); } else { o.aim = Math.atan2(o.pos.x - d.x, o.pos.z - d.z); o.st = WALK; o.run = 1; o.t = 3; } }
    if (n === 'lure') for (const o of this.list) if ((o.c.man || o.type === 'imp') && this.inR(o, d) && o.st !== BUBBLE && o.st !== HAPPY) { o.st = LURED; o.t = d.t; o.by = d.by; }
    if (n === 'eat') { const o = this.m.get(d.id); if (o && !o.hide) { const a = d.by === G.me.who ? G.me : G.mate; o.hide = 1; o.eater = a; o.t = 1.7; o.st = BUBBLE; this.fx('gulp', o); if (o.type === 'pirate') G.quests.flag('u.pirate.' + o.v); } }
    if (n === 'adopt') { const o = this.m.get(d.id); if (o) { this.fx('poof', o); this.del(o); } }
    if (n === 'pet') { const o = this.m.get(d.id); if (o) { o.st = HAPPY; o.t = 2.2; o.vel.y = 3; } }
    if (n === 'hugboss') this.finale();
  }
  // effects both devices should see
  fx(n, o, x) { const d = [n, r1(o.pos.x), r1(o.pos.y), r1(o.pos.z), o.type, x || 0]; this.showFx(d); this.G.net.post('mfx', d); }
  showFx([n, x, y, z, type, e]) {
    const G = this.G, p = { x, y, z }, h = (T[type] || { h: 0.6 }).h; if (n === 'hit') { G.fx.sound('hit', G.tmp(p)); G.parts.burst({ x, y: y + h * 0.6, z }, 8, { icon: 'star', c: 0xffe27a, s: 0.24, sp: 4 }); } if (n === 'poof') { G.fx.sound('pop', G.tmp(p)); G.fx.poof(p); } if (n === 'gulp') { G.fx.sound('gulp', G.tmp(p)); G.fx.poof(p, 0x8ff0ff, 8); } if (n === 'burp') { G.fx.sound('burp', G.tmp(p)); G.parts.burst({ x, y: y + 1, z }, 16, { icon: 'ring', c: 0xbdf3ff, s: 0.34, sp: 3, g: -1 }); }
    if (n === 'down') { G.fx.sound('happy', G.tmp(p)); G.fx.hearts(p, 8, 1); G.fx.poof(p, 0xffd3e4); if (dist2(G.me.pos.x, G.me.pos.z, x, z) < 28) G.acts.drop(p, (T[type] || {}).coin || 2); G.ev.emit('down', type); }
    if (n === 'slam') { G.fx.sound('boom', G.tmp(p)); G.fx.wave(p, e, 0xb07ce8, 0.75); G.fx.shake = Math.max(G.fx.shake, 0.5); G.parts.burst(p, 24, { c: 0x8a5fe0, s: 0.35, sp: 9, up: 2, r: 1.4 }); for (const a of [G.me, G.mate]) if (a && !a.remote) { const d = dist2(a.pos.x, a.pos.z, x, z); G.fx.later(clamp((d / e) * 0.5, 0, 0.6), () => { if (dist2(a.pos.x, a.pos.z, x, z) < e && a.gnd && Math.abs(a.pos.y - y) < 2 && !a.riding) a.hurt(1, p); }); } }
    if (n === 'shot') { const a = G.me; G.fx.sound('fireball', G.tmp(p)); G.fx.shoot('gloom', p, new THREE.Vector3(Math.sin(e[0]) * Math.cos(e[1]), Math.sin(e[1]), Math.cos(e[0]) * Math.cos(e[1])), null, false); void a; } if (n === 'say') G.bubbleAt(p, e, h); if (n === 'roar') { G.fx.sound('roar', G.tmp(p)); G.fx.wave(p, 8, 0xffb347, 0.7); }
  }
  down(o, by) {
    if (o.c.boss) { o.hp = 0; o.st = SAD; o.vel.set(0, 0, 0); this.G.quests.flag('boss.sad'); for (const m of [...this.list]) if (m.type === 'gloom') { this.fx('down', m); this.del(m); } return; }
    this.fx('down', o); if (o.type === 'imp') this.G.quests.flag('u.imp.' + o.id); if (o.type === 'gloom') this.G.quests.flag('n.gloom', 1); this.del(o); void by;
  }
  shot(s) { for (const o of this.list) if ((o.c.bad || o.c.pet) && o.st !== BUBBLE && o.st !== SAD && !o.hide && Math.abs(o.pos.y + o.c.h / 2 - s.y) < o.c.h * 0.7 + 0.4 && dist2(o.pos.x, o.pos.z, s.x, s.z) < o.c.hw + 0.6) { if (o.c.pet) { if (s.kind === 'kiss') { this.cmd('pet', { id: o.id }); return true; } continue; } this.cmd('hit', { x: s.x, y: s.y, z: s.z, r: s.kind === 'fire' ? 2.6 : 0.8, dmg: { bolt: 2, fire: 3.5, kiss: 1, note: 1 }[s.kind], kind: s.kind, kb: s.kind === 'fire' ? 10 : 5, by: s.by && s.by.who }); return true; } return false; }
  eat(a, p, dazed) { let b = null, bd = 3; for (const o of this.list) if ((!dazed || o.st === LURED || o.st === STUN) && (o.c.man || o.type === 'gloom' || o.type === 'imp') && o.st !== BUBBLE && !(o.type === 'pirate' && o.st === HAPPY)) { const d = dist2(o.pos.x, o.pos.z, p.x, p.z) + Math.abs(o.pos.y - a.pos.y) * 0.5; if (d < bd) { bd = d; b = o; } } if (!b) return false; if (b.type === 'pirate' && b.st !== LURED && b.st !== STUN) { this.G.toast('He is too alert. Sing to him first! 🎶'); return true; } this.cmd('eat', { id: b.id, by: a.who }); this.G.ev.emit('gulp', b.type); return true; }

  // ---------------------------------------------------------------- host brain
  update(dt) {
    const G = this.G; if (G.net.host) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 1.2; this.populate(); } for (const o of [...this.list]) this.think(o, dt); if (G.net.online && (this.netT -= dt) <= 0) { this.netT = G.net.direct ? 0.12 : 0.2; this.send(); } } else for (const o of [...this.list]) this.follow(o, dt);
    // contact damage is judged on each player's own device
    for (const a of [G.me, G.mate]) if (a && !a.remote && !a.ko && a.inv <= 0) for (const o of this.list) if (o.c.bad && (o.st === CHASE || o.st === ATK) && !o.hide && dist2(o.pos.x, o.pos.z, a.pos.x, a.pos.z) < o.c.hw + a.F.hw + 0.25 && a.pos.y < o.pos.y + o.c.h && a.pos.y + a.h > o.pos.y) { if (a.pos.y > o.pos.y + o.c.h * 0.55 && a.vel.y < -2 && !o.c.boss) { a.vel.y = 9; this.cmd('hit', { x: o.pos.x, y: o.pos.y + 0.4, z: o.pos.z, r: 0.5, dmg: 3, kind: 'bonk', kb: 1, by: a.who }); } else a.hurt(o.c.boss ? 1 : 0.5, o.pos); break; }
    for (const o of this.list) o.draw(dt);
  }
  populate() {
    const G = this.G, w = G.world, ps = [G.me, G.net.online ? G.mate : null].filter(Boolean), night = G.sky.night > 0.6;
    for (const o of [...this.list]) if (!o.fixed && ps.every((p) => dist2(p.pos.x, p.pos.z, o.pos.x, o.pos.z) > 62)) this.del(o);
    this.fixtures(ps);
    for (const p of ps) {
      let wild = 0, bad = 0; for (const o of this.list) if (dist2(p.pos.x, p.pos.z, o.pos.x, o.pos.z) < 46) { if (o.c.pet) wild++; if (o.type === 'gloom' || o.type === 'imp') bad++; }
      const a = rand(6.28), d = rand(16, 34), x = p.pos.x + Math.sin(a) * d, z = p.pos.z + Math.cos(a) * d; if (x < 4 || z < 4 || x > W - 4 || z > W - 4) continue; const bio = p.pos.y > 50 && p.pos.x > 285 && p.pos.z > 270 ? 'sky' : w.biomeAt(x, z), y = w.ground(x, z, bio === 'sky' ? 62 : 52); if (y <= SEA || w.getf(x, y, z) === B.water || (bio !== 'sky' && w.getf(x, y - 0.5, z) === B.planks)) continue;
      if (wild < G.q.wild && WILD[bio]) this.add(pick(WILD[bio]), x, y, z);
      const vill = dist2(x, z, 192, 196) < 38; if (!vill && !G.peace && bad < (night ? 4 : bio === 'volcano' ? 3 : 1) && Math.random() < (night ? 0.5 : bio === 'volcano' ? 0.5 : 0.07) && p.pos.y < 50) this.add(bio === 'volcano' ? 'imp' : 'gloom', x, y, z);
    }
  }
  // creatures that belong to a place
  fixtures(ps) {
    const G = this.G, S = G.world.spots, Q = G.quests, near = (p, r) => ps.some((q) => dist2(q.pos.x, q.pos.z, p[0], p[2]) < r);
    if (near(S.ship, 70)) S.pirates.forEach((p, i) => { const id = 'pr' + i; if (!this.m.has(id)) { const o = this.add('pirate', ...p, i, id); o.fixed = 1; if (Q.f['u.pirate.' + i]) { o.st = HAPPY; o.t = 1e9; } } }); else S.pirates.forEach((_, i) => { const o = this.m.get('pr' + i); if (o) this.del(o); });
    if (near(S.chomper, 60)) { if (!this.m.has('ch')) { const o = this.add('chomper', ...S.chomper, 0, 'ch'); o.fixed = 1; o.yaw = 0; } } else { const o = this.m.get('ch'); if (o) this.del(o); }
    if (Q.f['boss.on'] && !Q.f['boss.sad'] && near(S.arena, 60)) { if (!this.m.has('boss')) { const o = this.add('boss', ...S.arena, 0, 'boss'); o.fixed = 1; o.st = CHASE; o.t = 3; this.fx('say', o, 'WHO DARES BE HAPPY IN MY CASTLE?!'); } } else if (Q.f['boss.sad'] && !Q.f['boss.hug'] && near(S.arena, 60)) { if (!this.m.has('boss')) { const o = this.add('boss', ...S.arena, 0, 'boss'); o.fixed = 1; o.st = SAD; o.hp = 0; } } else { const o = this.m.get('boss'); if (o) this.del(o); }
  }
  move(o, dt, sp) { // walk along o.aim, step up one block, hop over more
    const w = this.G.world, p = o.pos; o.yaw = dampA(o.yaw, o.aim, 7, dt); const vx = Math.sin(o.aim) * sp + (o.kx || 0), vz = Math.cos(o.aim) * sp + (o.kz || 0); o.kx = damp(o.kx || 0, 0, 4, dt); o.kz = damp(o.kz || 0, 0, 4, dt); const nx = p.x + vx * dt, nz = p.z + vz * dt; const g = w.ground(nx, nz, Math.min(79, Math.floor(p.y + 1.3))); let blocked = false;
    const wetT = w.getf(nx, g + 0.2, nz) === B.water, lava = w.getf(nx, g - 0.4, nz) === B.lava || w.getf(nx, g + 0.1, nz) === B.lava; if (SOLID[w.getf(nx, p.y + 1.3, nz)] > 8 && g > p.y + 1.1) blocked = true; if ((wetT && !['duck', 'turtle', 'crab', 'penguin'].includes(o.type) && !o.fixed) || (lava && o.type !== 'imp' && o.type !== 'emberling')) blocked = true; if (o.fixed && p.y - g > 1.6 && o.gnd) blocked = true; if (g - p.y > 1.15) blocked = true;
    if (!blocked) { p.x = nx; p.z = nz; o.vel.x = vx; o.vel.z = vz; } else { o.vel.x = o.vel.z = 0; o.stuck = (o.stuck || 0) + dt; }
    const gy = blocked ? w.ground(p.x, p.z, Math.min(79, Math.floor(p.y + 1.3))) : g; o.vel.y -= 22 * dt; p.y += o.vel.y * dt; const fl = wetT && !o.fixed ? SEA - 0.1 : gy; if (p.y <= fl) { p.y = p.y < fl - 0.05 ? damp(p.y, fl, 18, dt) : fl; o.vel.y = 0; o.gnd = true; } else if (p.y > fl + 0.08) o.gnd = false; if (p.y < 1) p.y = fl; return blocked;
  }
  think(o, dt) {
    const G = this.G, c = o.c; o.t -= dt;
    if (o.st === BUBBLE) { if (o.hide) { const a = o.eater; o.pos.copy(a.pos); if (o.t <= 0) { o.hide = 0; o.t = 3.6; o.pos.set(a.pos.x + Math.sin(a.yaw) * 1.4, a.pos.y + 1.2, a.pos.z + Math.cos(a.yaw) * 1.4); o.kx = Math.sin(a.yaw); o.kz = Math.cos(a.yaw); this.fx('burp', o); this.fx('say', o, pick(['That was… cozy?', 'I saw my whole life. It was slimy.', 'Can we do that again?', 'Smells like fish in there.', 'I want my mum.'])); } } else { o.pos.y += dt * 0.35; o.pos.x += (o.kx || 0) * dt; o.pos.z += (o.kz || 0) * dt; o.kx *= 0.985; o.kz *= 0.985; if (o.t <= 0) { this.fx('poof', o); if (o.type === 'pirate') { o.pos.set(o.home.x, o.home.y, o.home.z); o.st = HAPPY; o.t = 1e9; } else this.down(o); } } return; }
    if (o.type === 'chomper') return this.chomp(o, dt); if (o.c.boss) return this.bossThink(o, dt);
    if (o.st === STUN) { this.move(o, dt, 0); if (o.t <= 0) { o.st = c.bad ? CHASE : IDLE; o.t = 1; } return; }
    if (o.st === HAPPY) { this.move(o, dt, 0); o.vel.x = o.vel.z = 0; if (o.t <= 0) { o.st = IDLE; o.t = 1; } return; }
    if (o.st === LURED) { const a = o.by === G.me.who ? G.me : G.mate; if (!a || o.t <= 0 || a.form !== 'siren') { o.st = IDLE; o.t = 1; return; } const d = dist2(a.pos.x, a.pos.z, o.pos.x, o.pos.z); o.aim = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z); this.move(o, dt, d > 1.5 ? 2.5 : 0); return; }
    if (c.bad) {
      const [a, d] = this.nearest(o.pos, c.see * (a0(o) ? 1.5 : 1)); if (o.type === 'pirate' && a && a.form === 'siren' && a.act && a.act.n === 'sing') { return; }
      if (a && !(o.type === 'gloom' && dist2(o.pos.x, o.pos.z, 192, 196) < 36)) {
        if (o.st !== CHASE && o.st !== ATK) { o.st = CHASE; if (o.type === 'pirate' && Math.random() < 0.6) this.fx('say', o, pick(['Arrr! Land lubbers!', 'Hands off our treasure!', 'Walk the plank, cuties!', 'Shiver me timbers!'])); }
        o.aim = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z);
        if (o.type === 'gloom') { o.hop = (o.hop || 0) - dt; if (o.gnd && o.hop <= 0) { o.vel.y = 6; o.hop = rand(0.7, 1.1); o.gnd = false; } this.move(o, dt, o.gnd ? 0.4 : c.sp * 1.3); }
        else if (c.shoot && d > 4 && d < 13) { this.move(o, dt, d > 8 ? c.sp * 0.7 : 0); o.sh = (o.sh ?? 1.5) - dt; if (o.sh <= 0) { o.sh = rand(2.4, 3.6); o.act = { n: 'cast', t: 0, d: 0.5 }; const e = { pos: new THREE.Vector3(o.pos.x + Math.sin(o.yaw) * 0.6, o.pos.y + 1.1, o.pos.z + Math.cos(o.yaw) * 0.6), type: o.type }; this.fx('shot', e, [r2(o.aim), r2(Math.atan2(a.pos.y + a.h * 0.5 - o.pos.y - 1.1, d))]); } }
        else { this.move(o, dt, d > 1.3 ? c.sp : 0); if (d < 1.9 && (!o.act)) o.act = { n: 'slash', t: 0, d: 0.5 }; } if (o.type === 'pirate' && dist2(o.pos.x, o.pos.z, o.home.x, o.home.z) > 13) { o.st = IDLE; o.t = 0; } return;
      }
    }
    // wander
    if (o.t <= 0) { o.run = 0; if (o.st === WALK || Math.random() < 0.35) { o.st = IDLE; o.t = rand(1.5, 5); } else { o.st = WALK; o.t = rand(1.2, 4); o.aim = dist2(o.pos.x, o.pos.z, o.home.x, o.home.z) > (o.fixed ? 4 : 16) ? Math.atan2(o.home.x - o.pos.x, o.home.z - o.pos.z) : rand(6.28); } }
    if (c.pet && o.st !== WALK) { const [a, d] = this.nearest(o.pos, 5); if (a) { o.look = damp(o.look || 0, clamp(wrapA(Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z) - o.yaw), -1.1, 1.1), 4, dt); if (d < 4 && a.F.big && a.vel.lengthSq() > 9) { o.st = WALK; o.run = 1; o.t = 2; o.aim = Math.atan2(o.pos.x - a.pos.x, o.pos.z - a.pos.z); } } else o.look = damp(o.look || 0, 0, 3, dt); }
    const bun = /bun/.test(o.type), sp = o.st === WALK ? c.sp * (o.run ? 2.4 : c.bad ? 0.5 : 0.7) : 0; if (bun && sp && o.gnd && Math.random() < dt * 5) { o.vel.y = 3.6; o.gnd = false; } if (this.move(o, dt, sp)) { o.aim += rand(1.5, 4); if (Math.random() < 0.4) { o.st = IDLE; o.t = 1; } } if (!sp) o.vel.x = o.vel.z = 0;
  }
  chomp(o, dt) { const [a, d] = this.nearest(o.pos, 16); if (a) o.aim = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z); if (o.t <= 0) { o.t = rand(6, 11); if (a && d < 14 && !this.G.quests.f['c.roar.3']) { o.act = { n: 'roar', t: 0, d: 1.4 }; this.fx('say', o, pick(['ROAAAR! Beat THAT!', 'I am the loudest!', 'Is that a squeak?'])); this.roarFx(o); } } this.move(o, dt, 0); o.vel.x = o.vel.z = 0; if (this.G.quests.f['c.roar.3']) o.emo = d < 9 ? 'dance' : null; }
  roarFx(o) { this.fx('roar', o); }
  bossThink(o, dt) {
    if (o.st === SAD) { this.move(o, dt, 0); o.vel.x = o.vel.z = 0; const [a] = this.nearest(o.pos, 30); if (a) o.aim = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z); if (o.t <= 0) { o.t = 5; this.fx('say', o, pick(['Everyone has a best friend. Not me…', 'I only broke the heart because mine hurts.', '*sniff* I am just lonely.'])); } return; }
    if (o.st === STUN) { this.move(o, dt, 0); if (o.t <= 0) { o.st = CHASE; o.t = 1; } return; }
    const [a, d] = this.nearest(o.pos, 60), S = this.G.world.spots.arena, rage = o.hp < c50(o) ? 1.35 : 1; if (!a) return; o.aim = Math.atan2(a.pos.x - o.pos.x, a.pos.z - o.pos.z); if (dist2(o.pos.x, o.pos.z, S[0], S[2]) > 11.5) o.aim = Math.atan2(S[0] - o.pos.x, S[2] - o.pos.z);
    if (o.leap) { this.move(o, dt, 7.5 * Math.min(1, d / 6)); if (o.gnd) { o.leap = 0; o.act = { n: 'slam', t: 0.4, d: 0.8 }; this.fx('slam', o, 8.5); o.t = 2.2 / rage; } return; }
    this.move(o, dt, d > 3.2 ? c50(o) && 2.2 * rage : 0); if (o.t <= 0) { const r = Math.random(); if (r < 0.5) { o.vel.y = 13; o.gnd = false; o.leap = 1; } else if (r < 0.82) { for (let i = -1; i <= 1; i++) { const e = { pos: new THREE.Vector3(o.pos.x + Math.sin(o.aim) * 2, o.pos.y + 1.4, o.pos.z + Math.cos(o.aim) * 2), type: 'boss' }; this.fx('shot', e, [r2(o.aim + i * 0.3), r2(Math.atan2(a.pos.y + a.h * 0.5 - o.pos.y - 1.4, Math.max(2, d)))]); } o.act = { n: 'cast', t: 0, d: 0.6 }; o.t = 1.7 / rage; } else { let n = 0; for (const m of this.list) if (m.type === 'gloom') n++; if (n < 4) for (let i = 0; i < 2; i++) { const q = this.add('gloom', S[0] + rand(-8, 8), S[1] + 2, S[2] + rand(-8, 8)); q.st = CHASE; this.fx('poof', q); } this.fx('say', o, pick(['No hugs allowed!', 'Get off my cloud!', 'Friendship is GROSS!', 'I am NOT grumpy!'])); o.t = 2.4 / rage; } }
  }
  finale() { const o = this.boss; if (!o || o.st !== SAD) return; this.fx('down', o); this.G.quests.flag('boss.hug'); }

  // ---------------------------------------------------------------- network snapshots
  // Only what changed (plus one more time, so it also stops), and everything about once a second.
  send() { const p = this.G.mate.pos, out = [], all = this.G.now - (this.allT ?? -9) > 1.2; if (all) this.allT = this.G.now; for (const o of this.list) if (o.fixed || dist2(o.pos.x, o.pos.z, p.x, p.z) < 58) { const r = [o.id, o.type, r1(o.pos.x), r1(o.pos.y), r1(o.pos.z), r1(o.yaw), o.st, r1(o.hp), o.v, o.hide ? 1 : 0, o.act ? o.act.n : 0, o.gnd ? 1 : 0], k = r.join(); if (o.sk !== k) { o.sk = k; o.sn = 2; } if (o.sn > 0 || all) out.push(r); o.sn--; } if (out.length) this.G.net.post('ms', out, 'fast'); }
  receive(l) { const now = this.G.now; for (const s of l) { let o = this.m.get(s[0]); if (!o) { o = this.add(s[1], s[2], s[3], s[4], s[8], s[0]); o.yaw = s[5]; } if (o.type !== s[1]) continue; o.dt = clamp(now - (o.seen || now), 0.05, 0.5); o.vel.set((s[2] - (o.to ? o.to[0] : s[2])) / o.dt, s[11] ? 0 : 1, (s[4] - (o.to ? o.to[2] : s[4])) / o.dt); o.to = [s[2], s[3], s[4], s[5]]; o.st = s[6]; o.hp = s[7]; o.hide = s[9]; o.gnd = !!s[11]; if (s[10] && !o.act) o.act = { n: s[10], t: 0, d: 0.7 }; o.seen = now; } }
  follow(o, dt) { if (this.G.now - (o.seen || 0) > 3.2) { this.del(o); return; } if (o.to) { o.pos.x = damp(o.pos.x, o.to[0], 9, dt); o.pos.y = damp(o.pos.y, o.to[1], 11, dt); o.pos.z = damp(o.pos.z, o.to[2], 9, dt); o.yaw = dampA(o.yaw, o.to[3], 9, dt); } }
}
const a0 = (o) => o.st === CHASE, c50 = (o) => o.c.hp * 0.5;
export { isVillager };

// A pet that trots after its owner. Drawn on both devices, nothing to sync.
export class Pet {
  constructor(G, owner, type) { this.G = G; this.o = owner; this.type = type; this.rig = makeMob(type); G.scene.add(this.rig.g); this.pos = owner.pos.clone(); this.pos.x += 1; this.vel = new THREE.Vector3(); this.yaw = 0; this.time = rand(9); this.blob = G.makeBlob(); this.hw = 0.3; this.gnd = true; this.happy = 0; }
  update(dt) {
    const o = this.o, p = this.pos, w = this.G.world; this.time += dt; this.happy = Math.max(0, this.happy - dt); const tx = o.pos.x - Math.sin(o.yaw) * 1.5 + Math.cos(o.yaw) * 0.9, tz = o.pos.z - Math.cos(o.yaw) * 1.5 - Math.sin(o.yaw) * 0.9, d = dist2(tx, tz, p.x, p.z), air = o.fly || o.water || (o.riding && o.riding.fly); if (d > 22 || Math.abs(p.y - o.pos.y) > 9 && d < 6 && !air) { p.set(tx, o.pos.y, tz); }
    const sp = d < 0.7 ? 0 : Math.min(d * 2.6, 19); const a = Math.atan2(tx - p.x, tz - p.z); this.vel.x = Math.sin(a) * sp; this.vel.z = Math.cos(a) * sp; p.x += this.vel.x * dt; p.z += this.vel.z * dt; if (sp > 0.5) this.yaw = dampA(this.yaw, a, 10, dt); else this.yaw = dampA(this.yaw, Math.atan2(o.pos.x - p.x, o.pos.z - p.z), 4, dt);
    if (air) { p.y = damp(p.y, o.pos.y + 0.8 + Math.sin(this.time * 3) * 0.2, 5, dt); this.gnd = false; if (Math.random() < dt * 6) this.G.parts.add({ x: p.x, y: p.y, z: p.z, icon: 'ring', c: 0xbdf3ff, s: 0.3, life: 0.5 }); } else { const g = Math.max(w.ground(p.x, p.z, Math.min(79, Math.floor(Math.max(p.y, o.pos.y) + 1.4))), 0); this.vel.y -= 22 * dt; p.y += this.vel.y * dt; const wl = w.getf(p.x, g + 0.3, p.z) === B.water ? SEA - 0.1 : g; if (p.y <= wl) { p.y = p.y < wl - 0.05 ? damp(p.y, wl, 16, dt) : wl; this.vel.y = 0; this.gnd = true; if (sp > 4 && Math.random() < dt * 2) this.vel.y = 4; } }
    this.rig.g.position.copy(p); this.rig.g.rotation.y = this.yaw; const s = { time: this.time, sp, gnd: this.gnd, vy: this.vel.y, look: 0, lookY: 0, turn: 0, happy: this.happy > 0, act: null, emo: this.happy > 0 ? { n: 'dance', t: 0.5 } : null }; if (animateMob(this.rig, s, dt)) animate(this.rig, s, dt); this.blob.place(this, true);
  }
  dispose() { this.rig.dispose(); this.blob.remove(); }
}
