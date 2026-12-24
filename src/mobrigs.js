// Box models for animals, villagers, pirates and baddies.
import { Rig } from './rig.js';
const GL = { glow: 1 };
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lt = (c, t = 0.3) => mix(c, '#ffffff', t), dk = (c, t = 0.25) => mix(c, '#1a1026', t);

const eyes = (r, x, y, z, s = 1, c = '#2a1c33') => { r.pair('eye', 'head', x, y, z, () => [[0, -s, 0, s * 1.3, s * 2, 0.3, c], [0.2 * s, 0.1 * s, 0.12, s * 0.5, s * 0.6, 0.3, '#ffffff', GL]]); r.joint('happy', 'head', 0, 0, 0, [-1, 1].flatMap((k) => [[k * x - s * 0.5, y - 0.4 * s, z, s * 0.7, 0.5, 0.3, c], [k * x + s * 0.5, y - 0.4 * s, z, s * 0.7, 0.5, 0.3, c], [k * x, y, z, s * 0.7, 0.5, 0.3, c]])); r.j.happy.visible = false; };

// Four-legged animals
const Q = {
  bunny: { c: '#f3e6da', px: 0.036, b: [6, 6, 8], leg: 2.6, hd: [6.4, 6, 6], ear: 'long', tail: 'puff' },
  bunnyw: { c: '#fff7fb', px: 0.036, b: [6, 6, 8], leg: 2.6, hd: [6.4, 6, 6], ear: 'long', tail: 'puff' },
  candybun: { c: '#ffb0d4', px: 0.038, b: [6, 6, 8], leg: 2.6, hd: [6.4, 6, 6], ear: 'long', tail: 'puff', belly: '#fff' },
  fox: { c: '#f08a42', px: 0.045, b: [5.4, 5.4, 10], leg: 4, hd: [6.6, 5.8, 5.4], ear: 'tri', sn: [2.6, 2, 3], tail: 'bush', tip: '#fff6ea', belly: '#fff6ea' },
  snowfox: { c: '#eef4ff', px: 0.045, b: [5.4, 5.4, 10], leg: 4, hd: [6.6, 5.8, 5.4], ear: 'tri', sn: [2.6, 2, 3], tail: 'bush', tip: '#bcd0f5' },
  redpanda: { c: '#c9603a', px: 0.043, b: [6.4, 6, 10], leg: 3.2, hd: [7.4, 6, 5.6], ear: 'round', earC: '#fff6ea', sn: [3, 2, 2], tail: 'bush', tip: '#7a3a2a', belly: '#3b2430', face: '#fff0e0' },
  deer: { c: '#c98f5c', px: 0.056, b: [6, 6.6, 12], leg: 9, hd: [5, 5.6, 5.6], ear: 'side', sn: [3, 2.6, 3], tail: 'puff', neck: 5, belly: '#f7e6d0', spots: 1, horns: 1 },
  sheep: { c: '#fffaf5', px: 0.056, b: [9, 8, 12], leg: 5, hd: [5.4, 6, 5.4], ear: 'side', hc: '#f3d6c2', tail: 'puff', wool: 1 },
  cloudsheep: { c: '#e9f2ff', px: 0.056, b: [9, 8, 12], leg: 5, hd: [5.4, 6, 5.4], ear: 'side', hc: '#c9b8f5', tail: 'puff', wool: 1 },
  gummy: { c: '#ff6b86', px: 0.045, b: [7, 7, 9], leg: 3.4, hd: [7.4, 6.6, 6], ear: 'round', sn: [3, 2, 1.6], tail: 'puff', belly: '#ff9aac' },
  babydino: { c: '#7fd49a', px: 0.05, b: [6.6, 6.6, 10], leg: 4, hd: [6.6, 6, 7], ear: 'none', sn: [5, 3, 2.4], tail: 'dino', neck: 3, belly: '#fdf0c4', spikes: '#ff9a7a' },
  emberling: { c: '#4a3a52', px: 0.045, b: [6, 5.6, 10], leg: 3.2, hd: [6.8, 5.6, 6], ear: 'horn', sn: [4.6, 2.6, 2.4], tail: 'dino', belly: '#ff8a4a', spikes: '#ffb347' },
  kitten: { c: '#f6b26a', px: 0.034, b: [5.4, 5, 8], leg: 3, hd: [7, 6, 5.6], ear: 'tri', tail: 'thin', belly: '#fff2e0' },
  kitten1: { c: '#8f8aa8', px: 0.034, b: [5.4, 5, 8], leg: 3, hd: [7, 6, 5.6], ear: 'tri', tail: 'thin', belly: '#eceaf5' },
  kitten2: { c: '#3b3444', px: 0.034, b: [5.4, 5, 8], leg: 3, hd: [7, 6, 5.6], ear: 'tri', tail: 'thin', belly: '#ffffff' },
  turtle: { c: '#8fcf6f', px: 0.05, b: [8, 3, 9], leg: 2, hd: [4.4, 4, 4.6], ear: 'none', tail: 'none', shell: '#5f8f5a' },
};
function quadCritter(o, tint) {
  const c = tint || o.c, d = dk(c, 0.18), bl = o.belly || lt(c, 0.4), [w, h, l] = o.b, r = new Rig(o.px); r.kind = 'quad'; r.pet = 1;
  const [hw, hh, hl] = o.hd, hc = o.hc || c;
  r.joint('root', null, 0, o.leg, 0); r.joint('body', 'root', 0, 0, 0, [[0, 0, 0, w, h, l, c], [0, -0.3, 0.3, w * 0.8, 1, l * 0.9, bl], ...(o.wool ? [[0, h - 0.4, 0, w * 0.8, 1.4, l * 0.8, c], [w / 2, 1, 0, 1, h * 0.7, l * 0.7, c], [-w / 2, 1, 0, 1, h * 0.7, l * 0.7, c]] : []), ...(o.shell ? [[0, h - 0.6, 0, w + 1.4, 1.6, l + 1.2, o.shell], [0, h + 1, 0, w - 0.6, 1.8, l - 1.6, dk(o.shell, 0.12)], [0, h + 2.8, 0, w - 3, 1, l - 4, o.shell]] : []), ...(o.spots ? [[w / 2, h * 0.7, 2, 0.3, 1.2, 1.2, '#fff'], [w / 2, h * 0.5, -2, 0.3, 1.2, 1.2, '#fff'], [-w / 2, h * 0.7, 1, 0.3, 1.2, 1.2, '#fff'], [-w / 2, h * 0.5, -3, 0.3, 1.2, 1.2, '#fff']] : []), ...(o.spikes ? [2.6, 0, -2.6].map((z) => [0, h, z, 1, 1.4, 1.5, o.spikes]) : [])]);
  const ny = o.neck ? o.neck : 0; if (ny) r.joint('neck', 'body', 0, h * 0.5, l / 2 - 1, [[0, 0, 0, w * 0.55, ny + h * 0.4, 3, c]], 0.25);
  r.joint('head', ny ? 'neck' : 'body', 0, ny ? ny + h * 0.2 : h * 0.45, ny ? 0.6 : l / 2 - 0.6, [[0, 0, hl / 2 - 1.4, hw, hh, hl, hc], ...(o.face ? [[hw * 0.3, 0, hl - 1.5, hw * 0.34, hh * 0.5, 0.4, o.face], [-hw * 0.3, 0, hl - 1.5, hw * 0.34, hh * 0.5, 0.4, o.face]] : []), ...(o.sn ? [[0, 0.3, hl - 1.4 + o.sn[2] / 2, ...o.sn, bl], [0, 0.3 + o.sn[1] - 0.7, hl - 1.4 + o.sn[2], 1.1, 0.9, 0.4, '#2a1c33']] : [[0, hh * 0.28, hl - 1.3, 0.9, 0.7, 0.4, '#ff8fa8']]), [hw * 0.36, hh * 0.18, hl - 1.35, 1.1, 0.7, 0.2, '#ffa3b8'], [-hw * 0.36, hh * 0.18, hl - 1.35, 1.1, 0.7, 0.2, '#ffa3b8'], ...(o.wool ? [[0, hh - 0.6, 1, hw + 1, 1.8, hl - 1, c]] : []), ...(o.horns ? [[1.4, hh, 0.6, 0.6, 3, 0.6, '#8a6242'], [-1.4, hh, 0.6, 0.6, 3, 0.6, '#8a6242'], [2.3, hh + 1.8, 0.6, 1.6, 0.6, 0.6, '#8a6242'], [-2.3, hh + 1.8, 0.6, 1.6, 0.6, 0.6, '#8a6242']] : [])], ny ? -0.25 : 0);
  eyes(r, hw * 0.27, hh * 0.55, hl - 1.3, o.sn && o.sn[0] > 4 ? 0.75 : 0.85);
  const E = o.ear, ec = o.earC || c; if (E === 'long') r.pair('ear', 'head', hw * 0.25, hh - 0.2, 0.4, () => [[0, 0, 0, 1.7, 5.4, 1, c], [0, 0.5, 0.5, 0.9, 4, 0.2, '#ffb3c4']], -0.12, 0, -0.1); if (E === 'tri') r.pair('ear', 'head', hw * 0.32, hh - 0.2, 0.6, () => [[0, 0, 0, 2.2, 1.4, 1, c], [0, 1.3, 0, 1.2, 1.1, 0.9, d], [0, 0.1, 0.5, 1, 1.1, 0.2, '#ffb3c4']], 0, 0, -0.1); if (E === 'round') r.pair('ear', 'head', hw * 0.4, hh - 0.8, 0.4, () => [[0, 0, 0, 2.2, 2.2, 1, ec]]); if (E === 'side') r.pair('ear', 'head', hw * 0.5, hh * 0.7, 0.2, (s) => [[s * 1.2, -0.4, 0, 2.6, 1.3, 1, hc]], 0, 0, -0.2); if (E === 'horn') r.pair('ear', 'head', hw * 0.3, hh, 0, () => [[0, 0, 0, 1, 1.6, 1, '#ffb347']]);
  r.pair('legF', 'body', w / 2 - 1.1, 0.4, l / 2 - 1.4, () => [[0, -o.leg - 0.4, 0, 1.9, o.leg + 0.6, 1.9, o.wool ? hc : o.belly === '#3b2430' ? '#3b2430' : c]]); r.pair('legB', 'body', w / 2 - 1.1, 0.4, -l / 2 + 1.4, () => [[0, -o.leg - 0.4, 0, 2, o.leg + 0.6, 2.1, o.wool ? hc : o.belly === '#3b2430' ? '#3b2430' : c]]);
  const t = o.tail; if (t === 'puff') r.joint('tail1', 'body', 0, h * 0.6, -l / 2, [[0, -1, -0.8, 2.4, 2.4, 2, lt(c, 0.5)]]); if (t === 'bush') { r.joint('tail1', 'body', 0, h * 0.7, -l / 2 + 0.4, [[0, -1.2, -2, 2.6, 2.6, 4.4, c]], 0.5); r.joint('tail2', 'tail1', 0, 0, -3.6, [[0, -1.6, -1.6, 3.2, 3.2, 4, c]], 0.2); r.joint('tail3', 'tail2', 0, 0, -3, [[0, -1.2, -1.2, 2.4, 2.4, 2.8, o.tip]]); } if (t === 'thin') { r.joint('tail1', 'body', 0, h * 0.8, -l / 2, [[0, -0.6, -1.6, 1.2, 1.2, 3.6, c]], 0.9); r.joint('tail2', 'tail1', 0, 0, -3, [[0, -0.5, -1.6, 1, 1, 3.4, d]], 0.3); } if (t === 'dino') { r.joint('tail1', 'body', 0, h * 0.4, -l / 2 + 0.4, [[0, -1.6, -1.8, w * 0.7, 3.6, 4, c]]); r.joint('tail2', 'tail1', 0, 0, -3.4, [[0, -1, -1.6, w * 0.4, 2.2, 3.8, c]]); }
  return r;
}
function bird(kind) {
  const P = kind === 'penguin', r = new Rig(P ? 0.05 : 0.04); r.kind = 'bird'; const c = P ? '#3b4a78' : kind === 'duck' ? '#fff8e6' : kind === 'flamingo' ? '#ff9cc4' : '#ffd84f', b = P ? '#ffffff' : lt(c, 0.4), lg = kind === 'flamingo' ? 9 : 1.6;
  r.joint('root', null, 0, lg, 0); r.joint('body', 'root', 0, 0, 0, P ? [[0, 0, 0, 7.4, 9, 6.4, c], [0, 0.4, 3, 5.6, 7.4, 0.8, b]] : [[0, 0, 0, 6, 5, 8, c], [0, 3, -4.4, 3.4, 2, 2, c]]);
  if (kind === 'flamingo') r.joint('neck', 'body', 0, 3.4, 3, [[0, 0, 0, 1.8, 8, 1.8, c]]);
  r.joint('head', r.j.neck ? 'neck' : 'body', 0, P ? 8.6 : r.j.neck ? 7 : 4.6, P ? 0 : r.j.neck ? 0.4 : 2.8, [[0, 0, 0, P ? 7 : 4.6, P ? 5.6 : 4.6, P ? 6 : 4.6, c], ...(P ? [[1.6, 0.4, 2.8, 2.6, 3.6, 0.6, b], [-1.6, 0.4, 2.8, 2.6, 3.6, 0.6, b]] : []), [0, 1, P ? 3.6 : 3, P ? 2 : 2.8, 1.1, 1.8, '#ff9a3c'], [P ? 2.6 : 1.8, 0.8, P ? 3.1 : 2.3, 0.9, 0.6, 0.2, '#ffa3b8'], [P ? -2.6 : -1.8, 0.8, P ? 3.1 : 2.3, 0.9, 0.6, 0.2, '#ffa3b8'], ...(P ? [[0, -0.6, 0, 7.6, 1.2, 6.8, '#ff6f8f']] : [])]);
  eyes(r, P ? 1.7 : 1.3, P ? 2.8 : 2.8, P ? 3.1 : 2.3, 0.7); r.pair('wing', 'body', P ? 3.9 : 3.2, P ? 7.4 : 4, 0, () => [[0, P ? -6 : -3, 0, 0.8, P ? 6.4 : 3.2, P ? 3 : 5, dk(c, 0.1)]]); r.pair('leg', 'root', 1.5, 0.2, 0, () => [[0, -lg, 0.2, lg > 5 ? 0.7 : 1.4, lg, lg > 5 ? 0.7 : 1.4, '#ff9a3c'], [0, -lg, 0.8, 1.9, 0.6, 2.6, '#ff9a3c']]); return r;
}
function crab() { const r = new Rig(0.04); r.kind = 'crab'; const c = '#ff6f5e'; r.joint('root', null, 0, 3, 0); r.joint('body', 'root', 0, 0, 0, [[0, 0, 0, 9, 4, 6, c], [0, 4, 0, 7, 1, 4.6, lt(c, 0.2)]]); r.joint('head', 'body', 0, 4.4, 2, [[1.6, 0, 0, 0.7, 2, 0.7, c], [-1.6, 0, 0, 0.7, 2, 0.7, c], [0, -3, 1.1, 1.6, 0.5, 0.2, '#7a2030']]); eyes(r, 1.6, 2.6, 0.5, 0.8); r.pair('arm', 'body', 5, 2, 2, (s) => [[s * 1.4, -0.4, 1, 3, 1.4, 1.4, c], [s * 3, -0.6, 2.4, 2.8, 2.4, 3, lt(c, 0.12)]]); r.pair('legF', 'body', 4.4, 0.4, 0.6, (s) => [[s * 1.4, -3, 0, 1, 3.4, 1, dk(c, 0.1)]]); r.pair('legB', 'body', 4.4, 0.4, -1.8, (s) => [[s * 1.4, -3, 0, 1, 3.4, 1, dk(c, 0.1)]]); return r; }
export function fish(c = '#ff9a4c') { const r = new Rig(0.04); r.kind = 'fish'; r.joint('root', null, 0, 0, 0, [[0, -2.4, 0, 2.6, 5, 8, c], [0, 2.4, 0, 0.8, 1.6, 4, lt(c)], [0, -1.6, 0.5, 2.9, 1.6, 6, lt(c, 0.5)], [1.4, 0.2, 2.6, 0.3, 1.2, 1.2, '#1d1424'], [-1.4, 0.2, 2.6, 0.3, 1.2, 1.2, '#1d1424']]); r.joint('tail1', 'root', 0, 0, -4, [[0, -1.2, -1.2, 1.2, 2.4, 2.6, c], [0, -2.6, -3, 0.7, 5.2, 2, lt(c)]]); return r; }
export function butterfly(c = '#ff8fd0') { const r = new Rig(0.03); r.kind = 'butterfly'; r.joint('root', null, 0, 0, 0, [[0, -0.5, 0, 0.8, 0.9, 5, '#3a2a44']]); r.pair('wing', 'root', 0.3, 0.2, 0, (s) => [[s * 2.6, 0, 1.4, 5, 0.3, 4, c], [s * 2, 0, -2, 3.6, 0.3, 3, lt(c, 0.4)], [s * 3, 0.05, 1.4, 1.8, 0.32, 1.6, '#ffffff']]); return r; }

// Standing people and animal villagers
function person(o) {
  const r = new Rig(o.px || 0.05), c = o.c, S = o.shirt, P = o.pants || S, h = o.human; r.kind = 'biped'; const L = h ? 11 : 5.4, bw = h ? 8.4 : 7.4, bh = h ? 10.4 : 7.6;
  r.joint('root', null, 0, L, 0, [[0, -0.6, 0, bw * 0.86, 1.8, 4.6, P]]);
  r.joint('body', 'root', 0, 1, 0, [[0, 0, 0, bw, bh, 5, S], ...(o.apron ? [[0, -1, 2.6, bw * 0.74, bh * 0.8, 0.4, o.apron]] : []), ...(o.stripes ? [1.4, 4.4, 7.4].map((y) => [0, y, 0, bw + 0.2, 1.4, 5.2, o.stripes]) : []), ...(o.vest ? [[bw * 0.36, -0.4, 0, bw * 0.34, bh + 0.5, 5.6, o.vest], [-bw * 0.36, -0.4, 0, bw * 0.34, bh + 0.5, 5.6, o.vest]] : []), ...(o.sash ? [[0, 0, 0, bw + 0.4, 1.4, 5.5, o.sash]] : []), ...(o.scarf ? [[0, bh - 1, 0, bw * 0.8, 1.7, 6, o.scarf], [2, bh - 4, 3, 1.8, 3.6, 0.7, o.scarf]] : []), ...(o.tie ? [[0, bh - 2.4, 2.7, 2.6, 1.6, 0.5, o.tie]] : [])]);
  const hw = h ? 8 : 9.6, hh = h ? 8 : 8, hl = h ? 7.6 : 8; const ex = []; const f = o.kind;
  if (h) ex.push([0, 2.6, 4, 1.4, 1.6, 0.9, dk(c, 0.08)]); else ex.push([0, 0.6, hl / 2 + (o.sn || 0.8) / 2, o.snw || 4, 2.8, o.sn || 0.8, o.muz || lt(c, 0.5)], [0, 2.6, hl / 2 + (o.sn || 0.8), 1.4, 0.9, 0.5, '#2a1c33']);
  if (o.beard) ex.push([0, -1.6, 3.6, 7.6, 3.6, 1.4, o.beard], [0, -2.8, 3.4, 4.6, 1.6, 1.2, o.beard], [0, 1.9, 4, 4.4, 0.8, 0.6, o.beard]); if (o.hair) ex.push([0, hh - 1.2, -0.4, hw + 0.5, 1.8, hl + 0.4, o.hair], [0, 1.6, -hl / 2, hw + 0.4, hh - 2, 1, o.hair]);
  if (o.mask) ex.push([2.2, 2.6, hl / 2, 3.2, 2.8, 0.4, o.mask], [-2.2, 2.6, hl / 2, 3.2, 2.8, 0.4, o.mask]);
  if (o.patch) ex.push([-1.9, 2.8, 4, 2.6, 2.2, 0.6, '#1d1826'], [0, 4.6, 0, hw + 0.4, 0.5, hl + 0.4, '#1d1826']);
  r.joint('head', 'body', 0, bh, 0, [[0, 0, 0, hw, hh, hl, c], [hw * 0.34, 1.2, hl / 2, 1.3, 0.8, 0.25, '#ffa3b8'], [-hw * 0.34, 1.2, hl / 2, 1.3, 0.8, 0.25, '#ffa3b8'], ...ex]);
  eyes(r, h ? 1.9 : 2.3, h ? 4 : 4.4, hl / 2 + 0.1, h ? 0.85 : 1.05); r.joint('mouthO', 'head', 0, h ? 1 : 0.7, hl / 2 + (h ? 0 : o.sn || 0.8), [[0, -0.5, 0.1, 1.6, 1.3, 0.3, '#7a2440']]); r.j.mouthO.visible = false;
  if (o.ear === 'long') r.pair('ear', 'head', 2.4, hh, 0, () => [[0, 0, 0, 2.2, 7, 1.3, c], [0, 0.6, 0.6, 1.2, 5.4, 0.2, '#ffb3c4']], 0, 0, -0.12); if (o.ear === 'tri') r.pair('ear', 'head', 3, hh - 0.2, 0, () => [[0, 0, 0, 2.8, 1.8, 1.4, c], [0, 1.7, 0, 1.6, 1.4, 1.2, dk(c, 0.25)], [0, 0.2, 0.7, 1.4, 1.5, 0.2, '#ffb3c4']], 0, 0, -0.1); if (o.ear === 'round') r.pair('ear', 'head', 3.9, hh - 1.4, 0, () => [[0, 0, 0, 2.8, 2.8, 1.4, o.earC || c], [0, 0.6, 0.7, 1.4, 1.4, 0.2, '#ffb3c4']]);
  const H = []; if (o.hat === 'top') H.push([0, hh - 0.2, 0, hw * 1.05, 0.7, hw * 1.05, '#3a3350'], [0, hh + 0.4, 0, hw * 0.66, 4.4, hw * 0.66, '#3a3350'], [0, hh + 0.6, 0, hw * 0.7, 1, hw * 0.7, '#ff7fb0']); if (o.hat === 'chef') H.push([0, hh - 0.2, 0, hw * 0.8, 1.6, hw * 0.8, '#fff'], [0, hh + 1.3, 0, hw * 1.02, 3, hw * 1.02, '#fff']); if (o.hat === 'straw') H.push([0, hh - 0.3, 0, hw * 1.7, 0.7, hw * 1.7, '#f0cf7a'], [0, hh + 0.4, 0, hw * 0.8, 2, hw * 0.8, '#f0cf7a'], [0, hh + 0.4, 0, hw * 0.84, 0.7, hw * 0.84, '#e9545d']); if (o.hat === 'cap') H.push([0, hh - 0.4, 0, hw * 1.04, 1.8, hl * 1.06, o.hatC || '#5b7cf0'], [0, hh - 0.4, hl * 0.7, hw * 0.8, 0.5, 3, dk(o.hatC || '#5b7cf0', 0.2)]); if (o.hat === 'phones') H.push([0, hh, 0, hw + 1, 0.9, 1.6, '#3a3350'], [hw / 2 + 0.6, 2.4, 0, 1.4, 3.4, 3.2, '#55cfd6'], [-hw / 2 - 0.6, 2.4, 0, 1.4, 3.4, 3.2, '#55cfd6']); if (o.hat === 'bandana') H.push([0, hh - 1.6, 0, hw + 0.7, 2.2, hl + 0.7, o.hatC], [0, hh - 1.8, -hl / 2 - 0.8, 2, 1.8, 1.4, o.hatC]); if (o.hat === 'pirate') H.push([0, hh - 0.4, 0, hw * 1.5, 1.2, hl * 0.9, '#2a2433'], [0, hh + 0.6, 0.6, hw * 1.2, 3, 2.4, '#2a2433'], [0, hh + 1.4, 2, 2, 1.6, 0.3, '#ffffff']); if (o.hat === 'beanie') H.push([0, hh - 1, 0, hw + 0.6, 2.6, hl + 0.6, o.hatC || '#6cc9ff'], [0, hh - 1.2, 0, hw + 0.9, 1.2, hl + 0.9, '#fff'], [0, hh + 1.5, 0, 2.2, 2.2, 2.2, '#fff']); if (o.hat === 'flower') H.push([3, hh - 0.6, 2, 2.4, 1.6, 2.4, '#ff7fb0'], [3, hh + 0.6, 2, 1, 0.8, 1, '#ffd66b']); if (o.hat === 'horns') H.push([2.6, hh - 0.2, 1, 1.5, 2, 1.5, '#ffd9a0'], [2.9, hh + 1.6, 1, 0.9, 1.3, 0.9, '#fff3d6'], [-2.6, hh - 0.2, 1, 1.5, 2, 1.5, '#ffd9a0'], [-2.9, hh + 1.6, 1, 0.9, 1.3, 0.9, '#fff3d6']);
  if (H.length) r.joint('acc', 'head', 0, 0, 0, H);
  const aw = h ? 3 : 2.6; r.pair('arm', 'body', bw / 2 + aw / 2 - 0.2, bh - 1, 0, () => [[0, -4.4, 0, aw, 5, aw + 0.4, S], ...(o.stripes ? [[0, -2.6, 0, aw + 0.2, 1.4, aw + 0.6, o.stripes]] : [])]); r.pair('fore', 'arm', 0, -4, 0, () => [[0, -3.4, 0, aw - 0.3, 3.8, aw, h ? c : S], [0, -4.4, 0, aw - 0.2, 1.4, aw, c]]);
  const l2 = L / 2; r.pair('leg', 'root', bw * 0.24, 0, 0, () => [[0, -l2, 0, 3, l2, 3.4, P]]); r.pair('shin', 'leg', 0, -l2, 0, () => [[0, -l2, 0, 2.8, l2, 3.2, h ? P : c], [0, -l2, 0.5, 3.2, 1.5, 4.4, o.shoe || dk(P, 0.35)]]);
  if (o.tail === 'bush') { r.joint('tail1', 'root', 0, 0, -2, [[0, -1.4, -2.2, 3, 3, 5, c]], 0.6); r.joint('tail2', 'tail1', 0, 0, -4, [[0, -1.8, -1.8, 3.6, 3.6, 4.4, o.tip || '#fff']], 0.2); } if (o.tail === 'puff') r.joint('tail1', 'root', 0, 0, -2.4, [[0, -1, -1, 2.8, 2.8, 2.4, '#fff']]); if (o.tail === 'imp') { r.joint('tail1', 'root', 0, 0, -2, [[0, -0.5, -2.4, 1, 1, 5, c]], -0.4); r.joint('tail2', 'tail1', 0, 0, -4.6, [[0, -0.5, -1.4, 0.9, 0.9, 3, c], [0, -0.4, -3.4, 2.6, 0.8, 1.8, dk(c)]], 0.8); }
  if (o.wings) r.pair('wing', 'body', 2, 6, -2.8, (s) => [[s * 3, 0, 0, 6, 0.9, 0.9, dk(c, 0.3)], [s * 3.4, -3.4, 0, 5, 3.6, 0.3, dk(c, 0.15)]], 0, 0.4, 0.3);
  if (o.sword) { r.joint('tool', 'foreR', 0, -4, 0.6, [[0, -0.5, 0.4, 0.9, 0.9, 3, '#6b4a3a'], [0, -0.7, 2, 3, 1.2, 0.8, '#ffd66b'], [0, -0.5, 6.4, 1.3, 0.8, 8, '#dfe5f5']]); }
  return r;
}
const N = {
  mayor: { kind: 'bunny', c: '#fff3ea', shirt: '#6c7bff', vest: '#3f4aa8', tie: '#ff7fb0', ear: 'long', hat: 'top', tail: 'puff', pants: '#3a3350' },
  chef: { kind: 'panda', c: '#d2693f', muz: '#fff0e0', shirt: '#ffffff', apron: '#ff8fbc', ear: 'round', earC: '#fff0e0', hat: 'chef', tail: 'bush', tip: '#7a3a2a' },
  shop: { kind: 'penguin', c: '#3f4f82', muz: '#ff9a3c', snw: 3, sn: 2, shirt: '#ffffff', vest: '#a57af0', hat: 'flower', mask: '#ffffff' },
  farmer: { kind: 'bear', c: '#a8754d', shirt: '#e9545d', apron: '#5b7cf0', pants: '#5b7cf0', ear: 'round', hat: 'straw' },
  dj: { kind: 'cat', c: '#a57af0', shirt: '#2a2140', scarf: '#ffd66b', ear: 'tri', hat: 'phones', tail: 'bush', tip: '#d9c4ff' },
  fisher: { kind: 'otter', c: '#8c6a56', muz: '#f3dcc4', shirt: '#ffd66b', ear: 'round', hat: 'cap', hatC: '#4fbfae' },
  racer: { kind: 'fox', c: '#f08a42', muz: '#fff6ea', sn: 2.6, shirt: '#ffffff', stripes: '#e9545d', ear: 'tri', scarf: '#5b7cf0', tail: 'bush' },
  mama: { kind: 'cat', c: '#f6b26a', shirt: '#7fcf9a', apron: '#ffffff', ear: 'tri', hat: 'flower', tail: 'bush', tip: '#fff2e0' },
  sakura: { kind: 'fox', c: '#fff4f8', sn: 2.6, shirt: '#ff9cc2', sash: '#e9545d', ear: 'tri', hat: 'flower', tail: 'bush', tip: '#ffc2d9' },
  snow: { kind: 'bear', c: '#f4f9ff', shirt: '#6cc9ff', scarf: '#ff7f8f', ear: 'round', hat: 'beanie' },
  ember: { kind: 'imp', c: '#ff8a5a', shirt: '#4a3a52', ear: 'none', hat: 'horns', tail: 'imp', wings: 1 },
  dina: { kind: 'dino', c: '#6fcf97', muz: '#d9f5c8', sn: 2.4, snw: 6, shirt: '#d9aa72', pants: '#8a6242', hat: 'straw', tail: 'bush', tip: '#6fcf97' },
  finn: { kind: 'otter', c: '#6b5a72', muz: '#f3dcc4', shirt: '#5b7cf0', stripes: '#ffffff', ear: 'round', hat: 'cap', hatC: '#ffffff' },
  toffee: { kind: 'bear', c: '#ffb3d1', shirt: '#8a5638', apron: '#fff3e2', ear: 'round', hat: 'chef' },
};
const PIR = [
  { c: '#e8b48c', beard: '#6b4a3a', shirt: '#f8f5f4', stripes: '#e9545d', pants: '#3f4b78', hat: 'bandana', hatC: '#e9545d' }, { c: '#c98f66', beard: '#2a2433', shirt: '#f8f5f4', stripes: '#5b7cf0', pants: '#4a3a52', hat: 'bandana', hatC: '#5b7cf0', patch: 1 }, { c: '#f0c4a0', beard: '#d98a3a', shirt: '#e9545d', vest: '#3a2a44', pants: '#3a3350', hat: 'pirate' }, { c: '#8d5a3c', beard: '#1d1826', shirt: '#ffd66b', vest: '#5a3a30', pants: '#4a5a4a', hat: 'bandana', hatC: '#4fae5d' }, { c: '#e8b48c', beard: '#c9c4d4', shirt: '#f8f5f4', stripes: '#4a4358', pants: '#6b4a3a', hat: 'pirate', patch: 1 }];
function gloom(boss) {
  const r = new Rig(boss ? 0.19 : 0.055), c = boss ? '#4a3a86' : '#54468f'; r.kind = 'gloom'; r.joint('root', null, 0, 0, 0, [[0, 0, 0, 11, 9, 10, c], [0, 9, 0, 8, 1.6, 7.6, lt(c, 0.12)], [0, 0, 0, 12.4, 2.4, 11.4, dk(c, 0.2)], [5.4, 2.6, 0, 1, 4, 6, lt(c, 0.08)], [-5.4, 2.6, 0, 1, 4, 6, lt(c, 0.08)]]);
  r.joint('head', 'root', 0, 3, 5, [[0, 0, 0.1, 3, 0.8, 0.4, '#1d1435'], [2, -0.6, 0.1, 1, 0.8, 0.4, '#1d1435'], [-2, -0.6, 0.1, 1, 0.8, 0.4, '#1d1435'], [2.8, 3.8, 0.2, 2.6, 0.8, 0.4, '#1d1435', { rz: 0.3 }], [-2.8, 3.8, 0.2, 2.6, 0.8, 0.4, '#1d1435', { rz: -0.3 }], [3.8, 0.4, 0, 1.2, 0.7, 0.3, '#c77fe0'], [-3.8, 0.4, 0, 1.2, 0.7, 0.3, '#c77fe0']]);
  r.pair('eye', 'head', 2.5, 2.2, 0.1, () => [[0, -1.3, 0, 2, 2.4, 0.4, '#ffe27a', GL], [0, -0.9, 0.12, 0.9, 1.5, 0.4, '#1d1435']]); if (boss) { r.joint('acc', 'root', 0, 10, 0, [[0, 0, 0, 6.4, 1.4, 6.4, '#ffd354'], ...[[-2.4, 2.4], [2.4, 2.4], [-2.4, -2.4], [2.4, -2.4], [0, 2.6]].map(([a, b]) => [a, 1.2, b, 1.2, 1.8, 1.2, '#ffd354']), [0, 0.3, 3.3, 1.2, 0.9, 0.3, '#ff4f8b', GL]]); r.pair('arm', 'root', 6.6, 4.4, 0.5, (s) => [[s * 1.2, -3.4, 0.6, 2.8, 4.4, 3, c], [s * 1.4, -4.6, 1.2, 3.4, 2, 3.8, lt(c, 0.12)]]); }
  else r.pair('ear', 'root', 3.2, 9.6, 0, () => [[0, 0, 0, 1.6, 2.6, 1.4, c]], 0, 0, -0.3); return r;
}
export function makeMob(type, v = 0) {
  if (Q[type]) return quadCritter(Q[type]); if (['duck', 'chick', 'penguin', 'flamingo'].includes(type)) return bird(type); if (type === 'crab') return crab();
  if (N[type]) return person({ px: 0.062, ...N[type] }); if (type === 'pirate') return person({ px: 0.0585, human: 1, sword: 1, ...PIR[v % 5] }); if (type === 'imp') return person({ px: 0.05, c: '#ff5f5a', shirt: '#5a2740', hat: 'horns', tail: 'imp', wings: 1 });
  if (type === 'gloom') return gloom(); if (type === 'boss') return gloom(1); return quadCritter(Q.bunny);
}
export const isVillager = (t) => !!N[t];

export function animateMob(r, s, dt) {
  const T = s.time, { sin, cos, abs, PI, max } = Math; r.begin(); r.mood = s.happy ? 'happy' : ''; r.mouth = 0; r.k = (r.k || 0) + (Math.min(1, s.sp / 2.5) - (r.k || 0)) * Math.min(1, dt * 8); const k = r.k; r.phase += s.sp * dt * 4; const p = r.phase;
  if (r.kind === 'bird') { r.set('root', 0, 0, sin(p) * 0.14 * k, 0, abs(sin(p)) * 0.8 * k); r.set('legL', -sin(p) * 0.8 * k); r.set('legR', sin(p) * 0.8 * k); r.both('wing', 0, 0, s.happy || !s.gnd ? 0.8 + sin(T * 20) * 0.7 : 0.08 + sin(T * 2) * 0.05); r.set('head', sin(T * 0.8) * 0.1, sin(T * 0.6) * 0.4 * (1 - k)); }
  else if (r.kind === 'crab') { r.set('root', 0, 0, sin(p * 2) * 0.06 * k, 0, abs(sin(p)) * 0.5 * k); r.set('legFL', 0, 0, sin(p) * 0.4 * k); r.set('legFR', 0, 0, sin(p) * 0.4 * k); r.set('legBL', 0, 0, -sin(p) * 0.4 * k); r.set('legBR', 0, 0, -sin(p) * 0.4 * k); r.set('armL', 0, 0, 0.2 + sin(T * 2) * 0.2 + (s.happy ? 0.8 : 0)); r.set('armR', 0, 0, -0.2 - sin(T * 2 + 1) * 0.2 - (s.happy ? 0.8 : 0)); }
  else if (r.kind === 'fish') { r.set('root', 0, sin(T * 9) * 0.14); r.set('tail1', 0, -sin(T * 9 - 0.8) * 0.5); }
  else if (r.kind === 'butterfly') { r.set('wingL', 0, 0, 0.3 + sin(T * 18) * 0.9); r.set('wingR', 0, 0, -0.3 - sin(T * 18) * 0.9); r.j.wingL.rotation.z = 0.3 + sin(T * 18) * 0.9; r.j.wingR.rotation.z = -r.j.wingL.rotation.z; }
  else if (r.kind === 'gloom') { const b = sin(T * 4), a = s.act && s.act.n === 'slam' ? s.act.t : -1; r.set('root', 0, 0, s.dizzy ? sin(T * 6) * 0.2 : b * 0.03); r.in.scale.set(r.px * (1 + b * 0.05), r.px * (1 - b * 0.06 + (s.vy > 1 ? 0.18 : 0) - (a > 0.4 && a < 0.6 ? 0.3 : 0)), r.px * (1 + b * 0.05)); r.both('arm', s.act ? -2.2 : -0.2 + b * 0.15, 0, 0.3); r.both('ear', 0, 0, b * 0.1); }
  if (r.kind === 'quad') return 1; r.apply(dt, 14); return 0;
}
