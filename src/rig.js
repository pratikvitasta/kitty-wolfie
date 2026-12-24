// Jointed box models. Every joint is one merged mesh, so a character costs few draw calls.
import * as THREE from '../vendor/three.module.min.js';
import { rng, damp } from './util.js';

let grain;
function grainTex() {
  if (grain) return grain;
  const n = 32, d = new Uint8Array(n * n * 4), r = rng(9);
  for (let i = 0; i < n * n; i++) { const v = 236 + r() * 19; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  grain = new THREE.DataTexture(d, n, n); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.NearestFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.colorSpace = THREE.SRGBColorSpace; grain.needsUpdate = true;
  return grain;
}
const F = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];
const col = new THREE.Color(), v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), eu = new THREE.Euler();

// box: [centre x, bottom y, centre z, width, height, depth, colour, {glow, rx, ry, rz}]
export function boxGeo(boxes) {
  const P = [], N = [], C = [], UV = [], I = [];
  for (const [cx, y0, cz, w, h, d, c, o] of boxes) {
    col.set(c); const rot = o && (o.rx || o.ry || o.rz) ? eu.set(o.rx || 0, o.ry || 0, o.rz || 0) : null;
    for (const [n, cs] of F) {
      const b = P.length / 3;
      cs.forEach((k, i) => {
        v3.set((k[0] - 0.5) * w, (k[1] - 0.5) * h, (k[2] - 0.5) * d); n3.set(...n); if (rot) { v3.applyEuler(rot); n3.applyEuler(rot); }
        P.push(v3.x + cx, v3.y + y0 + h / 2, v3.z + cz); N.push(n3.x, n3.y, n3.z); const s = k[1] ? 1.03 : 0.9; C.push(col.r * s, col.g * s, col.b * s);
        const uw = n[0] ? d : w, uh = n[1] ? d : h; UV.push((i === 1 || i === 2 ? uw : 0) / 32 + (cx + n[0]) * 0.13, (i > 1 ? uh : 0) / 32 + y0 * 0.07);
      });
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  return g;
}

// Soft light of their own, so faces stay readable at night.
export const FILL = { value: 0.1 };
const fill = (s) => { s.uniforms.uFill = FILL; s.fragmentShader = 'uniform float uFill;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uFill;\n#include <opaque_fragment>'); };
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

export class Rig {
  constructor(px) {
    this.px = px; this.g = new THREE.Group(); this.in = new THREE.Group(); this.in.scale.setScalar(px); this.g.add(this.in);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: grainTex() }); this.mat.onBeforeCompile = fill;
    this.j = {}; this.base = {}; this.t = {}; this.phase = 0; this.blink = 0.5 + Math.random() * 3; this.mood = ''; this.flash = 0;
  }
  joint(name, parent, x, y, z, boxes = [], rx = 0, ry = 0, rz = 0) {
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
    (parent ? this.j[parent] : this.in).add(o); this.j[name] = o; this.base[name] = [rx, ry, rz, x, y, z]; this.t[name] = [0, 0, 0, 0, 0, 0];
    const lit = boxes.filter((b) => !(b[7] && b[7].glow)), glow = boxes.filter((b) => b[7] && b[7].glow);
    if (lit.length) { const m = new THREE.Mesh(boxGeo(lit), this.mat); m.castShadow = true; m.receiveShadow = true; o.add(m); }
    if (glow.length) o.add(new THREE.Mesh(boxGeo(glow), glowMat));
    return o;
  }
  // Add mirrored left/right joints. fn(side) gives the boxes; side is +1 for the character's left.
  pair(name, parent, x, y, z, fn, rx = 0, ry = 0, rz = 0) { this.joint(name + 'L', typeof parent === 'string' && this.j[parent + 'L'] ? parent + 'L' : parent, x, y, z, fn(1), rx, ry, rz); this.joint(name + 'R', this.j[parent + 'R'] ? parent + 'R' : parent, -x, y, z, fn(-1), rx, -ry, -rz); }
  has(n) { return !!this.j[n]; }
  begin() { for (const k in this.t) this.t[k].fill(0); }
  set(n, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) { const t = this.t[n]; if (t) { t[0] = rx; t[1] = ry; t[2] = rz; t[3] = x; t[4] = y; t[5] = z; } }
  add(n, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) { const t = this.t[n]; if (t) { t[0] += rx; t[1] += ry; t[2] += rz; t[3] += x; t[4] += y; t[5] += z; } }
  both(n, rx, ry = 0, rz = 0) { this.set(n + 'L', rx, ry, rz); this.set(n + 'R', rx, -ry, -rz); }
  apply(dt, k = 16) {
    for (const n in this.t) { const o = this.j[n], t = this.t[n], b = this.base[n]; const kk = /hair|lock|tail|ear|skirt/.test(n) ? k * 0.55 : k; o.rotation.x = damp(o.rotation.x, b[0] + t[0], kk, dt); o.rotation.y = damp(o.rotation.y, b[1] + t[1], kk, dt); o.rotation.z = damp(o.rotation.z, b[2] + t[2], kk, dt); o.position.x = damp(o.position.x, b[3] + t[3], k, dt); o.position.y = damp(o.position.y, b[4] + t[4], k, dt); o.position.z = damp(o.position.z, b[5] + t[5], k, dt); }
    // blinking and mood
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.5;
    const shut = this.blink < 0 || this.mood === 'sleep', happy = this.mood === 'happy' && this.has('happy');
    for (const n of ['eyeL', 'eyeR']) if (this.j[n]) { this.j[n].visible = !happy; this.j[n].scale.y = shut ? 0.12 : this.mood === 'wow' ? 1.18 : 1; }
    if (this.j.happy) this.j.happy.visible = happy;
    if (this.j.mouthO) { const open = this.mouth > 0.1; this.j.mouthO.visible = open; if (this.j.mouth) this.j.mouth.visible = !open; }
    if (this.flash > 0) this.flash -= dt * 4; this.mat.emissive.setRGB(Math.max(0, this.flash) * 0.9, Math.max(0, this.flash) * 0.25, Math.max(0, this.flash) * 0.3);
  }
  dispose() { this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.mat.dispose(); this.g.removeFromParent(); }
}
