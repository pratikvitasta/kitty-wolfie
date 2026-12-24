// Procedural animation. Each frame sets target poses; the rig eases towards them.
import { clamp, damp, lerp } from './util.js';

const { sin, cos, abs, max, min, PI } = Math;
// 0 -> 1 -> 0 over an action, quick in and slow out
const hit = (t) => (t < 0.35 ? t / 0.35 : 1 - (t - 0.35) / 0.65);
const pulse = (t, a, b) => (t < a || t > b ? 0 : sin(((t - a) / (b - a)) * PI));

export function animate(r, s, dt) {
  const T = s.time; r.begin(); r.mouth = s.talk ? max(0, sin(T * 19)) * (sin(T * 7) > -0.6 ? 1 : 0) : 0; r.mood = '';
  const k = clamp(s.sp / 5, 0, 1); r.k = damp(r.k ?? 0, k, 10, dt); r.runk = damp(r.runk ?? 0, clamp((s.sp - 5.6) / 3, 0, 1), 6, dt);
  r.phase += s.sp * dt * (r.kind === 'trex' ? 1.05 : r.kind === 'dragon' ? 1.2 : r.kind === 'quad' ? (r.pet ? 3.1 : 1.45) : 2.0);
  r.idle = s.sp > 0.3 || s.act || s.emo || !s.gnd ? 0 : (r.idle || 0) + dt;
  const show = (n, v) => { if (r.j[n]) r.j[n].visible = v; }; show('tool', false); show('rod', false); show('maw', false);
  ({ biped, quad, trex, siren, dragon })[r.kind](r, s, dt, T);
  r.set('happy'); if (s.emo && r.emoMood) r.mood = r.emoMood; r.apply(dt, s.act ? 24 : 15);
  // squash and stretch on take-off and landing
  if (r.wasG === false && s.gnd) r.sq = min(0.22, abs(r.lastVy || 0) * 0.017); r.wasG = s.gnd; r.lastVy = s.vy; r.sq = damp(r.sq || 0, 0, 9, dt);
  const st = s.gnd ? 0 : clamp(s.vy * 0.006, -0.03, 0.07), q = 1 - r.sq + st; r.in.scale.set(r.px * (2 - q) * (r.pop || 1), r.px * q * (r.pop || 1), r.px * (2 - q) * (r.pop || 1));
}

function biped(r, s, dt, T) {
  const p = r.phase, k = r.k, run = r.runk, f = r.fem, a = lerp(0.62, 1.05, run) * k, br = sin(T * 2.1);
  // breathing and idle sway
  r.set('body', 0.02 + br * 0.012 + run * 0.2 + k * 0.05, f ? sin(T * 1.05) * 0.05 * (1 - k) + sin(p) * 0.1 * k : sin(p) * 0.09 * k, f ? sin(T * 1.05) * 0.035 * (1 - k) : 0);
  r.set('root', 0, 0, f ? sin(p) * 0.05 * k : 0, 0, abs(cos(p)) * (0.7 + run) * k - 0.4 * k + br * 0.06, 0);
  r.set('head', -s.look * 0.6 - run * 0.14 + sin(T * 0.9) * 0.03, s.lookY * 0.7 + sin(T * 0.45) * 0.09 * (1 - k), sin(T * 0.7) * 0.03 * (1 - k));
  r.set('legL', -sin(p) * a, 0, 0); r.set('legR', sin(p) * a, 0, 0); r.set('shinL', max(0, cos(p)) * (0.75 + run * 0.7) * k + 0.05, 0, 0); r.set('shinR', max(0, -cos(p)) * (0.75 + run * 0.7) * k + 0.05, 0, 0);
  r.set('armL', sin(p) * a * 0.85, 0, 0.08 + br * 0.02 + (f ? 0.05 : 0.03) + run * 0.06); r.set('armR', -sin(p) * a * 0.85, 0, -0.08 - br * 0.02 - (f ? 0.05 : 0.03) - run * 0.06);
  r.both('fore', -0.14 - 0.35 * k - run * 0.8);
  // loose parts follow the movement
  const sway = sin(T * 1.6) * 0.03, back = clamp(s.sp * 0.045, 0, 0.55) + clamp(-s.vy * 0.03, -0.2, 0.7);
  r.set('hair1', back * 0.75 + sway, 0, sin(p) * 0.06 * k + sway); r.set('hair2', back * 0.6 + sin(T * 1.6 - 0.8) * 0.05, 0, sin(p - 0.8) * 0.1 * k); r.both('lock', back * 0.35 + sway, 0, 0.02);
  r.set('skirt', -k * 0.04 + sin(p * 2) * 0.04 * k, 0, sin(p) * 0.05 * k); r.both('ear', 0, 0, sin(T * 3.1) > 0.97 ? 0.3 : 0);
  r.set('tail1', sin(T * 1.7) * 0.15 + back * 0.5, sin(T * 1.3) * 0.3); r.set('tail2', sin(T * 1.7 - 0.7) * 0.2, sin(T * 1.3 - 0.7) * 0.35); r.set('tail3', sin(T * 1.7 - 1.4) * 0.2, sin(T * 1.3 - 1.4) * 0.35);
  r.both('wing', 0, sin(T * 2.4) * 0.16 + (s.gnd ? 0 : sin(T * 22) * 0.5), s.gnd ? 0 : 0.2); r.set('flame', 0, T % 6.28, 0, 0, sin(T * 11) * 0.25); if (r.j.flame) r.j.flame.scale.set(1 + sin(T * 13) * 0.1, 1 + sin(T * 17) * 0.18, 1 + sin(T * 13) * 0.1);
  if (r.idle > 7 && (r.idle % 11) < 1.6) { r.set('head', -0.1, sin(r.idle * 4) * 0.4, 0.12); if (f) { r.set('armR', -2.3, 0, -0.5); r.set('foreR', -1.6 + sin(T * 9) * 0.2); } else { r.set('armL', -0.2, 0, 0.5); r.set('foreL', -1.6); r.set('armR', -0.2, 0, -0.5); r.set('foreR', -1.6); } }
  if (!s.gnd && !s.water && !s.ride && !s.sit) { const u = clamp(s.vy / 8, -1, 1); r.set('armL', u > 0 ? -0.7 : -0.5, 0, u > 0 ? 0.5 : 1.7 + sin(T * 16) * 0.16); r.set('armR', u > 0 ? -0.7 : -0.5, 0, u > 0 ? -0.5 : -1.7 - sin(T * 16) * 0.16); r.set('legL', u > 0 ? -0.9 : -0.3); r.set('shinL', u > 0 ? 1.2 : 0.5); r.set('legR', u > 0 ? 0.3 : 0.2); r.set('shinR', 0.7); }
  if (s.water) { const q = T * 6; r.set('root', 1.05 * k, 0, 0); r.set('head', -0.8 * k); r.set('armL', -1.7 + sin(q) * 1.1, 0, 0.4); r.set('armR', -1.7 - sin(q) * 1.1, 0, -0.4); r.set('legL', sin(q * 1.4) * 0.5); r.set('legR', -sin(q * 1.4) * 0.5); r.both('shin', 0.3); }
  if (s.climb) { r.set('armL', -2.6 + sin(T * 10) * 0.5); r.set('armR', -2.6 - sin(T * 10) * 0.5); r.set('legL', -0.8 - sin(T * 10) * 0.5); r.set('legR', -0.8 + sin(T * 10) * 0.5); r.both('shin', 1.1); }
  if (s.sit || s.ride) { r.set('root', 0, 0, 0, 0, s.ride ? 0 : -2, 0); r.set('body', 0.04 + (s.ride ? 0.12 : 0)); r.both('leg', -1.45, 0, s.ride ? 0.45 : 0.12); r.both('shin', s.ride ? 1.1 : 1.35); if (s.ride) { r.both('arm', -1.1, 0, -0.1); r.both('fore', -0.5); } else { r.both('arm', -0.5, 0, 0.05); r.both('fore', -0.8); } r.set('skirt', -0.5); }
  if (s.carry) { r.both('arm', 0.55, 0, 0.35); r.both('fore', -1.2); r.add('body', 0.16); }
  if (s.fishing) { if (r.j.rod) r.j.rod.visible = true; r.set('armR', -1.0 - s.fishing * 0.4 * abs(sin(T * 8)), 0, 0.1); r.set('foreR', -0.3); r.set('armL', -1.0, 0, -0.5); r.set('foreL', -0.7); }
  if (s.act) {
    const { n, t } = s.act, h = hit(t);
    if (n === 'swing') { if (r.j.tool) r.j.tool.visible = true; const w = t < 0.3 ? t / 0.3 : 1, d = t < 0.3 ? 0 : (t - 0.3) / 0.7; const v = min(1, d * 2.2); r.set('armR', -2.7 * w + v * 2.3, 0, -0.2); r.set('foreR', -0.5 * w + v * 0.3); r.set('armL', -0.8 * h, 0, 0.4); r.set('body', 0.3 * v - 0.2 * w, -0.35 * w + v * 0.7); }
    if (n === 'slash') { if (r.j.tool) r.j.tool.visible = true; const v = min(1, t * 2.4); r.set('armR', -1.5, 1.3 - v * 2.5, -0.2); r.set('foreR', -0.2); r.set('body', 0.18, 0.7 - v * 1.4); r.set('legL', -0.5); r.set('legR', 0.4); }
    if (n === 'punch' || n === 'punch2') { const [A, B, q] = n === 'punch' ? ['R', 'L', -1] : ['L', 'R', 1]; r.set('arm' + A, -1.55 * h, 0, q * 0.1); r.set('fore' + A, -0.1 - (1 - h)); r.set('arm' + B, -0.7, 0, -q * 0.3); r.set('fore' + B, -1.9); r.set('body', 0.15, -q * 0.5 * h); }
    if (n === 'cast' || n === 'kiss') { if (n === 'kiss') { r.set('armR', t < 0.45 ? -1.9 : -1.4, 0, t < 0.45 ? 0.5 : -0.2); r.set('foreR', t < 0.45 ? -2 : -0.2); r.set('head', -0.05, 0, 0.18); r.mood = 'happy'; } else { r.both('arm', -1.5 * h - 0.2, 0, -0.1); r.both('fore', -0.2); r.set('body', 0.15 * h); } }
    if (n === 'cheer') { r.both('arm', -2.8, 0, 0.35 + sin(T * 18) * 0.2); r.both('fore', -0.2); r.add('root', 0, 0, 0, 0, abs(sin(t * PI * 3)) * 3); r.mood = 'happy'; }
    if (n === 'whistle') { r.set('armR', -1.9, 0, 0.45); r.set('foreR', -2.1); r.set('head', -0.2); r.set('body', -0.1); }
    if (n === 'guard') { r.both('arm', -1.4, 0, -0.5); r.both('fore', -1.2); r.set('body', 0.12); r.both('leg', -0.25, 0, 0.2); r.both('shin', 0.4); }
    if (n === 'dash') { r.set('body', 0.7); r.both('arm', 1.1, 0, 0.3); r.set('head', -0.5); r.set('legL', -0.9); r.set('legR', 0.8); }
    if (n === 'dig' || n === 'pick' || n === 'place') { r.set('body', n === 'place' ? 0.15 : 0.75 * h); r.set('armR', -1.5 * h - 0.2 + (n === 'dig' ? sin(T * 24) * 0.4 : 0)); r.set('armL', n === 'place' ? 0 : -1.3 * h); r.both('leg', n === 'place' ? 0 : -0.3 * h); r.both('shin', n === 'place' ? 0 : 0.5 * h); }
    if (n === 'eat') { r.both('arm', -1.5, 0, -0.45); r.both('fore', -1.5 + sin(T * 14) * 0.1); r.mouth = max(0, sin(T * 16)); r.mood = 'happy'; }
    if (n === 'hurt') { r.set('body', -0.35 * h); r.both('arm', -0.6, 0, 0.9 * h); r.set('head', -0.3 * h); r.mood = 'wow'; }
    if (n === 'ko') { r.set('root', -1.45, 0, 0, 0, -9 + (r.fem ? 0 : -1), 0); r.both('arm', -0.3, 0, 1.3); r.mood = 'sleep'; }
  }
  r.emoMood = '';
  if (s.emo) {
    const { n, t } = s.emo, b = sin(T * 7.2), c = cos(T * 7.2);
    if (n === 'wave') { r.set('armR', -2.7, 0, -0.4 + sin(T * 11) * 0.35); r.set('foreR', -0.2, 0, sin(T * 11) * 0.4); r.set('head', 0, 0, 0.14); r.emoMood = 'happy'; }
    if (n === 'dance' || n === 'dance2' || n === 'dance3') {
      const v = n === 'dance2' ? 1 : n === 'dance3' ? 2 : ((T / 3.5) | 0) % 3; r.emoMood = 'happy'; r.set('root', 0, v === 2 ? T * 5 % 6.283 - PI : b * 0.25, b * 0.08, b * 0.6, abs(c) * 1.3); r.set('body', 0.05, -b * 0.3, -b * 0.12); r.set('head', abs(b) * 0.12, b * 0.2, b * 0.16);
      if (v === 0) { r.set('armL', -1.6 + b * 0.8, 0, 0.7); r.set('armR', -1.6 - b * 0.8, 0, -0.7); r.both('fore', -1.1); }
      if (v === 1) { r.set('armL', b > 0 ? -2.9 : -0.3, 0, 0.5); r.set('armR', b > 0 ? -0.3 : -2.9, 0, -0.5); r.both('fore', -0.5); }
      if (v === 2) { r.both('arm', -1.5, 0, 1.2); r.both('fore', -0.4); r.j.root.rotation.y = (T * 5) % 6.283 - PI; }
      r.set('legL', b > 0 ? -0.5 : 0.05, 0, 0.12); r.set('shinL', b > 0 ? 0.8 : 0.05); r.set('legR', b < 0 ? -0.5 : 0.05, 0, -0.12); r.set('shinR', b < 0 ? 0.8 : 0.05); r.add('hair1', abs(c) * 0.3); r.set('skirt', 0, 0, b * 0.15);
    }
    if (n === 'heart') { r.both('arm', -2.6, 0, 0.35); r.both('fore', -0.2, 0, -1.5); r.set('body', 0, 0, sin(T * 3) * 0.08); r.set('head', 0, 0, sin(T * 3) * 0.12); r.emoMood = 'happy'; }
    if (n === 'laugh') { r.set('body', 0.3 + abs(sin(T * 11)) * 0.12); r.both('arm', -0.6, 0, -0.35); r.both('fore', -1.6); r.set('head', -0.2 + sin(T * 11) * 0.08); r.mouth = 1; r.emoMood = 'happy'; }
    if (n === 'cry') { r.set('body', 0.25 + sin(T * 9) * 0.03); r.both('arm', -2, 0, -0.45); r.both('fore', -1.7 + sin(T * 9) * 0.12); r.set('head', 0.35); r.emoMood = 'sleep'; }
    if (n === 'angry') { r.both('arm', 0.2, 0, 0.6); r.both('fore', -1.9); r.set('legR', -max(0, sin(T * 9)) * 0.8); r.set('shinR', max(0, sin(T * 9))); r.set('head', 0.15, sin(T * 14) * 0.1); }
    if (n === 'sleep') { r.set('root', 0, 0, 0, 0, r.fem ? -8 : -9.6); r.both('leg', -1.5, 0, 0.1); r.both('shin', 0.2); r.set('body', 0.25 + sin(T * 1.4) * 0.03); r.set('head', 0.4, 0, 0.25); r.both('arm', -0.4); r.emoMood = 'sleep'; }
    if (n === 'sit') { r.set('root', 0, 0, 0, 0, r.fem ? -8 : -9.6); r.both('leg', -1.45, 0, 0.28); r.both('shin', 0.9); r.set('body', -0.08); r.both('arm', 0.45, 0, 0.2); r.both('fore', -0.2); r.set('skirt', -0.4); }
    if (n === 'hug') { const e = min(1, t * 3); r.set('armL', -1.55 * e, 0, -0.35 * e); r.set('armR', -1.55 * e, 0, 0.35 * e); r.both('fore', -0.75 * e, 0, -0.35 * e); r.set('body', 0.16 * e, 0, sin(T * 3) * 0.05); r.set('head', f ? -0.25 : 0.3, 0, f ? 0.25 : -0.22); if (f) r.set('legR', 0, 0, 0), r.set('shinR', 1.3 * e); r.emoMood = 'happy'; }
    if (n === 'five') { r.set('armR', -2.4 + pulse(t, 0.3, 0.7) * 0.5, 0, -0.1); r.set('foreR', -0.3); r.set('body', 0.1); r.emoMood = 'happy'; }
    if (n === 'pose') { if (f) { r.set('armR', -2.5, 0, 0.1); r.set('foreR', -1.5, 0, 0.3); r.set('armL', 0.1, 0, 0.7); r.set('foreL', -1.6); r.set('head', 0, 0, 0.22); r.set('legR', 0, 0, -0.1); r.set('shinR', 0.9); r.emoMood = 'happy'; } else { r.both('arm', -0.7, 0, -0.5); r.both('fore', -1.7); r.set('body', -0.08); r.set('head', 0.05, 0.2, -0.05); } }
  }
}

function quad(r, s, dt, T) {
  const p = r.phase, k = r.k, g = r.runk, a = lerp(0.55, 0.95, g) * k, br = sin(T * 2.4), pet = r.pet;
  const w = (n, ph) => { const q = p + ph; r.set(n[0], -sin(q) * a); if (n[1]) r.set(n[1], max(0, cos(q)) * a * 0.9); };
  // trot, turning into a gallop when fast
  const off = lerp(PI, 0.5, g); w(['legFL', 'shinFL'], 0); w(['legFR', 'shinFR'], off); w(['legBL', 'shinBL'], lerp(PI, 2.6, g)); w(['legBR', 'shinBR'], lerp(0, 3.0, g));
  r.set('root', sin(p) * 0.16 * g, 0, 0, 0, abs(sin(p)) * (pet ? 0.7 : 1.2) * k + br * 0.05); r.set('body', br * 0.008);
  r.set('head', -s.look * 0.5 + sin(p + 1) * 0.08 * k, s.lookY * 0.7 + sin(T * 0.5) * 0.15 * (1 - k), sin(T * 0.6) * 0.06 * (1 - k)); r.set('neck', 0.35 * g);
  r.both('ear', g * 0.4, 0, sin(T * 2.3) > 0.94 ? 0.35 : 0);
  const wag = pet ? 1.6 : 2.6, wa = pet ? 0.28 : 0.35; r.set('tail1', pet ? sin(T * 1.2) * 0.12 + g * -0.5 : 0.35 * g, sin(T * wag) * wa); r.set('tail2', pet ? sin(T * 1.2 - 0.8) * 0.2 : 0.1, sin(T * wag - 0.7) * wa); r.set('tail3', pet ? sin(T * 1.2 - 1.6) * 0.3 : 0.1, sin(T * wag - 1.4) * wa);
  if (pet && r.idle > 2.5) { r.set('body', -0.62, 0, 0, 0, -1.2, -1); r.both('legF', 0.62); r.set('legBL', -0.75, 0, 0.25); r.set('legBR', -0.75, 0, -0.25); r.set('head', 0.55 + sin(T * 0.8) * 0.05, sin(T * 0.6) * 0.3); r.set('tail1', -0.4, 0.9); r.set('tail2', 0, 0.6 + sin(T * 1.5) * 0.2); if (r.idle % 9 > 6.8) { r.set('legFR', -1.6 + sin(T * 9) * 0.25); r.set('head', 0.75, -0.3, 0.2); r.mood = 'happy'; } }
  if (!pet && r.idle > 5) { r.set('body', -0.42, 0, 0, 0, -1.6, -1.2); r.both('legF', 0.42); r.both('legB', -1.05); r.both('shinB', 1.4); r.set('head', 0.3, sin(T * 0.5) * 0.4); }
  if (!s.gnd && !s.water && !s.ride) { r.both('legF', -0.9); r.both('shinF', 0.3); r.both('legB', 0.9); r.set('root', clamp(-s.vy * 0.04, -0.4, 0.4)); }
  if (s.water) { const q = T * 9; r.set('legFL', sin(q) * 0.8); r.set('legFR', -sin(q) * 0.8); r.set('legBL', -sin(q) * 0.7); r.set('legBR', sin(q) * 0.7); r.set('head', -0.4); }
  if (s.climb) { r.set('root', -1.4); const q = T * 14; r.set('legFL', -0.8 + sin(q) * 0.6); r.set('legFR', -0.8 - sin(q) * 0.6); r.set('legBL', -sin(q) * 0.6); r.set('legBR', sin(q) * 0.6); }
  if (s.sit || s.ride) { r.set('body', -0.3); r.both('legF', 0.2); r.both('legB', -1); r.set('head', 0.2); r.set('tail1', -0.6, 0.7); r.set('tail2', 0, 0.5); }
  r.emoMood = '';
  if (s.act) {
    const { n, t } = s.act, h = hit(t);
    if (n === 'swipe' || n === 'swing' || n === 'slash') { r.set('root', -0.35 * h); r.set('legFR', -1.9 * h + (t > 0.35 ? 0.8 : 0)); r.set('legFL', -0.4 * h); }
    if (n === 'bite') { r.set('root', 0.12 * h, 0, 0, 0, 0, 3 * h); r.set('head', -0.3 * h); r.set('jaw', t < 0.35 ? 0.8 : 0); r.set('neck', 0.4 * h); }
    if (n === 'howl' || n === 'roar') { r.set('body', -0.16 * min(1, t * 5) * (t > 0.85 ? 0 : 1)); r.set('neck', -0.22); r.set('head', -0.42); r.set('jaw', 0.5); r.both('legF', 0.3); r.both('ear', 0.6); }
    if (n === 'dig') { const q = T * 22; r.set('root', 0.28); r.set('legFL', -0.8 + sin(q) * 0.7); r.set('legFR', -0.8 - sin(q) * 0.7); r.set('head', 0.4); r.set('tail1', -0.5, sin(T * 18) * 0.6); }
    if (n === 'sense') { r.set('head', 0.4 + sin(T * 18) * 0.06, sin(T * 4) * 0.4); }
    if (n === 'zoom') { r.set('root', 0.1); }
    if (n === 'hurt') { r.set('root', -0.2 * h, 0, 0.2 * h); r.mood = 'wow'; } if (n === 'ko') { r.set('root', 0, 0, 1.5, 0, -4); r.mood = 'sleep'; }
    if (n === 'eat') { r.set('head', 0.5 + sin(T * 14) * 0.15); r.set('jaw', max(0, sin(T * 14)) * 0.4); r.mood = 'happy'; }
  }
  if (s.emo) { const n = s.emo.n, b = sin(T * 7.2); if (n === 'sleep') { r.set('root', 0, 0, 0, 0, pet ? -4 : -7.5); r.both('legF', -1.4); r.both('legB', 1.3); r.set('head', 0.5, 0.7, 0.1); r.set('tail1', 0.2, 1.1); r.set('tail2', 0, 0.8); r.emoMood = 'sleep'; } else if (n === 'sit') { r.idle = 9; r.set('body', -0.5, 0, 0, 0, -1.4, -1); r.both('legF', 0.5); r.both('legB', -0.9); } else { r.set('root', 0, b * 0.35, b * 0.15, 0, abs(cos(T * 7.2)) * 3); r.set('head', 0, 0, b * 0.35); r.set('legFL', b > 0 ? -1 : 0); r.set('legFR', b < 0 ? -1 : 0); r.set('tail1', -0.3, b * 0.8); r.emoMood = 'happy'; } if (n === 'hug') { r.set('root', -0.7, 0, 0, 0, 1); r.both('legF', -0.9, 0, 0.3); r.set('head', 0.4, 0, sin(T * 3) * 0.2); } }
}

function trex(r, s, dt, T) {
  const p = r.phase, k = r.k, g = r.runk, a = lerp(0.55, 0.85, g) * k, br = sin(T * 1.8);
  r.set('legL', -sin(p) * a - 0.05); r.set('legR', sin(p) * a - 0.05); r.set('shinL', max(0, cos(p)) * 0.95 * k + 0.1); r.set('shinR', max(0, -cos(p)) * 0.95 * k + 0.1); r.set('footL', -max(0, cos(p)) * 0.4 * k); r.set('footR', -max(0, -cos(p)) * 0.4 * k);
  r.set('root', 0, 0, sin(p) * 0.05 * k, sin(p) * 0.5 * k, abs(cos(p)) * 1.1 * k + br * 0.08); r.set('body', br * 0.015 + g * 0.14, sin(p) * 0.06 * k); r.set('neck', br * 0.02 + sin(p * 2) * 0.05 * k + g * 0.1);
  r.set('head', -s.look * 0.4 - g * 0.18 + sin(p * 2 + 1) * 0.06 * k, s.lookY * 0.6 + sin(T * 0.5) * 0.2 * (1 - k), sin(T * 0.6) * 0.07 * (1 - k)); r.set('jaw', max(0, br) * 0.06 + r.mouth * 0.3);
  r.set('armL', sin(T * 3) * 0.12 - 0.2 * k + sin(p) * 0.4 * k); r.set('armR', -sin(T * 3) * 0.12 - 0.2 * k - sin(p) * 0.4 * k);
  r.set('tail1', br * 0.03, sin(T * 1.1) * 0.12 - sin(p) * 0.14 * k); r.set('tail2', 0, sin(T * 1.1 - 0.7) * 0.18 - sin(p - 0.7) * 0.18 * k); r.set('tail3', 0, sin(T * 1.1 - 1.4) * 0.26 - sin(p - 1.4) * 0.2 * k);
  if (!s.gnd && !s.water) { r.both('leg', -0.6); r.both('shin', 0.9); r.both('arm', -1.4, 0, 0.5); r.set('tail1', -0.4); }
  if (s.act) { const { n, t } = s.act, h = hit(t);
    if (n === 'bite') { r.set('body', 0.35 * h); r.set('neck', 0.25 * h, 0, 0, 0, 0, 2 * h); r.set('head', 0.1 - 0.4 * (t < 0.35 ? h : 0)); r.set('jaw', t < 0.4 ? 0.85 : 0); }
    if (n === 'roar') { const v = min(1, t * 5) * (t > 0.85 ? (1 - t) / 0.15 : 1); r.set('body', -0.28 * v); r.set('neck', -0.1 * v, sin(T * 30) * 0.03); r.set('head', -0.2 * v + sin(T * 34) * 0.03, sin(T * 26) * 0.05); r.set('jaw', 0.9 * v); r.both('arm', -0.9, 0, 0.7); r.set('tail1', -0.35 * v); }
    if (n === 'stomp') { const u = t < 0.4 ? t / 0.4 : 0; r.set('legR', -1.1 * u); r.set('shinR', 0.8 * u); r.set('body', -0.15 * u + (t > 0.4 && t < 0.7 ? 0.2 : 0), 0, 0.12 * u); r.set('root', 0, 0, 0, 0, t > 0.4 && t < 0.65 ? -1.4 : 0); r.set('jaw', 0.3); }
    if (n === 'hurt') { r.set('body', -0.15 * h); r.set('head', -0.3 * h); } if (n === 'eat') { r.set('jaw', max(0, sin(T * 12)) * 0.5); } }
  r.emoMood = ''; if (s.emo) { const b = sin(T * 7.2); if (s.emo.n === 'sleep') { r.set('root', 0, 0, 0, 0, -8.6); r.both('leg', -1.3); r.both('shin', 1.5); r.set('head', 0.5); r.emoMood = 'sleep'; } else { r.set('root', 0, b * 0.3, b * 0.1, 0, abs(cos(T * 7.2)) * 2); r.both('arm', -1.2 + b * 0.8, 0, 0.6); r.set('head', 0, 0, b * 0.25); r.set('tail1', 0, -b * 0.5); r.set('legL', b > 0 ? -0.6 : 0); r.set('legR', b < 0 ? -0.6 : 0); r.set('jaw', 0.3); } if (s.emo.n === 'hug') { r.set('body', 0.3); r.set('head', 0.5, 0, sin(T * 3) * 0.1); r.both('arm', -1.5, 0, 0.6); } }
}

function siren(r, s, dt, T) {
  const k = r.k, q = T * (4 + k * 5), sw = s.water ? 1 : 0, br = sin(T * 1.7);
  const wave = 0.16 + k * 0.22 + sw * 0.08; r.set('root', sw * k * 1.35 + (1 - sw) * k * 0.28, 0, 0, 0, sin(T * 2) * 0.9 + (sw ? 0 : 0.6)); r.set('body', 0.03 + br * 0.02 - sw * k * 0.1, sin(T * 1.1) * 0.06, sin(T * 1.1) * 0.05);
  r.set('head', -s.look * 0.5 - sw * k * 0.9, s.lookY * 0.7, sin(T * 0.9) * 0.08); const bend = sw && k > 0.3 ? 0 : 0.32;
  r.set('tail1', bend * 0.9 + sin(q) * wave * 0.6, 0, sw ? 0 : sin(T * 1.6) * 0.08); r.set('tail2', bend * 1.2 + sin(q - 0.8) * wave); r.set('tail3', -bend * 1.5 + sin(q - 1.6) * wave * 1.2); r.set('tail4', -bend * 1.7 + sin(q - 2.4) * wave * 1.6);
  r.set('armL', 0.1 + sin(T * 1.6) * 0.12 + (sw ? 0.5 * k : 0), 0, 0.42 + br * 0.08); r.set('armR', 0.1 - sin(T * 1.6) * 0.12 + (sw ? 0.5 * k : 0), 0, -0.42 - br * 0.08); r.both('fore', -0.45); if (sw && k > 0.4) { r.set('armL', -0.6 + sin(q * 0.5), 0, 0.7); r.set('armR', -0.6 - sin(q * 0.5), 0, -0.7); }
  const fl = 0.12 + clamp(s.sp * 0.05, 0, 0.6); r.set('hair1', fl + sin(T * 1.9) * 0.1, 0, sin(T * 1.3) * 0.08); r.set('hair2', fl * 0.7 + sin(T * 1.9 - 0.9) * 0.16, 0, sin(T * 1.3 - 0.8) * 0.12); r.both('lock', 0.1 + sin(T * 1.9) * 0.08, 0, 0.06); r.both('ear', 0, sin(T * 2.2) * 0.2);
  if (s.act) { const { n, t } = s.act, h = hit(t);
    if (n === 'sing') { r.both('arm', -1.3 + sin(T * 2.4) * 0.25, 0, 0.9); r.both('fore', -0.3); r.set('body', -0.12, sin(T * 2) * 0.2, sin(T * 2.4) * 0.1); r.set('head', -0.25, 0, sin(T * 2.4) * 0.14); r.mouth = 0.5 + sin(T * 8) * 0.5; r.add('root', 0, 0, 0, 0, 2); }
    if (n === 'gulp') { r.j.maw.visible = t < 0.55; r.j.maw.scale.setScalar(1 + pulse(t, 0, 0.55) * 0.7); r.set('body', 0.45 * h); r.set('head', t < 0.4 ? -0.45 : 0.2); r.both('arm', -1.7 * h, 0, 0.6); if (t > 0.6) { r.set('armR', -1.9, 0, 0.5); r.set('foreR', -2); r.mood = 'happy'; } }
    if (n === 'cast' || n === 'swing') { r.set('armR', -1.6 * h, 0, -0.1); r.set('foreR', -0.1); r.set('body', 0.1, 0.4 * h); }
    if (n === 'hurt') { r.set('body', -0.3 * h); r.mood = 'wow'; } if (n === 'eat') { r.both('arm', -1.5, 0, -0.45); r.both('fore', -1.5); r.mouth = max(0, sin(T * 16)); } if (n === 'ko') { r.set('root', -1.45, 0, 0, 0, -8); r.mood = 'sleep'; } }
  r.emoMood = ''; if (s.emo) { const n = s.emo.n, b = sin(T * 7.2); r.emoMood = 'happy'; if (n === 'wave') { r.set('armR', -2.7, 0, -0.4 + sin(T * 11) * 0.35); } else if (n === 'sleep') { r.emoMood = 'sleep'; r.set('head', 0.4, 0, 0.25); } else if (n === 'hug') { r.set('armL', -1.55, 0, -0.35); r.set('armR', -1.55, 0, 0.35); r.both('fore', -0.75); r.set('head', -0.25, 0, 0.25); } else { r.set('root', 0, b * 0.5, b * 0.12, 0, abs(cos(T * 7.2)) * 1.6); r.set('armL', -1.8 + b, 0, 0.6); r.set('armR', -1.8 - b, 0, -0.6); r.set('head', 0, 0, b * 0.18); } }
}

function dragon(r, s, dt, T) {
  const p = r.phase, k = r.k, a = 0.5 * k, br = sin(T * 1.6), ph = [0, PI, PI, 0];
  ['legFL', 'legFR', 'legBL', 'legBR'].forEach((n, i) => { const q = p + ph[i]; r.set(n, -sin(q) * a); r.set(n.replace('leg', 'shin'), max(0, cos(q)) * a); });
  r.set('root', 0, 0, sin(p) * 0.03 * k, 0, abs(sin(p)) * 0.7 * k + br * 0.12); r.set('neck', br * 0.04 - s.look * 0.2, s.lookY * 0.25 + sin(T * 0.5) * 0.08); r.set('neck2', br * 0.05, s.lookY * 0.3 + sin(T * 0.5) * 0.1); r.set('head', -s.look * 0.3 + sin(T * 1.6 - 1) * 0.04, s.lookY * 0.3, sin(T * 0.7) * 0.05); r.set('jaw', r.mouth * 0.4);
  for (let i = 1; i < 5; i++) r.set('tail' + i, sin(T * 1.2 - i * 0.6) * 0.06, sin(T * 1.1 - i * 0.7) * 0.16 - sin(p - i) * 0.08 * k);
  // folded wings on the ground
  r.set('wingL', 0, 0.75, 0.55 + br * 0.03); r.set('wingR', 0, -0.75, -0.55 - br * 0.03); r.set('wingtL', 0, -2.35, 0); r.set('wingtR', 0, 2.35, 0);
  if (s.fly || (!s.gnd && !s.water)) {
    const climb = s.vy > 1 || s.sp < 4, sp = climb ? 9 : 5.2; r.wp = (r.wp || 0) + dt * sp; const f = sin(r.wp), glide = s.sp > 12 && s.vy < 0.5 ? 0.35 : 1;
    r.set('wingL', 0, -0.1, f * 0.62 * glide + 0.05); r.set('wingR', 0, 0.1, -f * 0.62 * glide - 0.05); r.set('wingtL', 0, 0.15, sin(r.wp - 0.9) * 0.55 * glide); r.set('wingtR', 0, -0.15, -sin(r.wp - 0.9) * 0.55 * glide);
    const pitch = clamp(-s.vy * 0.045, -0.6, 0.6); r.set('root', pitch - (1 - clamp(s.sp / 9, 0, 1)) * 0.28, 0, clamp(-s.turn * 0.35, -0.55, 0.55), 0, -f * 1.4 * glide); r.both('legF', 0.8); r.both('shinF', 0.6); r.both('legB', 1.15); r.both('shinB', 0.35); r.add('neck', 0.35 * clamp(s.sp / 12, 0, 1)); r.add('head', -0.2 * clamp(s.sp / 12, 0, 1)); for (let i = 1; i < 5; i++) r.set('tail' + i, sin(r.wp * 0.5 - i * 0.7) * 0.12, clamp(-s.turn * 0.15, -0.3, 0.3)); }
  if (s.act) { const { n, t } = s.act, h = hit(t); if (n === 'fire' || n === 'cast') { const v = n === 'fire' ? 1 : h; r.add('neck', 0.18 * v); r.add('head', -0.05); r.set('jaw', 0.75 * v); } if (n === 'gust') { r.set('wingL', 0, -0.5 + h, 0.9 - h * 1.5); r.set('wingR', 0, 0.5 - h, -0.9 + h * 1.5); r.set('wingtL', 0, 0, 0.3); r.set('wingtR', 0, 0, -0.3); r.set('root', -0.35 * h); } if (n === 'hurt') r.add('neck', -0.3 * h); if (n === 'eat') r.set('jaw', max(0, sin(T * 12)) * 0.5); }
  r.emoMood = ''; if (s.emo && s.gnd) { const b = sin(T * 7.2); if (s.emo.n === 'sleep') { r.set('root', 0, 0, 0, 0, -8); r.both('legF', -1.3); r.both('legB', -1.1); r.both('shinB', 1.6); r.set('neck', 0.7, 0.5); r.set('neck2', 0.4, 0.6); r.set('head', 0.1, 0.4); r.emoMood = 'sleep'; } else { r.set('root', 0, b * 0.2, b * 0.08, 0, abs(cos(T * 7.2)) * 1.6); r.set('neck2', 0, b * 0.3); r.set('head', 0, 0, b * 0.3); r.set('wingL', 0, 0, b * 0.5 + 0.2); r.set('wingR', 0, 0, b * 0.5 - 0.2); } if (s.emo.n === 'hug') { r.set('neck', 0.5, 0.2); r.set('head', 0.3, 0.3, sin(T * 2) * 0.1); r.set('wingL', 0, 0.9, -0.2); r.set('wingR', 0, -0.9, 0.2); } }
}
