// Voxel storage, terrain generation and queries. No rendering here, so it can run in Node tests.
import { B, DEF, SOLID, OPAQUE, KIND, LIGHT, LEAFY } from './blocks.js';
import { clamp, lerp, smooth, fbm, noise2, hash2, dist2, rng } from './util.js';
import { buildStructures } from './structures.js';

export const W = 384, H = 80, SEA = 20, CH = 16, NC = W / CH;
export const PLACES = {
  village: { x: 192, z: 196, r: 46, name: 'Cuddle Village', icon: '🏡' },
  forest: { x: 86, z: 192, r: 48, name: 'Whisper Forest', icon: '🍂' },
  sakura: { x: 100, z: 98, r: 48, name: 'Sakura Hills', icon: '🌸' },
  peaks: { x: 196, z: 70, r: 52, name: 'Frosty Peaks', icon: '❄️' },
  volcano: { x: 294, z: 102, r: 52, name: 'Mount Ember', icon: '🌋' },
  dino: { x: 308, z: 204, r: 48, name: 'Dino Valley', icon: '🦕' },
  cove: { x: 206, z: 322, r: 44, name: 'Pirate Cove', icon: '🏴‍☠️' },
  candy: { x: 102, z: 288, r: 46, name: 'Candy Meadow', icon: '🍭' },
  sky: { x: 318, z: 314, r: 30, name: 'Cloud Castle', icon: '☁️' },
};
const KEYS = ['village', 'forest', 'sakura', 'peaks', 'volcano', 'dino', 'cove', 'candy'];

export class World {
  constructor() {
    this.d = new Uint8Array(W * W * H);
    this.top = new Uint8Array(W * W);       // highest opaque block, for sky light
    this.biome = new Uint8Array(W * W);     // index into KEYS (+1), 0 = plains
    this.edits = new Map();                 // index -> [id, time]
    this.lights = new Map();                // chunk key -> [x,y,z,strength][]
    this.onDirty = null;                    // (cx, cz) => void
    this.spots = {};                        // named positions filled in by structures
  }
  idx(x, y, z) { return y + H * (x + W * z); }
  inside(x, y, z) { return x >= 0 && z >= 0 && y >= 0 && x < W && z < W && y < H; }
  get(x, y, z) {
    if (y >= H || x < 0 || z < 0 || x >= W || z >= W) return y < SEA && y >= 0 ? B.water : 0;
    if (y < 0) return B.stone;
    return this.d[y + H * (x + W * z)];
  }
  getf(x, y, z) { return this.get(Math.floor(x), Math.floor(y), Math.floor(z)); }
  raw(x, y, z, id) { if (this.inside(x, y, z)) this.d[y + H * (x + W * z)] = id; }
  biomeAt(x, z) { x |= 0; z |= 0; if (x < 0 || z < 0 || x >= W || z >= W) return 'sea'; const b = this.biome[x + W * z]; return b ? KEYS[b - 1] : 'plains'; }
  // First standing surface at or below y.
  ground(x, z, from = H - 1) { x |= 0; z |= 0; if (x < 0 || z < 0 || x >= W || z >= W) return 0; for (let y = from; y > 0; y--) { const b = this.d[y + H * (x + W * z)]; if (SOLID[b] && !LEAFY[b]) return y + SOLID[b] / 16; } return 0; }
  surface(x, z) { x |= 0; z |= 0; for (let y = 60; y > 0; y--) { const b = this.d[y + H * (x + W * z)]; if (b && KIND[b] !== 2 && !LEAFY[b]) return y; } return 0; }

  setTop(x, z) { const o = H * (x + W * z); let y = H - 1; while (y > 0 && !OPAQUE[this.d[o + y]]) y--; this.top[x + W * z] = y; }

  // Change a block while playing. Returns false if nothing changed.
  set(x, y, z, id, { record = true, time = Date.now() } = {}) {
    if (!this.inside(x, y, z) || y < 1) return false;
    const i = this.idx(x, y, z), old = this.d[i];
    if (record) { const e = this.edits.get(i); if (e && e[1] > time) return false; this.edits.set(i, [id, time]); }
    if (old === id) return false;
    this.d[i] = id; this.setTop(x, z);
    const cx = x >> 4, cz = z >> 4;
    if (LIGHT[old] || LIGHT[id]) { this.scanLights(cx, cz); this.dirtyAround(cx, cz, 1); } else {
      const lx = x & 15, lz = z & 15;
      this.dirty(cx, cz);
      const nx = lx === 0 ? -1 : lx === 15 ? 1 : 0, nz = lz === 0 ? -1 : lz === 15 ? 1 : 0;
      if (nx) this.dirty(cx + nx, cz); if (nz) this.dirty(cx, cz + nz); if (nx && nz) this.dirty(cx + nx, cz + nz);
    }
    return true;
  }
  dirty(cx, cz) { if (cx >= 0 && cz >= 0 && cx < NC && cz < NC && this.onDirty) this.onDirty(cx, cz); }
  dirtyAround(cx, cz, r) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) this.dirty(cx + a, cz + b); }
  scanLights(cx, cz) {
    const l = [];
    for (let z = cz * 16; z < cz * 16 + 16; z++) for (let x = cx * 16; x < cx * 16 + 16; x++) { const o = H * (x + W * z); for (let y = 1; y < H; y++) { const b = this.d[o + y]; if (b && LIGHT[b]) l.push([x, y, z, LIGHT[b]]); } }
    // Big glowing areas (lava lakes) do not need every block as a light.
    this.lights.set(cx + cz * NC, l.length > 60 ? l.filter((_, i) => i % Math.ceil(l.length / 60) === 0) : l);
  }

  *generate() {
    const cx0 = W / 2, d = this.d;
    for (let z = 0; z < W; z++) {
      for (let x = 0; x < W; x++) {
        const wx = x + (fbm(x / 26, z / 26, 5, 3) - 0.5) * 26, wz = z + (fbm(x / 26, z / 26, 9, 3) - 0.5) * 26;
        // biome weights
        let sum = 0.05, best = 0, bw = 0.05, h = 0.05 * (23.4 + fbm(x / 30, z / 30, 1, 3) * 3);
        const n1 = fbm(x / 22, z / 22, 2, 4), n2 = fbm(x / 9, z / 9, 3, 3);
        for (let k = 0; k < 8; k++) {
          const p = PLACES[KEYS[k]];
          const dd = dist2(wx, wz, p.x, p.z);
          let w = 1 - dd / (p.r * 1.35); if (w <= 0) continue; w = w * w * (k === 0 ? 3 : 1.6);
          let hh = 24;
          if (k === 1) hh = 23.5 + n1 * 7;
          else if (k === 2) { hh = 24 + Math.floor(n1 * 6) * 2.2; const pd = dist2(x, z, 108, 106); if (pd < 13) hh = lerp(16.5, hh, smooth(6, 13, pd)); }
          else if (k === 3) { const c = 1 - clamp(dist2(x, z, p.x, p.z) / 50, 0, 1), rid = 1 - Math.abs(fbm(x / 24, z / 24, 7, 4) * 2 - 1); hh = 26 + c * 26 * rid + c * 12 * n2; }
          else if (k === 4) { const r = dist2(x, z, p.x, p.z); hh = r < 10 ? 45 : 25 + 26 * (1 - clamp(r / 46, 0, 1)) + (n2 - 0.5) * 4; }
          else if (k === 5) { hh = 24 + n1 * 3; if (fbm(x / 17, z / 17, 31, 2) > 0.66) hh += 6; }
          else if (k === 6) hh = 21.6 + n1 * 1.6;
          else if (k === 7) { const gx = (x % 22) - 11, gz = (z % 22) - 11, g = 1 - (gx * gx + gz * gz) / 100; hh = 24 + (hash2((x / 22) | 0, (z / 22) | 0, 77) > 0.45 && g > 0 ? g * 6 : 0); }
          h += w * hh; sum += w;
          if (w > bw) { bw = w; best = k + 1; }
        }
        h /= sum;
        // coast
        const R = dist2(x, z, cx0, cx0) + (fbm(x / 34, z / 34, 21, 3) - 0.5) * 34;
        let land = 1 - smooth(150, 172, R);
        const bay = dist2(x, z, 208, 350); if (bay < 34) land = Math.min(land, smooth(18, 34, bay));
        const floor = 7 + fbm(x / 18, z / 18, 40, 3) * 7;
        h = lerp(floor, h, land);
        const hi = Math.max(3, Math.floor(h));
        const bio = best; this.biome[x + W * z] = land < 0.12 ? 7 : bio;
        const o = H * (x + W * z), beach = hi <= SEA + 1;
        let topB = B.grass, sub = B.dirt;
        const key = bio ? KEYS[bio - 1] : 'plains';
        if (key === 'peaks') { topB = hi > 28 + n2 * 3 ? B.snow : B.grass; if (n2 > 0.62 && hi > 32) topB = B.stone; sub = B.stone; }
        else if (key === 'volcano') { topB = n2 > 0.6 ? B.basalt : B.ash; sub = B.basalt; }
        else if (key === 'dino') { topB = B.jungle; if (hi > 28) { topB = n2 > 0.55 ? B.jungle : B.mesa; sub = B.mesa; } }
        else if (key === 'candy') { topB = n2 > 0.68 ? B.sprinkle : B.icing; sub = B.choc; }
        else if (key === 'cove' && hi < 24) { topB = B.sand; sub = B.sand; }
        if (beach) { topB = key === 'volcano' ? B.basalt : hi < SEA - 4 && n2 > 0.55 ? B.stone : B.sand; sub = key === 'volcano' ? B.basalt : B.sand; }
        for (let y = 0; y < hi; y++) d[o + y] = y < hi - 4 ? (key === 'volcano' ? B.basalt : key === 'candy' ? B.choc : B.stone) : sub;
        d[o + hi] = topB;
        if (hi < SEA) for (let y = hi + 1; y < SEA; y++) d[o + y] = B.water;
        if (key === 'volcano') {
          const r = dist2(x, z, 294, 102);
          if (r < 9.5) { for (let y = 40; y <= 46; y++) d[o + y] = y <= 43 ? B.lava : 0; for (let y = 47; y < H; y++) d[o + y] = 0; }
          else if (r > 14 && Math.abs(noise2(x / 13, z / 13, 88) - 0.5) < 0.028 && hi > SEA + 1) { d[o + hi] = B.lava; d[o + hi - 1] = B.basalt; }
          else if (n2 < 0.34 && hi > 25) d[o + hi] = B.magma;
        }
        if (key === 'peaks' && beach === false && hi < 23) d[o + hi] = B.ice;
      }
      if (z % 24 === 23) yield 0.05 + (z / W) * 0.45;
    }
    this.paths();
    this.flora();
    yield 0.62;
    buildStructures(this);
    yield 0.78;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) this.setTop(x, z);
    for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) this.scanLights(cx, cz);
    yield 0.85;
  }

  // Dirt roads from the village to every region, with wooden bridges over water.
  paths() {
    const v = PLACES.village;
    for (const k of KEYS.slice(1)) {
      const p = PLACES[k], len = dist2(v.x, v.z, p.x, p.z), n = Math.ceil(len * 1.5);
      const end = k === 'volcano' ? 0.7 : k === 'peaks' ? 0.77 : k === 'cove' ? 0.93 : 0.95;
      for (let i = Math.ceil(n * 0.08); i < n * end; i++) {
        const t = i / n, off = (noise2(t * 5, 3, strK(k)) - 0.5) * 30 * Math.min(1, t * 4) * Math.min(1, (1 - t) * 3);
        const dx = (p.x - v.x) / len, dz = (p.z - v.z) / len;
        const px = v.x + (p.x - v.x) * t - dz * off, pz = v.z + (p.z - v.z) * t + dx * off;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const x = Math.round(px) + a, z = Math.round(pz) + b; if (hash2(x, z, 4) < 0.1 && (a || b)) continue;
          const o = H * (x + W * z); let y = 60; while (y > 0 && !this.d[o + y]) y--;
          const id = this.d[o + y];
          if (id === B.water) this.d[o + SEA] = B.planks;
          else if (id === B.grass || id === B.jungle || id === B.sand || id === B.snow || id === B.ash) this.d[o + y] = B.path;
          else if (id === B.icing || id === B.sprinkle) this.d[o + y] = B.gummy;
        }
      }
    }
  }

  tree(x, y, z, type, r) {
    const put = (a, b, c, id) => { if (this.inside(a, b, c) && !this.d[this.idx(a, b, c)]) this.d[this.idx(a, b, c)] = id; };
    const trunk = (h, id) => { for (let i = 1; i <= h; i++) this.raw(x, y + i, z, id); };
    const ball = (cy, rad, id, sq = 1) => { const R = Math.ceil(rad); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) if (a * a + c * c + (b * b) / (sq * sq) <= rad * rad + 0.3 - (r() < 0.2 ? 0.8 : 0)) put(x + a, cy + b, z + c, id); };
    if (type === 'oak' || type === 'autumn' || type === 'birch' || type === 'purple') {
      const h = 4 + ((r() * 3) | 0); trunk(h, type === 'birch' ? B.birch : type === 'purple' ? B.dark : B.oak);
      ball(y + h + 1, 2.3 + r() * 0.7, type === 'oak' ? B.leaf : type === 'birch' ? B.leaf_birch : type === 'purple' ? B.leaf_purple : r() < 0.75 ? B.leaf_autumn : B.leaf_birch, 0.85);
    } else if (type === 'cherry') {
      const h = 4 + ((r() * 2) | 0); trunk(h, B.cherry); const dx = r() < 0.5 ? 1 : -1; this.raw(x + dx, y + h - 1, z, B.cherry); this.raw(x + dx * 2, y + h, z, B.cherry);
      ball(y + h + 1, 2.8 + r() * 0.8, B.leaf_cherry, 0.62);
      for (let i = 0; i < 6; i++) { const a = ((r() * 7) | 0) - 3, c = ((r() * 7) | 0) - 3; for (let b = y + h; b > y + h - 3; b--) if (this.get(x + a, b + 1, z + c) === B.leaf_cherry) put(x + a, b, z + c, B.leaf_cherry); }
    } else if (type === 'pine') {
      const h = 6 + ((r() * 4) | 0); trunk(h, B.dark); put(x, y + h + 1, z, B.leaf_pine); put(x, y + h + 2, z, B.snow);
      for (let i = 0; i < h - 1; i++) { const rad = 0.7 + (i % 2 ? 0.6 : 0) + i * 0.32, R = Math.ceil(rad); for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) if (a * a + c * c <= rad * rad) put(x + a, y + h - i, z + c, i < 2 ? B.snow : B.leaf_pine); }
    } else if (type === 'jungle') {
      const h = 8 + ((r() * 6) | 0); trunk(h, B.oak); ball(y + h + 1, 3.1, B.leaf_jungle, 0.5); ball(y + h - 3, 1.8, B.leaf_jungle, 0.5);
    } else if (type === 'palm') {
      const h = 5 + ((r() * 3) | 0); trunk(h, B.oak);
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { put(x + a, y + h + 1, z + c, B.leaf_jungle); put(x + a * 2, y + h + 1, z + c * 2, B.leaf_jungle); put(x + a * 3, y + h, z + c * 3, B.leaf_jungle); } put(x, y + h + 1, z, B.leaf_jungle);
    } else if (type === 'lolly') {
      const h = 4 + ((r() * 3) | 0), cs = [B.wool_hot, B.wool_cyan, B.wool_yellow, B.wool_purple, B.wool_lime], c1 = cs[(r() * 5) | 0]; trunk(h, B.wool_white);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 5) put(x + a, y + h + 2 + b, z, Math.abs(a) + Math.abs(b) === 2 || (!a && !b) ? B.wool_white : c1);
    } else if (type === 'cane') {
      const h = 5 + ((r() * 3) | 0); trunk(h, B.cane); this.raw(x + 1, y + h + 1, z, B.cane); this.raw(x, y + h + 1, z, B.cane); this.raw(x + 2, y + h + 1, z, B.cane); this.raw(x + 2, y + h, z, B.cane);
    } else if (type === 'shroom') {
      const h = 4 + ((r() * 4) | 0); trunk(h, B.wool_white); for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) { const q = a * a + c * c; if (q <= 5) put(x + a, y + h + 1, z + c, hash2(x + a, z + c, 2) < 0.25 ? B.wool_white : B.wool_red); if (q > 5 && q <= 10) put(x + a, y + h, z + c, B.wool_red); }
    }
  }

  flora() {
    const r = rng(20261224);
    const keep = (x, z) => { // keep quest and village areas open
      if (dist2(x, z, 192, 196) < 34) return true;
      for (const [a, b, q] of [[70, 178, 9], [104, 214, 8], [80, 222, 5], [308, 204, 17], [332, 186, 9], [284, 224, 9], [326, 228, 9], [196, 94, 11], [102, 288, 13], [116, 84, 8], [206, 322, 9]]) if (dist2(x, z, a, b) < q) return true;
      return false;
    };
    for (let z = 4; z < W - 4; z++) for (let x = 4; x < W - 4; x++) {
      const o = H * (x + W * z); let y = 62; while (y > 0 && !this.d[o + y]) y--;
      const g = this.d[o + y], q = r(), bio = this.biomeAt(x, z), n = fbm(x / 14, z / 14, 60, 2);
      if (g === B.water) { // seabed
        let f = SEA - 1; while (f > 0 && this.d[o + f] === B.water) f--;
        if (f < SEA - 4) { if (q < 0.03) { const h = Math.min(SEA - f - 2, 2 + ((r() * 6) | 0)); for (let i = 1; i <= h; i++) this.d[o + f + i] = B.p_kelp; } else if (q < 0.045 && n > 0.45) { const c = [B.coral, B.coral_o, B.coral_b][(r() * 3) | 0]; for (let i = 0; i < 7; i++) { const a = x + ((r() * 3) | 0) - 1, b = f + 1 + ((r() * 2.5) | 0), e = z + ((r() * 3) | 0) - 1; if (b < SEA - 1) this.raw(a, b, e, c); } } }
        continue;
      }
      if (g === B.path || g === B.planks || g === B.gummy) continue;
      if (keep(x, z)) { if (g === B.grass && q < 0.05) this.d[o + y + 1] = [B.p_grass, B.p_white, B.p_tulip, B.p_yellow][(r() * 4) | 0]; continue; }
      const free = !(x % 3 || z % 3) && r() < 0.9;   // coarse grid keeps trunks apart
      if (g === B.grass) {
        if (bio === 'forest') { if (free && q < 0.24 + n * 0.12) this.tree(x, y, z, r() < 0.12 ? 'purple' : r() < 0.13 ? 'shroom' : 'autumn', r); else if (q < 0.1) this.d[o + y + 1] = r() < 0.2 ? B.p_shroom : B.p_grass; }
        else if (bio === 'sakura') { if (free && q < 0.14) this.tree(x, y, z, 'cherry', r); else if (q < 0.16) this.d[o + y + 1] = [B.p_grass, B.p_tulip, B.p_white, B.p_grass][(r() * 4) | 0]; }
        else if (bio === 'peaks') { if (free && q < 0.2) this.tree(x, y, z, 'pine', r); else if (q < 0.05) this.d[o + y + 1] = B.p_grass; }
        else if (free && q < 0.055 + (n > 0.55 ? 0.1 : 0)) this.tree(x, y, z, r() < 0.3 ? 'birch' : 'oak', r);
        else if (q < 0.13) this.d[o + y + 1] = n > 0.55 ? [B.p_red, B.p_yellow, B.p_blue, B.p_white][(r() * 4) | 0] : B.p_grass;
      } else if (g === B.snow) { if (free && q < 0.09 && y < 42) this.tree(x, y, z, 'pine', r); }
      else if (g === B.jungle) { if (free && q < 0.17) this.tree(x, y, z, r() < 0.7 ? 'jungle' : 'palm', r); else if (q < 0.16) this.d[o + y + 1] = r() < 0.6 ? B.p_fern : B.p_grass; }
      else if (g === B.sand && y >= SEA && free && q < 0.05) this.tree(x, y, z, 'palm', r);
      else if (g === B.icing || g === B.sprinkle) { if (free && q < 0.09) this.tree(x, y, z, r() < 0.65 ? 'lolly' : 'cane', r); else if (q < 0.035) this.d[o + y + 1] = B.p_candy; else if (q < 0.039) this.d[o + y + 1] = B.jelly; }
      else if (g === B.ash && free && q < 0.04) { const h = 2 + ((r() * 3) | 0); for (let i = 1; i <= h; i++) this.raw(x, y + i, z, i === h && r() < 0.35 ? B.crystal_p : B.basalt); }
    }
  }

  // Merge edits from a friend or a save. Newest change wins for every block.
  mergeEdits(list) { let n = 0; for (const [i, id, t] of list) { const e = this.edits.get(i); if (e && (e[1] > t || (e[1] === t && e[0] >= id))) continue; const y = i % H, c = (i - y) / H; if (id >= 0 && DEF[id]) { this.set(c % W, y, (c / W) | 0, id, { time: t }); n++; } } return n; }
  dumpEdits() { const o = []; for (const [i, [id, t]] of this.edits) o.push([i, id, t]); return o; }
  editHash() { let h = 0; for (const [i, [id]] of this.edits) h = (h + Math.imul(i + 1, 2654435761) + Math.imul(id + 1, 40503)) | 0; return h; }

  // Walk along a ray and return the first block hit.
  raycast(ox, oy, oz, dx, dy, dz, max, { liquids = false, solidOnly = false, noLeaf = false } = {}) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? (sx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (sy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (sz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 400 && t <= max; i++) {
      const b = this.get(x, y, z);
      if (b && (b !== B.water || liquids) && (!solidOnly || SOLID[b] >= 8) && !(noLeaf && LEAFY[b])) return { x, y, z, nx, ny, nz, t, id: b };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; ny = -sy; nx = nz = 0; }
      else { z += sz; t = tz; tz += tdz; nz = -sz; nx = ny = 0; }
    }
    return null;
  }
}
const strK = (k) => k.length * 31 + k.charCodeAt(0);
