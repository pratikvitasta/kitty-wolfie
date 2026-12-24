// Turns one 16x16 column of blocks into triangles.
import { DEF, OPAQUE, KIND, LEAFY, B } from './blocks.js';
import { W, H, NC, SEA } from './world.js';
import { hash2 } from './util.js';

const FACES = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], 1, 0.86],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], 1, 0.86],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 0, 1],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 2, 0.72],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], 1, 0.94],
  [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], 1, 0.94],
];
const UV = [[0, 0], [16, 0], [16, 16], [0, 16]];
const AO = [0.52, 0.7, 0.86, 1];
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const tintCache = new Map();
const tintOf = (h) => { let t = tintCache.get(h); if (!t) { t = [lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255)]; tintCache.set(h, t); } return t; };

class Buf {
  constructor(n) { this.cap = n; this.pos = new Float32Array(n * 3); this.nrm = new Int8Array(n * 4); this.uv = new Uint8Array(n * 4); this.col = new Uint8Array(n * 4); this.ix = new Uint32Array(n * 1.5); this.v = 0; this.i = 0; }
  reset() { this.v = 0; this.i = 0; }
  room(n) {
    if (this.v + n <= this.cap) return;
    const c = this.cap * 2, g = (A, a, k) => { const b = new A(c * k); b.set(a); return b; };
    this.pos = g(Float32Array, this.pos, 3); this.nrm = g(Int8Array, this.nrm, 4); this.uv = g(Uint8Array, this.uv, 4); this.col = g(Uint8Array, this.col, 4); this.ix = g(Uint32Array, this.ix, 1.5); this.cap = c;
  }
  vert(x, y, z, nx, ny, nz, u, v, layer, sway, r, g, b, l) {
    const i = this.v++, p = i * 3, q = i * 4;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    this.nrm[q] = nx * 127; this.nrm[q + 1] = ny * 127; this.nrm[q + 2] = nz * 127;
    this.uv[q] = u; this.uv[q + 1] = v; this.uv[q + 2] = layer; this.uv[q + 3] = sway;
    this.col[q] = r * 255; this.col[q + 1] = g * 255; this.col[q + 2] = b * 255; this.col[q + 3] = l > 1 ? 255 : l * 255;
  }
  quad(flip) { const a = this.v - 4, i = this.i; const o = flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; for (let k = 0; k < 6; k++) this.ix[i + k] = a + o[k]; this.i += 6; }
  out() { return this.i ? { pos: this.pos.slice(0, this.v * 3), nrm: this.nrm.slice(0, this.v * 4), uv: this.uv.slice(0, this.v * 4), col: this.col.slice(0, this.v * 4), ix: this.v < 65536 ? new Uint16Array(this.ix.subarray(0, this.i)) : this.ix.slice(0, this.i) } : null; }
}
const solid = new Buf(8192), soft = new Buf(2048), wat = new Buf(1024);

export function meshChunk(w, cx, cz) {
  solid.reset(); soft.reset(); wat.reset();
  const X0 = cx * 16, Z0 = cz * 16, d = w.d, top = w.top;
  const lights = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = w.lights.get(cx + a + (cz + b) * NC); if (l) for (const q of l) if (q[0] > X0 - 9 && q[0] < X0 + 25 && q[2] > Z0 - 9 && q[2] < Z0 + 25) lights.push(q); }
  const glowAt = (x, y, z) => { let s = 0; for (let i = 0; i < lights.length; i++) { const l = lights[i], a = l[0] + 0.5 - x, b = l[1] + 0.5 - y, c = l[2] + 0.5 - z, q = l[3], m = a * a + b * b + c * c; if (m < q * q) s += (1 - Math.sqrt(m) / q) * 0.8; } return s; };
  const openAt = (x, y, z) => (x < 0 || z < 0 || x >= W || z >= W || y > top[x + z * W] ? 1 : 0);
  const skyAt = (x, y, z) => (openAt(x, y, z) ? 1 : 0.4 + 0.12 * (openAt(x + 1, y, z) + openAt(x - 1, y, z) + openAt(x, y, z + 1) + openAt(x, y, z - 1)) + 0.03 * (openAt(x + 3, y, z) + openAt(x - 3, y, z) + openAt(x, y, z + 3) + openAt(x, y, z - 3)));
  const op = (x, y, z) => { if (y < 0) return 1; if (y >= H || x < 0 || z < 0 || x >= W || z >= W) return 0; return OPAQUE[d[y + H * (x + W * z)]]; };
  let minY = 99, maxY = 0;

  for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
    const x = X0 + lx, z = Z0 + lz, o = H * (x + W * z);
    for (let y = 1; y < H; y++) {
      const id = d[o + y]; if (!id) continue;
      const k = KIND[id], def = DEF[id];
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (k === 1 || k === 5) {
        const buf = k === 5 ? soft : solid;
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], n = F[0], ax = x + n[0], ay = y + n[1], az = z + n[2];
          if (op(ax, ay, az)) continue;
          if (k === 5 && w.get(ax, ay, az) === id) continue;
          if (ay < 1) continue;
          const sky = skyAt(ax, ay, az), layer = def.tex[F[2]], glow = def.glow;
          buf.room(4); const ao = [0, 0, 0, 0];
          for (let v = 0; v < 4; v++) {
            const c = F[1][v]; let s1, s2, cr;
            if (n[0]) { const p = c[1] * 2 - 1, q = c[2] * 2 - 1; s1 = op(ax, ay + p, az); s2 = op(ax, ay, az + q); cr = op(ax, ay + p, az + q); }
            else if (n[1]) { const p = c[0] * 2 - 1, q = c[2] * 2 - 1; s1 = op(ax + p, ay, az); s2 = op(ax, ay, az + q); cr = op(ax + p, ay, az + q); }
            else { const p = c[0] * 2 - 1, q = c[1] * 2 - 1; s1 = op(ax + p, ay, az); s2 = op(ax, ay + q, az); cr = op(ax + p, ay + q, az); }
            ao[v] = s1 && s2 ? 0 : 3 - s1 - s2 - cr;
            const sh = (glow > 0.6 ? 1 : AO[ao[v]] * F[3]) * sky, l = lights.length ? glowAt(x + c[0], y + c[1], z + c[2]) : 0;
            buf.vert(lx + c[0], y + c[1], lz + c[2], n[0], n[1], n[2], UV[v][0], UV[v][1], layer, LEAFY[id] ? 1 : 0, sh, sh, sh, Math.max(glow, l * 0.75));
          }
          buf.quad(ao[0] + ao[2] < ao[1] + ao[3]);
        }
      } else if (k === 2) {
        const sky = skyAt(x, y, z) * 0.98, l = lights.length ? glowAt(x + 0.5, y + 0.5, z + 0.5) * 0.7 : 0, layer = def.tex[0];
        const jx = (hash2(x, z, 1) - 0.5) * 0.3, jz = (hash2(x, z, 2) - 0.5) * 0.3, sw = def.sway * 2;
        for (const [a, b, c, e] of [[0.12, 0.12, 0.88, 0.88], [0.88, 0.12, 0.12, 0.88]]) {
          soft.room(4);
          soft.vert(lx + a + jx, y, lz + b + jz, 0, 1, 0, 0, 0, layer, 0, sky * 0.8, sky * 0.8, sky * 0.8, l); soft.vert(lx + c + jx, y, lz + e + jz, 0, 1, 0, 16, 0, layer, 0, sky * 0.8, sky * 0.8, sky * 0.8, l);
          soft.vert(lx + c + jx, y + 1, lz + e + jz, 0, 1, 0, 16, 16, layer, sw, sky, sky, sky, l); soft.vert(lx + a + jx, y + 1, lz + b + jz, 0, 1, 0, 0, 16, layer, sw, sky, sky, sky, l); soft.quad(false);
        }
        if (id === B.p_kelp) water(x, y, z, lx, lz, o);
      } else if (k === 3) {
        const sky = skyAt(x, y, z), l = lights.length ? glowAt(x + 0.5, y + 0.6, z + 0.5) * 0.6 : 0;
        for (const { p, tint, tile, glow } of def.boxes) {
          const t = tintOf(tint);
          for (let f = 0; f < 6; f++) {
            const F = FACES[f], n = F[0]; solid.room(4);
            for (let v = 0; v < 4; v++) { const c = F[1][v]; const qx = c[0] ? p[3] : p[0], qy = c[1] ? p[4] : p[1], qz = c[2] ? p[5] : p[2]; const s = sky * F[3] * (0.86 + 0.14 * Math.min(1, qy / 12)); const u = n[0] ? qz : qx, vv = n[1] ? qz : qy; solid.vert(lx + qx / 16, y + qy / 16, lz + qz / 16, n[0], n[1], n[2], Math.max(0, u), Math.max(0, vv), tile, 0, t[0] * s, t[1] * s, t[2] * s, Math.max(glow, l)); }
            solid.quad(false);
          }
        }
      } else if (k === 4) water(x, y, z, lx, lz, o);
    }
  }
  function water(x, y, z, lx, lz, o) {
    const up = d[o + y + 1], wet = (i) => i === B.water || i === B.p_kelp;
    if (!wet(up)) {
      let dep = 0; while (dep < 12 && y - dep > 0 && wet(d[o + y - dep])) dep++;
      wat.room(4); const h = y + 0.86;
      for (let v = 0; v < 4; v++) { const c = FACES[2][1][v]; let shore = 0; for (const [a, b] of [[c[0] - 1, c[2] - 1], [c[0], c[2] - 1], [c[0] - 1, c[2]], [c[0], c[2]]]) if (op(x + a, y, z + b)) shore = 1; wat.vert(lx + c[0], h, lz + c[2], 0, 1, 0, dep * 16, shore * 255, 0, 0, 1, 1, 1, 1); }
      wat.quad(false);
    }
    for (const f of [0, 1, 4, 5]) { const n = FACES[f][0], b = w.get(x + n[0], y, z + n[2]); if (wet(b) || OPAQUE[b] || KIND[b] === 3) continue; wat.room(4); for (let v = 0; v < 4; v++) { const c = FACES[f][1][v]; wat.vert(lx + c[0], y + (c[1] ? 0.86 : 0), lz + c[2], n[0], 0, n[2], 40, 60, 0, 0, 1, 1, 1, 1); } wat.quad(false); }
  }
  return { solid: solid.out(), soft: soft.out(), water: wat.out(), minY: minY > maxY ? 0 : minY, maxY: maxY + 1 };
}
