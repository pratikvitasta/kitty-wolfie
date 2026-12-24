// Hand-placed buildings, quest places and decoration. Fills world.spots with named positions.
import { B, OPAQUE } from './blocks.js';
import { rng, hash2, dist2 } from './util.js';

const SEA = 20;

export function buildStructures(w) {
  const S = w.spots, r = rng(77);
  const set = (x, y, z, id) => w.raw(x, y, z, id);
  const box = (x0, y0, z0, x1, y1, z1, id) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) set(x, y, z, id); };
  const surf = (x, z) => w.surface(x, z);
  // Level an area to height y and clear what stands on it.
  const flat = (x0, z0, x1, z1, y, id, sub = B.dirt) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { for (let k = y + 1; k < 64; k++) set(x, k, z, 0); for (let k = y - 1; k > y - 8; k--) if (!OPAQUE[w.get(x, k, z)]) set(x, k, z, sub); if (id) set(x, y, z, id); } };
  const disc = (cx, cz, rad, y, id, clear = 22) => { for (let x = cx - rad; x <= cx + rad; x++) for (let z = cz - rad; z <= cz + rad; z++) if (dist2(x, z, cx, cz) <= rad + 0.35) { for (let k = y + 1; k < y + clear; k++) set(x, k, z, 0); for (let k = y - 1; k > y - 8; k--) if (!OPAQUE[w.get(x, k, z)]) set(x, k, z, B.dirt); if (id) set(x, y, z, typeof id === 'function' ? id(x, z) : id); } };
  const lamp = (x, z, y = surf(x, z)) => { set(x, y + 1, z, B.post); set(x, y + 2, z, B.post); set(x, y + 3, z, B.lantern); };

  // House with a pitched roof. dir: side of the door (0 +z, 1 +x, 2 -z, 3 -x)
  const house = (x0, z0, x1, z1, y, o) => {
    const h = o.h || 4, wall = o.wall, alt = o.alt || wall, cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1;
    flat(x0 - 1, z0 - 1, x1 + 1, z1 + 1, y, 0);
    box(x0, y, z0, x1, y, z1, o.floor || B.planks);
    const pickW = (x, z) => (o.split && x > cx ? alt : wall);
    for (let k = 1; k <= h; k++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const ex = x === x0 || x === x1, ez = z === z0 || z === z1; if (!ex && !ez) continue;
      let id = pickW(x, z); if (ex && ez) id = o.post || B.oak;
      else if ((k === 2 || k === 3) && ((ex && Math.abs(z - cz) % 4 === 2) || (ez && Math.abs(x - cx) % 4 === 2))) id = B.glass;
      set(x, y + k, z, id);
    }
    const door = o.dir || 0, dx = door === 1 ? x1 : door === 3 ? x0 : cx, dz = door === 0 ? z1 : door === 2 ? z0 : cz;
    for (let k = 1; k <= 3; k++) for (let a = 0; a < 2; a++) set(door % 2 ? dx : dx + a, y + k, door % 2 ? dz + a : dz, 0);
    // roof, ridge along x
    const roofAt = (x) => (o.split && x > cx ? o.roof2 : o.roof);
    const half = (z1 - z0 + 3) >> 1;
    for (let i = 0; i <= half; i++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const a = z0 - 1 + i, b = z1 + 1 - i; if (a > b) break;
      set(x, y + h + 1 + i, a, roofAt(x)); set(x, y + h + 1 + i, b, roofAt(x));
      if (x === x0 || x === x1) for (let z = a + 1; z < b; z++) set(x, y + h + 1 + i, z, z === cz && i === 1 ? B.glass : pickW(x, z));
    }
    set(cx, y + h, cz, B.lamp);
    return { cx, cz, dx, dz };
  };

  // ------------------------------------------------------------ village
  const G = 24, vx = 192, vz = 196;
  disc(vx, vz, 33, G, (x, z) => (w.get(x, G, z) === B.path ? B.path : B.grass), 40);
  for (let x = vx - 33; x <= vx + 33; x++) for (let z = vz - 33; z <= vz + 33; z++) if (dist2(x, z, vx, vz) < 32 && hash2(x, z, 91) < 0.06) set(x, G + 1, z, [B.p_grass, B.p_white, B.p_tulip, B.p_yellow, B.p_blue, B.p_grass][(hash2(x, z, 92) * 6) | 0]);
  disc(vx, vz, 11, G, (x, z) => { const d = dist2(x, z, vx, vz); return d > 9.4 ? B.cobble : hash2(x, z, 3) < 0.2 ? B.stone_brick : B.path; });
  for (const [x0, z0, x1, z1] of [[191, 170, 193, 186], [191, 206, 193, 216], [172, 195, 182, 197], [202, 195, 212, 197]]) box(x0, G, z0, x1, G, z1, B.path), box(x0, G + 1, z0, x1, G + 3, z1, 0);
  // fountain with the Heart Crystal statue
  disc(vx, vz, 5, G, B.marble); for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const d = dist2(x, z, 0, 0); if (d <= 5.3 && d > 4.2) set(vx + x, G + 1, vz + z, B.marble); else if (d <= 4.2) set(vx + x, G + 1, vz + z, B.water); }
  box(vx - 1, G + 1, vz, vx + 1, G + 2, vz, B.marble);
  // 7 x 6 heart, split into six shards (digits)
  const HEART = ['.00.11.', '0001112', '3004122', '.33422.', '..345..', '...5...'];
  S.heart = []; HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { const p = [vx - 3 + i, G + 8 - j, vz, +c]; S.heart.push(p); set(p[0], p[1], p[2], B.glass); } }));
  for (const [a, b] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) lamp(vx + a, vz + b, G);
  // shared home, half pink and half blue
  house(163, 206, 177, 217, G, { wall: B.planks_pink, alt: B.planks_blue, split: 1, roof: B.roof_pink, roof2: B.roof_blue, post: B.planks_white, floor: B.planks, dir: 2, h: 5 });
  set(165, G + 1, 215, B.bed_pink_2); set(175, G + 1, 215, B.bed_blue_2); set(167, G + 1, 215, B.cat_plush_2); set(173, G + 1, 215, B.wolf_plush_2);
  set(170, G + 1, 212, B.rug_2); set(171, G + 1, 212, B.table); set(170, G + 1, 211, B.chair_1); set(172, G + 1, 211, B.chair_3); set(164, G + 1, 209, B.stove_1); set(164, G + 1, 210, B.books); set(176, G + 1, 209, B.sofa_3); set(176, G + 1, 210, B.sofa_3); set(164, G + 1, 212, B.pot); set(176, G + 1, 212, B.cake);
  for (let x = 162; x <= 178; x += 2) set(x, G + 1, 203, B.fence); set(168, G + 1, 204, B.p_tulip); set(174, G + 1, 204, B.p_blue); set(170, G + 1, 203, 0); set(171, G + 1, 203, 0); set(167, G + 1, 204, B.signpost_2);
  S.home = [170.5, G + 1, 201]; S.bedK = [165, G + 1, 215]; S.bedW = [175, G + 1, 215];
  // town hall
  house(185, 163, 200, 172, G, { wall: B.planks_white, roof: B.roof_teal, post: B.stone_brick, floor: B.marble, dir: 0, h: 5 });
  box(191, G + 11, 166, 194, G + 14, 169, B.planks_white); for (let i = 0; i < 3; i++) box(190 + i, G + 15 + i, 165 + i, 195 - i, G + 15 + i, 170 - i, B.roof_teal); set(192, G + 13, 170, B.paw); set(193, G + 13, 170, B.heart);
  set(186, G + 1, 164, B.books); set(187, G + 1, 164, B.books); set(198, G + 1, 164, B.books); set(199, G + 1, 164, B.books);
  // cafe
  house(209, 183, 221, 192, G, { wall: B.brick, roof: B.roof_red, post: B.planks_white, floor: B.planks, dir: 3 });
  set(220, G + 1, 185, B.stove_3); set(220, G + 1, 186, B.stove_3); set(214, G + 1, 185, B.table); set(213, G + 1, 185, B.chair_1); set(215, G + 1, 185, B.chair_3); set(216, G + 1, 190, B.table); set(215, G + 1, 190, B.chair_1);
  S.kitchen = [219, G + 1, 186];
  for (const z of [184, 190]) { set(206, G + 1, z, B.table); set(205, G + 1, z, B.chair_1); set(207, G + 1, z, B.chair_3); }
  // shop
  house(208, 201, 219, 209, G, { wall: B.planks, roof: B.roof_purple, post: B.dark, floor: B.planks_dark, dir: 3 });
  set(217, G + 1, 203, B.books); set(217, G + 1, 207, B.books); set(212, G + 1, 202, B.gift); set(213, G + 1, 202, B.gift);
  // farm
  flat(164, 178, 178, 190, G, B.grass);
  for (let x = 164; x <= 178; x++) for (const z of [178, 190]) set(x, G + 1, z, B.fence); for (let z = 179; z < 190; z++) for (const x of [164, 178]) set(x, G + 1, z, B.fence_1); set(178, G + 1, 184, 0); set(178, G + 1, 185, 0);
  for (let x = 166; x <= 176; x++) for (const z of [180, 181, 183, 184, 186, 187]) { set(x, G, z, B.farm); set(x, G + 1, z, z < 183 ? B.p_berry : z < 186 ? B.p_carrot : hash2(x, z, 5) < 0.5 ? B.pumpkin : B.p_crop1); }
  set(165, G + 1, 179, B.hay); set(165, G + 2, 179, B.hay); set(166, G + 1, 179, B.hay);
  // dance floor
  for (let x = 184; x <= 200; x++) for (let z = 217; z <= 227; z++) { flat(x, z, x, z, G, (x + z) & 1 ? B.dance : [B.wool_pink, B.wool_blue, B.wool_yellow, B.wool_purple][((x >> 1) + (z >> 1)) & 3]); }
  for (const [x, z] of [[183, 216], [201, 216], [183, 228], [201, 228]]) { box(x, G + 1, z, x, G + 5, z, B.cane); set(x, G + 6, z, B.lamp); }
  for (let x = 184; x <= 200; x++) { set(x, G + 5, 216, B.fairy); set(x, G + 5, 228, B.fairy); } for (let z = 217; z <= 227; z++) { set(183, G + 5, z, B.fairy_1); set(201, G + 5, z, B.fairy_1); }
  S.dance = [192.5, G + 1, 222]; box(190, G + 1, 229, 194, G + 1, 229, B.wool_black); set(190, G + 2, 229, B.paw); set(194, G + 2, 229, B.heart);
  // wishing tree with lights and presents
  { const x = 178, z = 171; disc(x, z, 5, G, B.snow); box(x, G + 1, z, x, G + 3, z, B.dark); let R = 4.4; for (let k = 3; k <= 13; k++) { const rad = R - ((k - 3) % 3) * 0.75; if ((k - 3) % 3 === 2) R -= 1.15; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const d = dist2(a, b, 0, 0); if (d <= rad) set(x + a, G + k, z + b, d > rad - 0.9 && hash2(x + a + k * 7, z + b, 8) < 0.3 ? [B.lamp, B.heart, B.paw, B.gold][(hash2(a, b + k, 9) * 4) | 0] : B.leaf_pine); } } set(x, G + 14, z, B.gold); set(x, G + 15, z, B.lamp); for (const [a, b] of [[4, 2], [3, 4], [-3, 4], [5, 0], [-4, 3], [0, 5]]) set(x + a, G + 1, z + b, B.gift); S.wish = [x + 0.5, G + 1, z + 6.5]; }
  // village pond with a small pier
  { const x = 216, z = 220; for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const d = dist2(a, b * 1.15, 0, 0); if (d < 6.4) { for (let k = 1; k < 8; k++) set(x + a, G + k, z + b, 0); set(x + a, G, z + b, B.water); set(x + a, G - 1, z + b, d < 5 ? B.water : B.sand); set(x + a, G - 2, z + b, d < 3.5 ? B.water : B.sand); set(x + a, G - 3, z + b, B.sand); } else if (d < 7.3) set(x + a, G, z + b, B.sand); } box(208, G, 219, 214, G, 220, B.planks); box(208, G + 1, 219, 214, G + 3, 220, 0); set(214, G + 1, 221, B.lantern); S.pond = [213.5, G + 1, 220]; }
  // campfire circle by the plaza
  { const x = 206, z = 214; disc(x, z, 3, G, B.path, 8); set(x, G + 1, z, B.campfire); set(x - 2, G + 1, z, B.sofa_1); set(x + 2, G + 1, z, B.sofa_3); set(x, G + 1, z + 2, B.sofa_2); S.campfire = [x + 0.5, G + 1, z + 0.5]; }
  for (const [x, z] of [[190, 178], [194, 178], [180, 193], [204, 199], [189, 212], [195, 212]]) lamp(x, z, G);
  S.npc = { mayor: [196.5, G + 1, 175.5, 0], chef: [207.5, G + 1, 188, -1.57], shop: [206.5, G + 1, 205.5, -1.57], farmer: [180.5, G + 1, 186, 1.57], dj: [192.5, G + 1, 215, Math.PI], fisher: [210.5, G + 1, 217.8, 0.4], racer: [200, G + 1, 208.5, -2.4] };

  // ------------------------------------------------------------ Whisper Forest
  { // hollow log: only the cat fits through the 1-block tunnel
    const x = 70, z = 178, y = surf(x, z); flat(x - 8, z - 5, x + 8, z + 5, y, B.grass);
    for (let a = -6; a <= 6; a++) for (let b = -2; b <= 2; b++) for (let k = 0; k <= 4; k++) if (b * b + (k - 2) * (k - 2) <= 5.2) set(x + a, y + 1 + k, z + b, Math.abs(a) === 6 && b * b + (k - 2) * (k - 2) < 3 ? B.oak : B.oak);
    for (let a = -6; a <= 6; a++) set(x + a, y + 1, z, 0); set(x, y + 2, z, B.lamp); for (let a = -5; a <= 5; a += 2) if (hash2(a, 0, 6) < 0.7) set(x + a, y + 6, z + (a % 4 ? 0 : 1), B.leaf_autumn);
    S.kitten0 = [x + 0.5, y + 1, z + 0.5];
  }
  { // giant tree
    const x = 104, z = 214, y = surf(x, z); disc(x, z, 5, y, B.grass, 34); box(x - 1, y + 1, z - 1, x + 1, y + 15, z + 1, B.oak); for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) box(x + a, y + 1, z + b, x + a, y + 2, z + b, B.oak);
    for (let k = 13; k <= 20; k++) for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const d = (a * a + b * b) / 46 + ((k - 15) * (k - 15)) / 24; if (d <= 1 && (Math.abs(a) > 1 || Math.abs(b) > 1 || k > 15)) set(x + a, y + k, z + b, hash2(x + a, z + b + k, 7) < 0.25 ? B.leaf_birch : B.leaf_autumn); }
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (Math.abs(a) < 2 && Math.abs(b) < 2) box(x + a, y + 16, z + b, x + a, y + 18, z + b, B.planks); for (let k = 19; k < 24; k++) set(x + a, y + k, z + b, 0); } set(x + 1, y + 19, z + 1, B.lantern);
    S.kitten1 = [x + 0.5, y + 19, z + 0.5];
  }
  { const x = 80, z = 222, y = surf(x, z); disc(x, z, 4, y, B.grass, 12); set(x, y, z, B.farm); set(x + 1, y, z, B.farm); set(x, y, z + 1, B.farm); set(x - 2, y + 1, z - 1, B.p_shroom); set(x + 3, y + 1, z + 2, B.p_shroom); S.kitten2 = [x + 0.5, y + 1, z + 0.5]; }
  { const x = 88, z = 190, y = surf(x, z); disc(x, z, 4, y, B.path, 14); set(x, y + 1, z, B.campfire); set(x + 2, y + 1, z, B.oak); set(x - 2, y + 1, z, B.oak); lamp(x + 3, z - 3, y); S.npc.mama = [x + 0.5, y + 1, z + 3.5, 2.4]; S.forestCamp = [x + 0.5, y + 1, z + 0.5]; }

  // ------------------------------------------------------------ Sakura Hills: picnic by the pond
  { const x = 118, z = 84, y = Math.max(23, surf(x, z)); disc(x, z, 7, y, B.grass, 16); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(x + a, y + 1, z + b, B.table_picnic);
    for (const [a, b] of [[-6, -4], [6, 4], [-5, 5]]) lamp(x + a, z + b, y); const tr = rng(5); w.tree(x + 4, y, z - 5, 'cherry', tr); w.tree(x - 5, y, z - 1, 'cherry', tr);
    for (const a of [-3, 3]) box(x + a, y + 1, z + 7, x + a, y + 6, z + 7, B.wool_red); box(x - 5, y + 7, z + 7, x + 5, y + 7, z + 7, B.wool_red); box(x - 3, y + 5, z + 7, x + 3, y + 5, z + 7, B.wool_red); set(x - 5, y + 8, z + 7, B.wool_black); set(x + 5, y + 8, z + 7, B.wool_black);
    S.picnic = [x + 1, y + 1.1, z + 1]; S.npc.sakura = [x - 2.5, y + 1, z + 4.5, 2.6]; }

  // ------------------------------------------------------------ Frosty Peaks: cave behind magic ice
  { const x = 196, y = 28; const end = surf(x, 118);
    for (let z = 88; z <= 116; z++) { const fy = z < 106 ? y : Math.round(y + ((end - y) * (z - 106)) / 10); for (let a = -3; a <= 3; a++) { for (let k = fy + 1; k < 70; k++) set(x + a, k, z, 0); for (let k = fy; k > fy - 8; k--) if (!OPAQUE[w.get(x + a, k, z)] || k === fy) set(x + a, k, z, k === fy ? B.snow : B.stone); } }
    for (let a = -11; a <= 11; a++) for (let b = -11; b <= 11; b++) for (let k = 0; k <= 10; k++) { const d = Math.sqrt(a * a + b * b + k * k * 1.3); if (d < 11.4) { if (d < 10) set(x + a, y + 1 + k, 74 + b, 0); else if (!OPAQUE[w.get(x + a, y + 1 + k, 74 + b)] || hash2(a, b + k, 3) < 0.4) set(x + a, y + 1 + k, 74 + b, hash2(a + k, b, 4) < 0.12 ? B.crystal : B.ice); } }
    for (let a = -11; a <= 11; a++) for (let b = -11; b <= 11; b++) if (a * a + b * b < 125) set(x + a, y, 74 + b, hash2(a, b, 12) < 0.3 ? B.ice : B.snow);
    for (let z = 82; z <= 88; z++) { for (let a = -4; a <= 4; a++) for (let k = 1; k <= 7; k++) set(x + a, y + k, z, Math.abs(a) === 4 || k >= 6 ? B.stone_brick : 0); }
    S.iceWall = []; for (let a = -3; a <= 3; a++) for (let k = 1; k <= 5; k++) for (const z of [87, 86]) { set(x + a, y + k, z, B.magic_ice); S.iceWall.push([x + a, y + k, z]); }
    S.ice = [x + 0.5, y + 1, 89.5]; S.braziers = [];
    for (const [a, b] of [[-6, 0], [6, 0], [0, -7]]) { box(x + a, y + 1, 74 + b, x + a, y + 2, 74 + b, B.stone_brick); set(x + a, y + 3, 74 + b, B.basalt); S.braziers.push([x + a + 0.5, y + 4, 74 + b + 0.5]); }
    box(x - 1, y + 1, 73, x + 1, y + 1, 75, B.marble); S.iceShard = [x + 0.5, y + 2, 74.5]; S.npc.snow = [x + 5.5, y + 1, 95.5, -1.2]; set(x + 4, y + 1, 97, 0);
    for (let a = 4; a <= 7; a++) for (let z = 93; z <= 98; z++) { for (let k = y + 1; k < y + 8; k++) set(x + a, k, z, 0); set(x + a, y, z, B.snow); } set(x + 6, y + 1, 97, B.campfire); }

  // ------------------------------------------------------------ Mount Ember
  { const cx = 294, cz = 102; box(cx - 2, 40, cz - 2, cx + 2, 44, cz + 2, B.basalt); box(cx - 1, 44, cz - 1, cx + 1, 44, cz + 1, B.basalt_brick);
    S.rifts = [[cx + 0.5, 45, cz + 0.5]]; for (const [x, z] of [[272, 118], [312, 80]]) { const y = surf(x, z); disc(x, z, 3, y, B.basalt_brick, 10); S.rifts.push([x + 0.5, y + 1, z + 0.5]); }
    const x = 270, z = 136, y = surf(x, z); disc(x, z, 4, y, B.basalt_brick, 14); lamp(x + 3, z + 2, y); set(x - 3, y + 1, z, B.jack); S.npc.ember = [x + 0.5, y + 1, z + 0.5, 2.6];
    S.emberShard = [cx + 0.5, 45.2, cz + 0.5]; }

  // ------------------------------------------------------------ Dino Valley
  { const x = 308, z = 204, y = surf(x, z); disc(x, z, 15, y, (a, b) => (hash2(a, b, 1) < 0.2 ? B.path : B.jungle), 30);
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const d = dist2(a, b, 0, 0); if (d <= 5.2 && d > 3.6) set(x + a, y + 1, z + b, B.hay); else if (d <= 3.6) set(x + a, y, z + b, B.hay); }
    for (const [a, b, c] of [[0, 0, B.marble], [2, 1, B.wool_pink], [-1, 2, B.wool_cyan]]) { set(x + a, y + 1, z + b, c); }
    S.nest = [x + 0.5, y + 1, z + 0.5]; S.chomper = [x + 0.5, y + 1, z + 9.5]; S.npc.dina = [x - 8.5, y + 1, z + 3.5, 1.2];
    S.boulders = []; S.babies = [];
    for (const [bx, bz] of [[285, 224], [326, 229], [300, 180]]) { const by = surf(bx, bz); disc(bx, bz, 5, by, B.jungle, 14); const l = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let k = 1; k <= 3; k++) { const e = Math.max(Math.abs(a), Math.abs(b)); if (e === 2 && Math.abs(a) + Math.abs(b) < 4 || (k === 3 && e < 2)) { set(bx + a, by + k, bz + b, B.boulder); l.push([bx + a, by + k, bz + b]); } } S.boulders.push(l); S.babies.push([bx + 0.5, by + 1, bz + 0.5]); }
    // fossil you can walk through
    { const fx = 334, fz = 186, fy = surf(fx, fz); flat(fx - 10, fz - 4, fx + 8, fz + 4, fy, B.sand, B.sand); for (let a = -9; a <= 6; a++) set(fx + a, fy + 5, fz, B.bone); for (let a = -6; a <= 4; a += 2) for (const s of [-1, 1]) { set(fx + a, fy + 5, fz + s, B.bone); set(fx + a, fy + 4, fz + s * 2, B.bone); for (let k = 1; k <= 3; k++) set(fx + a, fy + k, fz + s * 3, B.bone); } box(fx + 6, fy + 4, fz - 1, fx + 9, fy + 6, fz + 1, B.bone); set(fx + 8, fy + 6, fz - 1, 0); set(fx + 8, fy + 6, fz + 1, 0); set(fx - 10, fy + 4, fz, B.bone); set(fx - 11, fy + 3, fz, B.bone); }
    for (const [a, b] of [[-12, -6], [12, 6], [-10, 10]]) lamp(x + a, z + b, y); }

  // ------------------------------------------------------------ Pirate Cove
  { const px = 206; let z0 = 318; for (let z = 318; z <= 338; z++) { for (let a = 0; a < 3; a++) { set(px + a, SEA + 1, z, B.planks); for (let k = 2; k < 8; k++) set(px + a, SEA + k, z, 0); } if (z % 5 === 0) for (const a of [-1, 3]) { box(px + a, SEA - 4, z, px + a, SEA + 2, z, B.oak); set(px + a, SEA + 3, z, B.lantern); } }
    // ship, long side along x
    const sx = 207, sz = 346, dy = SEA + 3;
    for (let a = -14; a <= 15; a++) { const t = Math.abs(a) / 15, half = Math.round(5 * Math.sqrt(Math.max(0, 1 - Math.pow4(t)))); for (let b = -half; b <= half; b++) { const edge = Math.abs(b) === half; for (let k = SEA - 3; k <= dy; k++) { const inset = k < SEA - 1 ? 1 : 0; if (Math.abs(b) <= half - inset) set(sx + a, k, sz + b, k === dy ? B.planks : edge || k <= SEA - 2 || k === dy - 1 ? B.planks_dark : 0); } if (edge) set(sx + a, dy + 1, sz + b, B.planks_dark); for (let k = 2; k < 22; k++) set(sx + a, dy + k, sz + b, 0); if (!edge) set(sx + a, dy + 1, sz + b, 0); } }
    box(sx + 9, dy + 1, sz - 3, sx + 13, dy + 3, sz + 3, B.planks_dark); box(sx + 9, dy + 4, sz - 3, sx + 13, dy + 4, sz + 3, B.planks); for (let k = 1; k <= 3; k++) box(sx + 8 - k + 1, dy + 1, sz - 1, sx + 8, dy + 4 - k, sz + 1, B.planks);
    box(sx + 9, dy + 1, sz - 1, sx + 9, dy + 3, sz + 1, B.planks);
    for (const m of [-7, 3]) { box(sx + m, dy + 1, sz, sx + m, dy + 17, sz, B.dark); for (let k = 5; k <= 14; k++) { const hw = k > 12 ? 3 : 5; if (k !== 9 && k !== 10) for (let b = -hw; b <= hw; b++) set(sx + m + (k % 9 > 5 || k < 7 ? 1 : 2), dy + k, sz + b, (k + b) % 5 === 0 ? B.wool_red : B.wool_white); } set(sx + m, dy + 18, sz, B.wool_black); set(sx + m - 1, dy + 18, sz, B.wool_black); set(sx + m - 1, dy + 17, sz, B.wool_black); }
    box(px, SEA + 1, 339, px + 2, SEA + 1, 340, B.planks); for (let a = 0; a < 3; a++) { set(px + a, SEA + 2, 340, B.planks); set(px + a, dy + 1, 341, 0); set(px + a, dy + 1, 342, 0); set(px + a, SEA + 3, 341, B.planks); }
    for (const [a, b] of [[-11, 2], [6, -3], [12, 0]]) set(sx + a, a === 12 ? dy + 5 : dy + 1, sz + b, B.lantern); set(sx - 3, dy + 1, sz + 3, B.table); set(sx + 6, dy + 1, sz + 3, B.gold);
    S.ship = [sx, dy + 1, sz]; S.pirates = [[-10, 1], [-4, -2], [-1, 2], [5, 1], [0, -3]].map(([a, b]) => [sx + a + 0.5, dy + 1, sz + b + 0.5]);
    // sunken wreck with the treasure chest
    const wx = 214, wz = 368, f = surf(wx, wz) > SEA - 3 ? SEA - 8 : (() => { let y = SEA - 1; while (y > 1 && (w.get(wx, y, wz) === B.water || w.get(wx, y, wz) === B.p_kelp)) y--; return y; })();
    for (let a = -7; a <= 7; a++) for (let b = -3; b <= 3; b++) { for (let k = 1; k <= 6; k++) set(wx + a, f + k, wz + b, B.water); set(wx + a, f, wz + b, B.sand); const half = 3 - (Math.abs(a) > 5 ? 1 : 0); if (Math.abs(b) <= half && hash2(a, b, 44) > 0.25) set(wx + a, f + 1, wz + b, B.planks_dark); if (Math.abs(b) === half) for (let k = 2; k <= 4; k++) if (hash2(a, b + k, 45) > 0.4) set(wx + a, f + k, wz + b, B.planks_dark); }
    box(wx, f + 1, wz, wx, f + 1, wz, B.planks_dark); set(wx, f + 2, wz, B.chest); set(wx + 1, f + 2, wz, B.lamp); set(wx - 2, f + 2, wz + 1, B.gold); S.chest = [wx + 0.5, f + 2, wz + 0.5]; S.npc.finn = [203.5, Math.max(SEA + 1, surf(203, 316)) + 1, 316.5, 0.3]; S.beach = [212, 22, 318]; }

  // ------------------------------------------------------------ Candy Meadow
  { const x = 102, z = 288, y = 25; disc(x, z, 12, y, (a, b) => (hash2(a, b, 2) < 0.12 ? B.sprinkle : B.icing), 20);
    house(97, 283, 107, 291, y, { wall: B.choc, roof: B.icing, post: B.cane, floor: B.sprinkle, dir: 0 }); for (let i = 97; i <= 107; i += 2) { set(i, y + 5, 292, B.gummy); set(i, y + 5, 282, B.jelly); }
    set(99, y + 1, 284, B.cake); set(105, y + 1, 284, B.stove); for (const [a, b] of [[-8, 6], [8, 6], [-6, -9], [9, -4]]) { box(x + a, y + 1, z + b, x + a, y + 4, z + b, B.cane); set(x + a, y + 5, z + b, B.lamp); }
    S.npc.toffee = [104.5, y + 1, 296.5, 0]; S.candy = [x + 0.5, y + 1, z + 8];
    // jelly parkour up to a cake tower
    let px = 84, pz = 300, py = surf(84, 300); for (let i = 0; i < 9; i++) { const by = py + 1 + i * 2; box(px, by, pz, px + 1, by, pz + 1, i % 3 === 2 ? B.jelly : [B.wool_pink, B.wool_cyan, B.wool_yellow][i % 3]); px += [3, 1, -3, -2, 3, 3, 0, -3, -2][i]; pz += [1, 3, 2, -3, -3, 2, 4, 1, -3][i]; } S.tower = [px + 1, py + 20, pz + 1]; box(px - 1, py + 19, pz - 1, px + 2, py + 19, pz + 2, B.icing); set(px + 2, py + 20, pz + 2, B.chest); S.towerChest = [px + 2.5, py + 20, pz + 2.5]; }

  // ------------------------------------------------------------ Cloud Castle and its wind lift
  { const cx = 318, cz = 314, y = 56;
    for (let a = -24; a <= 24; a++) for (let b = -24; b <= 24; b++) { const d = dist2(a, b, 0, 0) + hash2(a >> 2, b >> 2, 6) * 3; if (d < 22) { for (let k = 0; k <= Math.min(5, (22 - d) * 0.6); k++) set(cx + a, y - k, cz + b, B.cloud); set(cx + a, y, cz + b, d < 13 ? (((a >> 1) + (b >> 1)) & 1 ? B.marble : B.wool_purple) : B.cloud); } }
    for (const [a, b] of [[-14, -8], [14, -8], [-10, 13], [10, 13]]) { for (let k = 1; k <= 9; k++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) < 4 && (Math.abs(i) === 2 || Math.abs(j) === 2 || k === 9)) set(cx + a + i, y + k, cz + b + j, k === 5 && !(i * j) ? B.glass : B.marble); for (let k = 0; k < 4; k++) for (let i = -3 + k; i <= 3 - k; i++) for (let j = -3 + k; j <= 3 - k; j++) set(cx + a + i, y + 10 + k, cz + b + j, B.roof_purple); set(cx + a, y + 14, cz + b, B.lamp); }
    box(cx - 2, y + 1, cz + 11, cx + 2, y + 1, cz + 14, B.gold); box(cx - 1, y + 2, cz + 13, cx + 1, y + 5, cz + 14, B.wool_purple); set(cx, y + 6, cz + 14, B.heart); S.throne = [cx + 0.5, y + 2, cz + 11.5]; S.arena = [cx + 0.5, y + 1, cz + 0.5];
    const lx = 288, lz = 280; for (let i = 0; i <= 34; i++) { const t = i / 34, x = Math.round(lx + 2 + (cx - 12 - lx) * t), z = Math.round(lz + 2 + (cz - 12 - lz) * t), yy = y - Math.round(3 * t * (1 - t)); for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++) if (!w.get(x + a, yy, z + b)) set(x + a, yy, z + b, i % 5 === 2 ? B.rainbow : B.cloud); }
    const ly = Math.max(SEA + 2, surf(lx, lz)); disc(lx, lz, 5, ly, (a, b) => (dist2(a, b, lx, lz) < 3 ? B.cloud : B.marble), 40); for (const [a, b] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) lamp(lx + a, lz + b, ly); S.lift = [lx + 0.5, ly + 1, lz + 0.5, y + 5]; }
  S.spawn = [192.5, G + 1, 208.5];
}
Math.pow4 = (t) => t * t * t * t;
