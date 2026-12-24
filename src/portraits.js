// Small pictures of characters, rendered once with the game's own renderer.
import * as THREE from '../vendor/three.module.min.js';
import { makeForm, FORMS } from './characters.js';
import { makeMob, animateMob } from './mobrigs.js';
import { animate } from './anim.js';
import { FILL } from './rig.js';
const LUT = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255; LUT[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }
let S, cam, rt; const N = 144;
const VIEW = { kitty: [1.22, 1.15], cat: [0.42, 1.02, 0.05], trex: [2.45, 2.75, 0.62], siren: [1.28, 1.2], wolfie: [1.55, 1.15], wolf: [1.36, 1.55, 0.42], dragon: [2.45, 3.1, 0.8], demon: [1.7, 1.35], grump: [1.5, 4.0] };
export function portrait(R, kind, look) {
  if (!S) { S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xffffff, 0xd8b8c8, 2.4)); const l = new THREE.DirectionalLight(0xfff4e0, 2.6); l.position.set(2, 3, 5); S.add(l); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); }
  const form = FORMS[kind], r = form ? makeForm(kind, look || {}) : makeMob(kind === 'grump' ? 'boss' : kind); const s = { time: 1.1, sp: 0, gnd: true, vy: 0, look: 0, lookY: 0, turn: 0 }; r.g.rotation.y = kind === 'dragon' || kind === 'wolf' || kind === 'cat' || kind === 'trex' ? 0.62 : 0.3; for (let i = 0; i < 20; i++) { s.time = 1 + i / 60; if (form || r.kind === 'biped' || animateMob(r, s, 1 / 30)) animate(r, s, 1 / 30); }
  S.add(r.g); const [y, h, x0 = 0] = VIEW[kind] || [1.08, 1.32], d = h / (2 * Math.tan((12 * Math.PI) / 180)); cam.position.set(x0, y + d * 0.06, d); cam.lookAt(x0, y, 0); const f0 = FILL.value; FILL.value = 0.1; const old = R.getRenderTarget(), sh = R.shadowMap.enabled, a = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()); R.shadowMap.enabled = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(S, cam); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(old); R.setClearColor(cc, a); R.shadowMap.enabled = sh; S.remove(r.g); r.dispose(); FILL.value = f0;
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); for (let y2 = 0; y2 < N; y2++) for (let x = 0; x < N; x++) { const q = ((N - 1 - y2) * N + x) * 4, t = (y2 * N + x) * 4, al = px[q + 3] / 255 || 1; im.data[t] = LUT[Math.min(255, px[q] / al)]; im.data[t + 1] = LUT[Math.min(255, px[q + 1] / al)]; im.data[t + 2] = LUT[Math.min(255, px[q + 2] / al)]; im.data[t + 3] = px[q + 3]; } g.putImageData(im, 0, 0); return c.toDataURL();
}
