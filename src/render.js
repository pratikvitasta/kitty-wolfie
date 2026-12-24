// Terrain streaming, sky, water, lighting and particles.
import * as THREE from '../vendor/three.module.min.js';
import { tileTexture, DEF, B } from './blocks.js';
import { W, NC, SEA } from './world.js';
import { meshChunk } from './mesher.js';
import { clamp, lerp, smooth, rand, TAU } from './util.js';

export const U = { uTime: { value: 0 }, uGlow: { value: 0 }, uTiles: { value: null }, uLava: { value: 0 } };

function chunkMaterial(side) {
  const m = new THREE.MeshLambertMaterial({ side });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aUv; attribute vec4 aCol; varying vec3 vT; varying vec4 vC; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vT = vec3(aUv.xy / 16.0, aUv.z); vC = aCol;
      if (aUv.w > 0.5) { vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; float a = aUv.w > 1.5 ? 0.11 : 0.025; transformed.x += sin(uTime * 1.7 + wp.x * 0.6 + wp.z * 0.4 + wp.y * 0.5) * a; transformed.z += cos(uTime * 1.3 + wp.z * 0.7 + wp.y * 0.3) * a; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uTiles; uniform float uTime, uGlow, uLava; varying vec3 vT; varying vec4 vC;`)
      .replace('#include <map_fragment>', `
      vec2 tuv = vT.xy; float ly = floor(vT.z + 0.5);
      if (abs(ly - uLava) < 0.5) tuv += floor(vec2(sin(uTime * 0.4) * 5.0, uTime * 1.5)) / 16.0;
      vec4 tx = texture(uTiles, vec3(tuv, ly)); if (tx.a < 0.5) discard;
      diffuseColor.rgb *= tx.rgb * vC.rgb;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += tx.rgb * mix(vec3(1.0, 0.72, 0.42), vec3(1.0), step(0.98, vC.a)) * vC.a * uGlow;`);
  };
  return m;
}

const waterMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: U.uTime, uSun: { value: new THREE.Color(1, 1, 1) }, uLight: { value: 1 }, uSky: { value: new THREE.Color(0.7, 0.9, 1) }, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 100 } },
  vertexShader: `attribute vec4 aUv; varying vec3 vW; varying float vD, vS, vF; uniform float uTime;
    void main(){ vec4 w = modelMatrix * vec4(position,1.0); w.y += sin(uTime*1.2 + w.x*0.35)*0.045 + cos(uTime*0.9 + w.z*0.4)*0.045 - 0.03; vW = w.xyz; vD = aUv.x/192.0; vS = aUv.y/255.0; vec4 v = viewMatrix*w; vF = -v.z; gl_Position = projectionMatrix*v; }`,
  fragmentShader: `varying vec3 vW; varying float vD, vS, vF; uniform float uTime, uLight, fogNear, fogFar; uniform vec3 uSun, uSky, fogColor;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    void main(){ vec2 p = floor(vW.xz*4.0)/4.0;
      float a = sin(p.x*1.1 + uTime*1.1 + sin(p.y*0.7)*2.0), b = sin(p.y*1.3 - uTime*0.9 + cos(p.x*0.6)*2.0);
      vec3 c = mix(vec3(0.20,0.72,0.80), vec3(0.05,0.30,0.62), smoothstep(0.0,0.75,vD));
      c = mix(c, uSky, 0.18 + 0.08*a*b);
      float sp = step(0.965, h(p + floor(uTime*1.5)*0.13)) * step(0.55, a*b);
      c += uSun*sp*0.55;
      float foam = smoothstep(0.55, 0.95, vS + 0.18*sin(uTime*1.6 + p.x*2.0 + p.y*2.0));
      c = mix(c, vec3(1.0), foam*0.7); c *= uLight;
      float f = smoothstep(fogNear, fogFar, vF); c = mix(c, fogColor, f);
      gl_FragColor = vec4(c, mix(0.74 + vD*0.16 + foam*0.2, 1.0, f));
      #include <colorspace_fragment>
    }`,
});

export class Terrain {
  constructor(scene, world, q) {
    this.scene = scene; this.w = world; this.q = q; this.chunks = new Map(); this.queue = new Set();
    U.uTiles.value = tileTexture(); U.uLava.value = DEF[B.lava].tex[0];
    this.mSolid = chunkMaterial(THREE.FrontSide); this.mSoft = chunkMaterial(THREE.DoubleSide); this.mWater = waterMat();
    world.onDirty = (cx, cz) => { const k = cx + cz * NC; if (this.chunks.has(k)) this.queue.add(k); };
    // open sea around the island
    const far = new THREE.BufferGeometry(), P = [], A = [], ix = [], y = SEA - 0.14; const quad = (x0, z0, x1, z1) => { const n = P.length / 3; P.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0); for (let i = 0; i < 4; i++) A.push(190, 0, 0, 0); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const R = 420; quad(-R, -R, W + R, 0); quad(-R, W, W + R, W + R); quad(-R, 0, 0, W); quad(W, 0, W + R, W);
    far.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); far.setAttribute('aUv', new THREE.Float32BufferAttribute(A, 4)); far.setIndex(ix);
    const m = new THREE.Mesh(far, this.mWater); m.frustumCulled = false; scene.add(m);
  }
  geo(o, minY, maxY) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(o.nrm, 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(o.uv, 4)); g.setAttribute('aCol', new THREE.BufferAttribute(o.col, 4, true)); g.setIndex(new THREE.BufferAttribute(o.ix, 1));
    const h = (maxY - minY) / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, minY + h, 8), Math.sqrt(128 + h * h) + 0.5); return g;
  }
  build(k) {
    const cx = k % NC, cz = (k / NC) | 0, r = meshChunk(this.w, cx, cz); this.drop(k);
    const g = new THREE.Group(); g.position.set(cx * 16, 0, cz * 16);
    for (const [n, mat] of [['solid', this.mSolid], ['soft', this.mSoft], ['water', this.mWater]]) if (r[n]) { const m = new THREE.Mesh(this.geo(r[n], r.minY, r.maxY), mat); m.castShadow = n === 'solid'; m.receiveShadow = n !== 'water'; m.matrixAutoUpdate = true; if (n === 'water') m.renderOrder = 2; g.add(m); }
    g.updateMatrixWorld(true); g.children.forEach((c) => { c.matrixAutoUpdate = false; }); g.matrixAutoUpdate = false; this.scene.add(g); this.chunks.set(k, g);
  }
  drop(k) { const g = this.chunks.get(k); if (g) { g.children.forEach((m) => m.geometry.dispose()); this.scene.remove(g); this.chunks.delete(k); } }
  // Build edited chunks first, then missing ones from near to far.
  update(px, pz, budget = 5) {
    const t0 = performance.now(), R = this.q.view, cx = px >> 4, cz = pz >> 4, rc = Math.ceil(R / 16);
    for (const k of this.queue) { this.queue.delete(k); if (this.chunks.has(k)) this.build(k); if (performance.now() - t0 > budget * 1.6) return; }
    const want = [];
    for (let a = -rc; a <= rc; a++) for (let b = -rc; b <= rc; b++) { const x = cx + a, z = cz + b, d = a * a + b * b; if (x < 0 || z < 0 || x >= NC || z >= NC || d > rc * rc + 1) continue; const k = x + z * NC; if (!this.chunks.has(k)) want.push([d, k]); }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, k] of want) { this.build(k); if (performance.now() - t0 > budget) break; }
    if (this.chunks.size > 40) for (const [k] of this.chunks) { const a = (k % NC) - cx, b = ((k / NC) | 0) - cz; if (a * a + b * b > (rc + 2) * (rc + 2)) this.drop(k); }
    return want.length;
  }
}

// ---------------------------------------------------------------- sky and light
const C = (h) => new THREE.Color(h);
const KEY = [ // time, top, horizon, sun colour, sun power, sky light, ground light, power
  [0.0, C(0x1a2159), C(0x47569e), C(0xa6b8ff), 1.15, C(0x7d8ee6), C(0x3c3f74), 1.7],
  [0.21, C(0x27307a), C(0x7d6fb8), C(0xa6b8ff), 0.9, C(0x8f8fe0), C(0x4a4678), 1.65],
  [0.27, C(0x6f93e8), C(0xffc9b4), C(0xffc596), 2.0, C(0xffdcd8), C(0x8a7488), 1.9],
  [0.36, C(0x4aa5fa), C(0xc6ecff), C(0xfff0d2), 3.1, C(0xe2f2ff), C(0xc4ab8e), 2.1],
  [0.64, C(0x4aa5fa), C(0xc6ecff), C(0xfff0d2), 3.1, C(0xe2f2ff), C(0xc4ab8e), 2.1],
  [0.73, C(0x6a62cc), C(0xffab8c), C(0xffa066), 2.3, C(0xf9c4d2), C(0x7f6488), 1.9],
  [0.79, C(0x2d2f7e), C(0x9a6cb4), C(0xa6b8ff), 0.9, C(0x9a90dc), C(0x4c4478), 1.65],
  [1.0, C(0x1a2159), C(0x47569e), C(0xa6b8ff), 1.15, C(0x7d8ee6), C(0x3c3f74), 1.7],
];
const TINT = { volcano: [C(0xff7a4a), 0.35], candy: [C(0xffc4e2), 0.35], sakura: [C(0xffd0e4), 0.28], peaks: [C(0xe6f2ff), 0.4], forest: [C(0xffcf9a), 0.22], dino: [C(0xbff0a8), 0.18] };

export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.q = q; this.t = 0.34; this.dir = new THREE.Vector3(0, 1, 0); this.night = 0; this.tint = C(0xffffff); this.tintAmt = 0; this.under = false;
    scene.fog = new THREE.Fog(0xffffff, 40, 120);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2); this.sun = new THREE.DirectionalLight(0xffffff, 3); scene.add(this.hemi, this.sun, this.sun.target);
    if (q.shadow) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(q.shadow, q.shadow); const e = 38; Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 170 }); s.bias = -0.0004; s.normalBias = 0.05; }
    this.u = { top: { value: C(0) }, hor: { value: C(0) }, sd: { value: this.dir }, night: { value: 0 }, sunC: { value: C(0xffffff) }, uTime: U.uTime };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, sd, sunC; uniform float night, uTime;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        vec2 plane(vec3 n, vec3 s){ vec3 r = normalize(cross(vec3(0.0,0.0,1.0), s)), u = cross(s, r); float k = dot(n, s); return k > 0.0 ? vec2(dot(n,r), dot(n,u))/k : vec2(9.0); }
        void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = mix(hor, top, smoothstep(0.0, 0.55, y)); c = mix(c, hor*0.96, smoothstep(0.02,-0.2,y));
          float g = max(dot(n, sd), 0.0); c += sunC * (pow(g, 24.0)*0.25 + pow(g, 6.0)*0.10) * (1.0 - night*0.6);
          vec2 p = plane(n, sd); float m = max(abs(p.x), abs(p.y)); if (m < 0.085) c = mix(vec3(1.0,0.96,0.75), vec3(1.0,0.86,0.45), step(0.06, m));
          p = plane(n, -sd); m = max(abs(p.x), abs(p.y)); if (m < 0.065) { vec2 q = floor((p+0.065)/0.0163); c = mix(vec3(0.93,0.95,1.0), vec3(0.78,0.82,0.98), step(0.72, h(vec3(q, 3.0)))); }
          vec3 q = floor(n*95.0); float s = h(q); if (s > 0.9965 && y > 0.0) c += vec3(0.9,0.92,1.0)*night*(0.55+0.45*sin(uTime*2.0 + s*9000.0))*smoothstep(0.0,0.2,y);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    const n = q.low ? 90 : 170, cm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.28, transparent: true, opacity: 0.86, fog: false });
    this.clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, n); this.clouds.frustumCulled = false; this.cl = []; const M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { if (i % 4 === 0) this.cx = [rand(-360, 360), rand(-360, 360)]; const c = { x: this.cx[0] + rand(-14, 14), z: this.cx[1] + rand(-9, 9), sx: rand(12, 30), sz: rand(9, 18), y: rand(-1, 1) }; this.cl.push(c); this.clouds.setMatrixAt(i, M); } scene.add(this.clouds);
    this.M = M; this.cloudMat = cm;
  }
  update(dt, cam, focus, biome, terrain) {
    const t = this.t; let i = 0; while (i < KEY.length - 2 && KEY[i + 1][0] <= t) i++;
    const a = KEY[i], b = KEY[i + 1], f = smooth(a[0], b[0], t);
    const up = Math.sin((t - 0.25) * TAU); this.night = smooth(0.12, -0.12, up);
    const tn = TINT[biome]; this.tintAmt = lerp(this.tintAmt, tn ? tn[1] : 0, 1 - Math.exp(-dt)); if (tn) this.tint.lerp(tn[0], 1 - Math.exp(-dt * 1.5));
    this.u.top.value.copy(a[1]).lerp(b[1], f); this.u.hor.value.copy(a[2]).lerp(b[2], f); const dim = this.tintAmt * (1 - this.night * 0.7); this.u.hor.value.lerp(this.tint, dim); this.u.night.value = this.night; this.u.sunC.value.copy(a[3]).lerp(b[3], f);
    this.dir.set(Math.cos((t - 0.25) * TAU), up, 0.36).normalize();
    const day = up > 0; const ld = this.ld || (this.ld = new THREE.Vector3()); ld.copy(this.dir); if (!day) ld.negate(); if (ld.y < 0.22) { ld.y = 0.22; ld.normalize(); }
    this.sun.color.copy(this.u.sunC.value); this.sun.intensity = lerp(a[4], b[4], f) * (day ? smooth(0, 0.12, up) * 0.7 + 0.3 : 1);
    this.hemi.color.copy(a[5]).lerp(b[5], f); this.hemi.groundColor.copy(a[6]).lerp(b[6], f); this.hemi.intensity = lerp(a[7], b[7], f);
    // keep the shadow map still while the camera moves by snapping it to whole blocks
    const fx = Math.round(focus.x / 2) * 2, fy = Math.round(focus.y / 2) * 2, fz = Math.round(focus.z / 2) * 2; this.sun.target.position.set(fx, fy, fz); this.sun.position.set(fx + ld.x * 80, fy + ld.y * 80, fz + ld.z * 80);
    const fog = this.scene.fog, V = this.q.view; if (this.under) { fog.color.setRGB(0.05, 0.36, 0.5).multiplyScalar(1 - this.night * 0.5); fog.near = 0; fog.far = 38; } else { fog.color.copy(this.u.hor.value); fog.near = V * 0.5; fog.far = V * 0.96; }
    const wu = terrain.mWater.uniforms; wu.fogColor.value.copy(fog.color); wu.fogNear.value = fog.near; wu.fogFar.value = fog.far; wu.uSun.value.copy(this.u.sunC.value); wu.uLight.value = lerp(1, 0.5, this.night); wu.uSky.value.copy(this.u.hor.value);
    U.uGlow.value = lerp(0.62, 1.25, this.night);
    this.dome.position.copy(cam.position); this.dome.visible = !this.under; this.scene.background = this.under ? fog.color : null;
    const M = this.M, tm = U.uTime.value * 1.4; this.cl.forEach((c, k) => { const x = ((c.x + tm - cam.position.x + 360) % 720 + 720) % 720 - 360 + cam.position.x, z = ((c.z - cam.position.z + 360) % 720 + 720) % 720 - 360 + cam.position.z; M.makeScale(c.sx, 4, c.sz); M.setPosition(x, 104 + c.y, z); this.clouds.setMatrixAt(k, M); }); this.clouds.instanceMatrix.needsUpdate = true;
    this.cloudMat.color.copy(this.u.hor.value).lerp(C1, 0.55); this.cloudMat.emissiveIntensity = lerp(0.3, 0.06, this.night);
  }
}
const C1 = C(0xffffff);

// ---------------------------------------------------------------- particles
const ICONS = {
  sq: ['11111111', '11111111', '11111111', '11111111', '11111111', '11111111', '11111111', '11111111'],
  heart: ['.11..11.', '11111111', '11111111', '11111111', '.111111.', '..1111..', '...11...', '........'],
  star: ['...11...', '...11...', '11111111', '.111111.', '..1111..', '.111111.', '.11..11.', '1......1'],
  note: ['..111111', '..111111', '..1....1', '..1....1', '..1....1', '111..111', '111..111', '........'],
  z: ['.111111.', '.111111.', '.....11.', '....11..', '...11...', '..11....', '.111111.', '.111111.'],
  ring: ['..1111..', '.1....1.', '1......1', '1......1', '1......1', '1......1', '.1....1.', '..1111..'],
  leaf: ['.....11.', '...1111.', '..11111.', '.111111.', '.11111..', '.1111...', '11......', '1.......'],
  flake: ['...11...', '.1.11.1.', '..1111..', '11111111', '11111111', '..1111..', '.1.11.1.', '...11...'],
  puff: ['..1111..', '.111111.', '11111111', '11111111', '11111111', '11111111', '.111111.', '..1111..'],
  spark: ['...11...', '...11...', '..1111..', '11111111', '11111111', '..1111..', '...11...', '...11...'],
  drop: ['...11...', '...11...', '..1111..', '..1111..', '.111111.', '.111111.', '.111111.', '..1111..'],
  bang: ['...11...', '...11...', '...11...', '...11...', '...11...', '........', '...11...', '...11...'],
};
const NAMES = Object.keys(ICONS);
export class Particles {
  constructor(scene, max) {
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ life: 0 }));
    const c = document.createElement('canvas'); c.width = 8 * NAMES.length; c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff';
    NAMES.forEach((k, i) => ICONS[k].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '1') g.fillRect(i * 8 + x, y, 1, 1); })));
    const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.dat = new Float32Array(max * 2);
    const G = (this.geo = new THREE.BufferGeometry()); G.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); G.setAttribute('aC', new THREE.BufferAttribute(this.col, 4)); G.setAttribute('aD', new THREE.BufferAttribute(this.dat, 2));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, n: { value: NAMES.length }, px: { value: 600 } },
      vertexShader: 'attribute vec4 aC; attribute vec2 aD; varying vec4 c; varying float i; uniform float px; void main(){ c = aC; i = aD.y; vec4 v = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(aD.x * px / max(0.1, -v.z), 220.0) * smoothstep(0.5, 2.8, -v.z); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D t; uniform float n; varying vec4 c; varying float i; void main(){ vec2 p = gl_PointCoord; vec4 q = texture2D(t, vec2((i + clamp(p.x, 0.001, 0.999)) / n, p.y)); if (q.a < 0.5) discard; gl_FragColor = c; \n#include <colorspace_fragment>\n}' });
    this.mesh = new THREE.Points(G, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.cur = 0; this.tc = new THREE.Color();
  }
  add(o) {
    const p = this.p[this.cur]; this.cur = (this.cur + 1) % this.max;
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.drag = o.drag || 0; p.life = p.max = o.life || 1; p.s = o.s || 0.15; p.s1 = o.s1 ?? p.s * 0.2; p.a = o.a ?? 1; p.icon = NAMES.indexOf(o.icon || 'sq'); this.tc.set(o.c ?? 0xffffff); const j = 1 - (o.j || 0) * Math.random(); p.r = this.tc.r * j; p.gg = this.tc.g * j; p.b = this.tc.b * j; p.w = o.w || 0;
  }
  // Shoot n particles out of a point.
  burst(pos, n, o = {}) { const sp = o.sp ?? 3, up = o.up ?? 2, r = o.r ?? 0.2, cols = o.cols; for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-0.4, 1), k = Math.sqrt(1 - Math.min(1, e * e)); this.add({ g: -7, life: rand(0.5, 1), ...o, c: cols ? cols[(Math.random() * cols.length) | 0] : o.c, x: pos.x + rand(-r, r), y: pos.y + rand(-r, r), z: pos.z + rand(-r, r), vx: Math.cos(a) * k * sp * rand(0.4, 1), vy: e * sp * 0.6 + up * rand(0.5, 1), vz: Math.sin(a) * k * sp * rand(0.4, 1) }); } }
  update(dt) {
    let n = 0; const t = U.uTime.value;
    for (const p of this.p) {
      if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue;
      p.vy += p.g * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt + (p.w ? Math.sin(t * 3 + p.max * 40) * p.w * dt : 0); p.y += p.vy * dt; p.z += p.vz * dt;
      const f = p.life / p.max, i = n * 3, j = n * 4; this.pos[i] = p.x; this.pos[i + 1] = p.y; this.pos[i + 2] = p.z; this.col[j] = p.r; this.col[j + 1] = p.gg; this.col[j + 2] = p.b; this.col[j + 3] = p.a * Math.min(1, f * 3); this.dat[n * 2] = lerp(p.s1, p.s, Math.min(1, f * 1.6)); this.dat[n * 2 + 1] = p.icon; n++;
    }
    this.geo.setDrawRange(0, n); for (const k of ['position', 'aC', 'aD']) this.geo.attributes[k].needsUpdate = true;
  }
}
export { clamp };
