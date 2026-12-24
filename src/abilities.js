// What each form's three buttons do. run(G, a, aim, vis): vis = replaying the friend's move, so only show it.
import * as THREE from '../vendor/three.module.min.js';
import { rand, dist2, pick } from './util.js';
const V = () => new THREE.Vector3();
const front = (a, d, h = 0.6) => ({ x: a.pos.x + Math.sin(a.yaw) * d, y: a.pos.y + a.h * h, z: a.pos.z + Math.cos(a.yaw) * d });
const muzzle = (a, d, y) => ({ x: a.pos.x + Math.sin(a.yaw) * d, y: a.pos.y + y, z: a.pos.z + Math.cos(a.yaw) * d });
const aimDir = (a, aim, from) => { if (aim.t) return V().set(aim.t[0] - from.x, aim.t[1] - from.y, aim.t[2] - from.z).normalize(); return V().set(Math.sin(aim.yaw) * Math.cos(aim.pitch), Math.sin(aim.pitch), Math.cos(aim.yaw) * Math.cos(aim.pitch)); };
const melee = (G, a, vis, dmg, r, kind, o = {}) => { const p = front(a, a.F.hw + r * 0.55, 0.5); if (!vis) { G.mobs.cmd('hit', { ...p, r, dmg, kind, kb: o.kb || 7, by: a.who }); G.quests.use(kind, p, r + 0.4, a); G.playHit(a, p, r, kind); } };
const near = (G, a, r) => { const m = a.other; return m && !m.ko && dist2(m.pos.x, m.pos.z, a.pos.x, a.pos.z) < r && Math.abs(m.pos.y - a.pos.y) < r ? m : null; };

export const SKILLS = {
  kitty: {
    a: { n: 'Squeaky hammer', i: '🔨', cd: 0.42, run(G, a, aim, vis) { a.doAct('swing', 0.42, { yaw: aim.yaw, slow: 0.6 }); G.fx.sound('swing', a.pos); G.fx.later(0.16, () => { G.fx.sound('squeak', a.pos); const p = front(a, 1.1, 0.4); G.parts.burst(p, 5, { icon: 'star', c: 0xffd66b, s: 0.22, sp: 3 }); melee(G, a, vis, 2, 1.5, 'bonk'); }); } },
    q: { n: 'Cheer', i: '📣', cd: 9, run(G, a, aim, vis) { a.doAct('cheer', 1.4); G.fx.sound('happy', a.pos); G.fx.wave(a.pos, 7, 0xff8fbc, 0.8); G.fx.hearts(a.pos, 12); const m = near(G, a, 12); a.heal(2); a.speedUp = 6; if (m) { G.fx.hearts(m.pos, 10); m.heal(2); if (!m.remote) m.speedUp = 6; } if (!vis) G.say(a, pick(['We got this!', 'Go go go!', 'Yay us!', 'Wolfieee!'])); } },
    r: { n: 'Blow a kiss', i: '💋', cd: 2.5, run(G, a, aim, vis) { a.doAct('kiss', 0.7, { yaw: aim.yaw }); G.fx.later(0.28, () => { const f = muzzle(a, 0.5, 1.25); G.fx.sound('kiss', a.pos); G.fx.shoot('kiss', f, aimDir(a, aim, f), a, vis); }); } },
  },
  cat: {
    a: { n: 'Paw swipe', i: '🐾', cd: 0.35, run(G, a, aim, vis) { a.doAct('swipe', 0.32, { yaw: aim.yaw }); G.fx.sound('swing', a.pos); if (!vis && a.gnd) { a.vel.x += Math.sin(aim.yaw) * 5; a.vel.z += Math.cos(aim.yaw) * 5; a.vel.y = 3; } G.fx.later(0.1, () => melee(G, a, vis, 1.5, 1.3, 'claw', { kb: 4 })); } },
    q: { n: 'Zoomies', i: '⚡', cd: 8, run(G, a) { a.doAct('zoom', 0.4); a.speedUp = 5; G.fx.sound('meow', a.pos); G.fx.poof(a.pos, 0xfff0a0, 10); } },
    r: { n: 'Kitty sense', i: '👃', cd: 6, run(G, a, aim, vis) { a.doAct('sense', 1); G.fx.sound('purr', a.pos); G.fx.wave(a.pos, 16, 0xfff0a0, 1.2); if (!vis) G.acts.sense(a); } },
  },
  trex: {
    a: { n: 'Chomp', i: '🦷', cd: 0.6, run(G, a, aim, vis) { a.doAct('bite', 0.5, { yaw: aim.yaw }); G.fx.later(0.18, () => { G.fx.sound('chomp', a.pos); melee(G, a, vis, 5, 2.7, 'smash', { kb: 12 }); }); } },
    q: { n: 'Roar', i: '🦖', cd: 6, run(G, a, aim, vis) { a.doAct('roar', 1.5, { slow: 0.2 }); G.fx.sound('roar', a.pos); G.fx.shake = Math.max(G.fx.shake, 0.55 * Math.max(0, 1 - G.fx.dist(a.pos) / 40)); const p = front(a, 2, 0.8); for (let i = 0; i < 3; i++) G.fx.later(i * 0.22, () => G.fx.wave(a.pos, 11, 0xfff0a0, 0.6)); G.parts.burst(p, 14, { icon: 'bang', c: 0xffd66b, s: 0.5, sp: 6, g: 0 }); if (!vis) { G.mobs.cmd('stun', { x: a.pos.x, y: a.pos.y, z: a.pos.z, r: 11, t: 4, by: a.who }); G.quests.use('roar', a.pos, 16, a); } } },
    r: { n: 'Stomp', i: '🦶', cd: 3, run(G, a, aim, vis) { a.doAct('stomp', 0.8, { slow: 0.1 }); G.fx.later(0.36, () => { G.fx.sound('boom', a.pos); G.fx.shake = Math.max(G.fx.shake, 0.6 * Math.max(0, 1 - G.fx.dist(a.pos) / 30)); G.fx.wave(a.pos, 6, 0xe0c090, 0.5); G.parts.burst(a.pos, 26, { c: 0xc9a77c, s: 0.3, sp: 7, up: 3, r: 1 }); if (!vis) { G.mobs.cmd('hit', { x: a.pos.x, y: a.pos.y + 0.5, z: a.pos.z, r: 5.5, dmg: 3, kind: 'smash', kb: 10, up: 7, by: a.who }); G.quests.use('smash', a.pos, 5, a); } }); } },
  },
  siren: {
    a: { n: 'Water bolt', i: '💧', cd: 0.4, run(G, a, aim, vis) { a.doAct('cast', 0.35, { yaw: aim.yaw }); const f = muzzle(a, 0.6, 1.3); G.fx.sound('bubble', a.pos); G.fx.shoot('bolt', f, aimDir(a, aim, f), a, vis); } },
    q: { n: 'Siren song', i: '🎶', cd: 8, run(G, a, aim, vis) { a.doAct('sing', 3, { slow: 0.5 }); G.fx.sound('sing', a.pos); for (let i = 0; i < 18; i++) G.fx.later(i * 0.16, () => { const an = rand(6.28); G.parts.add({ x: a.pos.x, y: a.pos.y + 1.4, z: a.pos.z, vx: Math.cos(an) * 3.4, vy: 1, vz: Math.sin(an) * 3.4, c: pick([0xb07ce8, 0x1fd9d0, 0xff8fbc]), icon: 'note', s: 0.42, life: 1.8, w: 1.5, s1: 0.2 }); }); G.fx.wave(a.pos, 15, 0xb07ce8, 1.4); if (!vis) { G.mobs.cmd('lure', { x: a.pos.x, y: a.pos.y, z: a.pos.z, r: 17, t: 9, by: a.who }); G.quests.use('sing', a.pos, 10, a); } const m = near(G, a, 15); if (m && m.who === 'wolfie' && !m.remote && !m.riding) G.charm(m, a); } },
    r: { n: 'Gulp!', i: '👄', cd: 1.2, run(G, a, aim, vis) { a.doAct('gulp', 1.1, { slow: 0.3 }); G.fx.later(0.3, () => { if (vis) return; const p = front(a, 1.2, 0.5), m = a.other; if (G.mobs.eat(a, p, true)) return; if (m && a === G.me && !m.riding && !m.ko && !m.F.big && dist2(m.pos.x, m.pos.z, p.x, p.z) < 1.7 && Math.abs(m.pos.y - a.pos.y) < 2) { G.gulpFriend(a); return; } if (!G.mobs.eat(a, p)) G.fx.sound('chomp', a.pos); }); } },
  },
  wolfie: {
    a: { n: 'Wooden sword', i: '🗡️', cd: 0.34, run(G, a, aim, vis) { a.combo = ((a.combo || 0) + 1) % 3; a.doAct(['slash', 'punch', 'punch2'][a.combo], 0.34, { yaw: aim.yaw, slow: 0.6 }); G.fx.sound('swing', a.pos); G.fx.later(0.12, () => melee(G, a, vis, 2, 1.7, 'bonk')); } },
    q: { n: 'Whistle', i: '😙', cd: 6, run(G, a, aim, vis) { a.doAct('whistle', 0.8); G.fx.sound('whistle', a.pos); G.fx.wave(a.pos, 6, 0xb9c2ff, 0.6); if (!vis) { G.say(a, pick(['Kitty! Over here!', 'Come on, tiny!', 'Oi, Kitty!'])); G.callFriend(a); } } },
    r: { n: 'Shield', i: '🛡️', cd: 9, run(G, a) { a.doAct('guard', 0.7); a.shield = 5; const m = near(G, a, 8); if (m) m.shield = 5; G.fx.sound('shield', a.pos); G.fx.wave(a.pos, 3, 0x8fa4ff, 0.6); } },
  },
  wolf: {
    a: { n: 'Bite', i: '🐺', cd: 0.4, run(G, a, aim, vis) { a.doAct('bite', 0.34, { yaw: aim.yaw }); G.fx.sound('bark', a.pos); if (!vis && a.gnd) { a.vel.x += Math.sin(aim.yaw) * 7; a.vel.z += Math.cos(aim.yaw) * 7; a.vel.y = 3; } G.fx.later(0.12, () => melee(G, a, vis, 2.5, 1.7, 'claw')); } },
    q: { n: 'Howl', i: '🌙', cd: 7, run(G, a, aim, vis) { a.doAct('howl', 1.7, { slow: 0.1 }); G.fx.sound('howl', a.pos); for (let i = 0; i < 3; i++) G.fx.later(i * 0.35, () => G.fx.wave(a.pos, 13, 0x8fd4ff, 0.9)); const m = near(G, a, 20); a.speedUp = 7; if (m && !m.remote) m.speedUp = 7; if (!vis) { G.acts.scent(a); G.mobs.cmd('stun', { x: a.pos.x, y: a.pos.y, z: a.pos.z, r: 8, t: 2, by: a.who }); } } },
    r: { n: 'Dig', i: '⛏️', cd: 1.5, run(G, a, aim, vis) { a.doAct('dig', 0.9, { slow: 0 }); G.fx.sound('dig', a.pos); for (let i = 0; i < 5; i++) G.fx.later(i * 0.14, () => G.parts.burst(front(a, 0.9, 0.05), 6, { c: 0xa8764f, s: 0.17, sp: 3, up: 3 })); if (!vis) G.fx.later(0.8, () => { const p = front(a, 0.7, 0.1); if (!G.quests.use('dig', p, 2.6, a)) G.acts.dig(a, p); }); } },
  },
  dragon: {
    a: { n: 'Fireball', i: '☄️', cd: 0.55, run(G, a, aim, vis) { a.doAct('cast', 0.4, { yaw: a.fly ? null : aim.yaw }); const f = muzzle(a, 2.6, 2.4); G.fx.sound('fireball', a.pos); G.fx.shoot('fire', f, aimDir(a, aim, f), a, vis); } },
    q: { n: 'Fire breath', i: '🔥', cd: 4, run(G, a, aim, vis) { a.doAct('fire', 1.6, { yaw: a.fly ? null : aim.yaw, slow: 0.5 }); for (let i = 0; i < 22; i++) G.fx.later(i * 0.07, () => { if (a.form !== 'dragon') return; const f = muzzle(a, 2.9, 2.2), s = Math.sin(a.yaw), c = Math.cos(a.yaw), py = a.fly ? -0.35 : -0.08; if (i % 3 === 0) G.fx.sound('fire', a.pos); for (let k = 0; k < 5; k++) G.parts.add({ ...f, vx: (s + rand(-0.2, 0.2)) * 13, vy: (py + rand(-0.12, 0.16)) * 13, vz: (c + rand(-0.2, 0.2)) * 13, c: pick([0xff5a2c, 0xff9a3c, 0xffd35c, 0xfff0a0]), s: 0.25, s1: 0.95, a: 0.85, life: rand(0.35, 0.62), drag: 1.4 }); if (!vis && i % 4 === 0) for (const d of [2.5, 5]) { const q = { x: f.x + s * d, y: f.y + py * d, z: f.z + c * d }; G.mobs.cmd('hit', { ...q, r: 2.2, dmg: 1.4, kind: 'fire', kb: 3, by: a.who }); G.quests.use('fire', q, 3, a); } }); } },
    r: { n: 'Wing gust', i: '💨', cd: 3, run(G, a, aim, vis) { a.doAct('gust', 0.6); G.fx.sound('gust', a.pos); G.fx.wave(a.pos, 8, 0xffffff, 0.5); G.parts.burst(a.pos, 22, { icon: 'puff', c: 0xffffff, a: 0.7, s: 0.5, g: 0, sp: 10, up: 0.5, drag: 2, life: 0.6 }); if (!vis) { G.mobs.cmd('hit', { x: a.pos.x, y: a.pos.y, z: a.pos.z, r: 7, dmg: 1, kind: 'gust', kb: 18, up: 6, by: a.who }); if (a.fly) { a.vel.x += Math.sin(a.yaw) * 22; a.vel.z += Math.cos(a.yaw) * 22; } else a.vel.y = 13; } } },
  },
  demon: {
    a: { n: 'Trident', i: '🔱', cd: 0.42, run(G, a, aim, vis) { a.doAct('slash', 0.4, { yaw: aim.yaw, slow: 0.6 }); G.fx.sound('swing', a.pos); G.fx.later(0.12, () => { G.parts.burst(front(a, 1.8, 0.5), 12, { cols: [0xff7a3c, 0xffb347], s: 0.24, sp: 4 }); melee(G, a, vis, 3, 2.3, 'hell'); }); } },
    q: { n: 'Hellfire dash', i: '😈', cd: 2.2, run(G, a, aim, vis) { a.doAct('dash', 0.4, { yaw: aim.yaw }); G.fx.sound('dash', a.pos); if (!vis) { a.vel.x = Math.sin(aim.yaw) * 30; a.vel.z = Math.cos(aim.yaw) * 30; a.vel.y = Math.max(a.vel.y, 2.5); a.inv = Math.max(a.inv, 0.35); } for (let i = 0; i < 9; i++) G.fx.later(i * 0.045, () => { G.parts.burst({ x: a.pos.x, y: a.pos.y + 0.8, z: a.pos.z }, 6, { cols: [0xff3b2c, 0xff9a3c, 0xffd35c], s: 0.36, sp: 1.6, g: 2, life: 0.7 }); if (!vis && i % 3 === 0) { G.mobs.cmd('hit', { x: a.pos.x, y: a.pos.y + 1, z: a.pos.z, r: 2, dmg: 2.4, kind: 'hell', kb: 8, by: a.who }); G.quests.use('hell', a.pos, 2.4, a); } }); } },
    r: { n: 'Portal', i: '🌀', cd: 1.2, run(G, a, aim, vis) { a.doAct('cast', 0.5); a.pn = 1 - (a.pn ?? 1); G.fx.sound('portal', a.pos); const p = front(a, 1.6, 0); p.y = a.pos.y; G.fx.setPortal(a.pn, p, a.who); a.pcd = 1.2; if (!vis && a === G.me) G.toast(a.pn ? 'Portal open. Walk through it!' : 'First portal placed. Go somewhere and place the second one.'); } },
  },
};
export const SPOT_HINT = { fire: ['dragon', '🔥 Dragon fire'], smash: ['trex', '🦖 T-Rex stomp'], hell: ['demon', '😈 Demon strike'], sing: ['siren', '🎶 Siren song'], dig: ['wolf', '🐺 Wolf dig'], roar: ['trex', '🦖 T-Rex roar'], cat: ['cat', '🐱 Tiny cat'] };

export function useSkill(G, a, slot, aim) {
  const s = SKILLS[a.form][slot]; if (!s || a.ko || (a.cd[a.form + slot] || 0) > 0) return false; if (a.riding && slot !== 'a') { /* riders may still use skills that do not move them */ if (['cat', 'siren'].includes(a.form)) return false; }
  if (a.act && ['fire', 'roar', 'howl', 'gulp', 'ko'].includes(a.act.n)) return false; if (a.act && a.act.n === 'sing' && slot !== 'r') return false;
  a.cd[a.form + slot] = s.cd; a.emo = null; s.run(G, a, aim, false); if (a === G.me) { G.net.post('ab', [slot, +aim.yaw.toFixed(2), +aim.pitch.toFixed(2), aim.t ? aim.t.map((v) => +v.toFixed(1)) : 0]); G.ev.emit('skill', a.form, slot); } return true;
}
export function replaySkill(G, a, d) { const s = SKILLS[a.form] && SKILLS[a.form][d[0]]; if (s) s.run(G, a, { yaw: d[1], pitch: d[2], t: d[3] || null }, true); }
