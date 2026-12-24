// Building: pick a block, point at the world, place or break.
import * as THREE from '../vendor/three.module.min.js';
import { B, DEF, SOLID, KIND, blockColor } from './blocks.js';
import { SEA } from './world.js';
import { rand } from './util.js';
const KEEP = ['boulder', 'magic_ice', 'lava', 'water'].map((n) => B[n]);
export const DEFAULT_BAR = ['planks_pink', 'planks_blue', 'glass', 'roof_pink', 'lamp', 'wool_white', 'p_tulip', 'heart'];
export class Builder {
  constructor(G) {
    this.G = G; this.on = false; this.tool = 'place'; this.slot = 0; this.cool = 0; const bar = G.save.bar; this.bar = DEFAULT_BAR.map((n, i) => { const id = B[(bar && bar[i]) || n]; return id && DEF[id].cat ? id : B[n]; }); this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2();
    this.box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), new THREE.LineBasicMaterial({ color: 0x2a2140 })); this.box.visible = false; G.scene.add(this.box);
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0xffd66b, transparent: true, opacity: 0.22, depthWrite: false })); this.ghost.visible = false; G.scene.add(this.ghost);
  }
  get id() { return this.bar[this.slot]; }
  pick(id) { this.bar[this.slot] = id; this.G.save.bar = this.bar.map((i) => DEF[i].name); this.tool = 'place'; this.G.dirty = true; this.G.ui.bar(); }
  toggle(v = !this.on) { if (this.on === v) return; this.on = v; this.G.audio.sfx('open'); this.G.ui.mode(); if (v) this.G.hint('build'); }
  aim(x = 0, y = 0) { // screen point (-1..1) to a block within reach
    const G = this.G, c = G.cam, me = G.me; this.ray.setFromCamera(this.v2.set(x, y), c); const o = this.ray.ray.origin, d = this.ray.ray.direction, skip = Math.max(0, c.position.distanceTo(me.mid) - (me.F.big ? 4 : 1.6)), reach = me.F.big ? 11 : 7.5; const p = o.clone().addScaledVector(d, skip), h = G.world.raycast(p.x, p.y, p.z, d.x, d.y, d.z, 30); if (!h) return null; const m = me.mid; return Math.hypot(h.x + 0.5 - m.x, h.y + 0.5 - m.y, h.z + 0.5 - m.z) > reach ? null : h;
  }
  guarded(x, y, z, id) { const S = this.G.world.spots; if (KEEP.includes(id) || y < 2) return true; if (S.heart.some((h) => h[0] === x && h[1] === y && h[2] === z)) return true; for (const p of [S.chest, S.towerChest, ...S.braziers, S.iceShard, S.emberShard]) if (Math.floor(p[0]) === x && Math.floor(p[2]) === z && Math.abs(p[1] - y) < 1.6) return true; for (const k in S.npc) { const p = S.npc[k]; if (Math.floor(p[0]) === x && Math.floor(p[2]) === z && y >= p[1] - 1.1 && y < p[1] + 2) return true; } return false; }
  write(x, y, z, id) { const G = this.G, w = G.world, i = w.idx(x, y, z), e = w.edits.get(i), t = Math.max(Date.now(), e ? e[1] + 1 : 0); w.set(x, y, z, id, { time: t }); G.net.post('bk', [i, id, t]); G.dirty = true; }
  crumbs(x, y, z, id, n = 14) { const c = blockColor(id); for (let i = 0; i < n; i++) this.G.parts.add({ x: x + rand(), y: y + rand(), z: z + rand(), vx: rand(-1.5, 1.5), vy: rand(1, 3.4), vz: rand(-1.5, 1.5), g: -11, c, s: rand(0.08, 0.17), life: rand(0.4, 0.8) }); }
  use(h, tool = this.tool) { if (!h || this.cool > 0) return false; this.cool = 0.16; return tool === 'break' ? this.dig(h) : this.put(h); }
  dig({ x, y, z, id }) {
    const G = this.G, w = G.world; if (this.guarded(x, y, z, id)) { this.G.audio.sfx('no'); if (id !== B.water) G.toast(id === B.boulder ? 'Cracked rock. A T-Rex could stomp it!' : id === B.magic_ice ? 'Magic ice. Only dragon fire melts it.' : 'This one has to stay.'); return false; }
    let r = 0; if (y < SEA) for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) if (w.get(x + a, y + b, z + c) === B.water) r = B.water; this.write(x, y, z, r); this.crumbs(x, y, z, id); G.fx.sound('break', G.tmp({ x, y, z })); if (KIND[w.get(x, y + 1, z)] === 2) this.dig({ x, y: y + 1, z, id: w.get(x, y + 1, z) }); G.me.doAct('swing', 0.28); return true;
  }
  put({ x, y, z, nx, ny, nz, id }) {
    const G = this.G, w = G.world, b = this.id, D = DEF[b]; if (KIND[id] !== 2) { x += nx; y += ny; z += nz; } const cur = w.get(x, y, z); if ((cur && cur !== B.water && KIND[cur] !== 2) || !w.inside(x, y, z) || y < 1) return false; if (KIND[b] === 2 && !SOLID[w.get(x, y - 1, z)]) { G.audio.sfx('no'); G.toast('Plants need ground below them.'); return false; }
    if (this.guarded(x, y, z, 0)) { G.audio.sfx('no'); return false; } if (SOLID[b]) for (const a of [G.me, G.mate]) if (a && !a.riding && a.pos.y < y + SOLID[b] / 16 - 0.05 && a.pos.y + a.h > y && Math.abs(a.pos.x - x - 0.5) < 0.5 + a.F.hw - 0.02 && Math.abs(a.pos.z - z - 0.5) < 0.5 + a.F.hw - 0.02) { if (a === G.me && ny === 1 && a.pos.y > y - 0.2 && !a.blocked(a.pos.x, y + SOLID[b] / 16, a.pos.z)) { a.pos.y = y + SOLID[b] / 16; continue; } return false; }
    let v = b; if (D.turns === 4) { const dx = G.me.pos.x - x - 0.5, dz = G.me.pos.z - z - 0.5; v = b + (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2); }
    this.write(x, y, z, v); G.fx.sound('place', G.tmp({ x, y, z })); G.me.doAct('place', 0.25); this.crumbs(x, y, z, b, 5); if (++G.acts.m.blocks >= 50) G.acts.memo('build'); return true;
  }
  copy(h) { if (!h) return; const D = DEF[h.id], id = D.base ?? h.id; if (DEF[id].cat) this.pick(id); }
  update(dt) {
    this.cool -= dt; const G = this.G, show = this.on && !G.touch && !G.ui.busy; const h = show ? this.aim() : null; this.hit = h; this.box.visible = !!h; this.ghost.visible = !!h && this.tool === 'place' && KIND[h.id] !== 2; if (h) { this.box.position.set(h.x + 0.5, h.y + 0.5, h.z + 0.5); this.ghost.position.set(h.x + h.nx + 0.5, h.y + h.ny + 0.5, h.z + h.nz + 0.5); }
  }
  flash(h) { this.box.visible = true; this.box.position.set(h.x + 0.5, h.y + 0.5, h.z + 0.5); }
}
