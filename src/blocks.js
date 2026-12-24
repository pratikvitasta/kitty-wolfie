// Block definitions and their procedurally painted 16x16 textures.
import * as THREE from '../vendor/three.module.min.js';
import { rng, strSeed } from './util.js';

export const T = 16;
const tiles = [];            // { name, data }
const tileIx = new Map();

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function tile(name, fn) {
  const data = new Uint8Array(T * T * 4);
  const r = rng(strSeed(name));
  const px = (x, y, c, a = 255) => {
    x = ((x % T) + T) % T; y = ((y % T) + T) % T;
    const i = ((T - 1 - y) * T + x) * 4;       // y = 0 is the top row
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = a;
  };
  const get = (x, y) => { const i = ((T - 1 - y) * T + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const fill = (c, v = 0.06) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(c, 1 - v + r() * v * 2)); };
  const rect = (x, y, w, h, c, v = 0) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, v ? shade(c, 1 - v + r() * v * 2) : c); };
  const specks = (n, c, v = 0.05) => { for (let i = 0; i < n; i++) px((r() * T) | 0, (r() * T) | 0, shade(c, 1 - v + r() * v * 2)); };
  const blobs = (n, c, s = 2) => { for (let i = 0; i < n; i++) { const x = (r() * T) | 0, y = (r() * T) | 0; rect(x, y, 1 + ((r() * s) | 0), 1 + ((r() * s) | 0), shade(c, 0.95 + r() * 0.1)); } };
  const art = (rows, pal, ox = 0, oy = 0) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) px(ox + x, oy + y, pal[ch]); }));
  fn({ px, get, fill, rect, specks, blobs, art, r });
  tileIx.set(name, tiles.length);
  tiles.push({ name, data });
}

// --- natural ---
const GRASS = hex(0x7ccf5f), GRASS2 = hex(0x68bd52), DIRT = hex(0xa8764f);
const topOver = (name, topC, topC2, base, depth = 4) => tile(name, ({ fill, px, r, specks }) => {
  fill(base, 0.07); specks(18, shade(base, 0.84));
  for (let x = 0; x < T; x++) { const d = depth - 1 + ((r() * 3) | 0); for (let y = 0; y < d; y++) px(x, y, r() < 0.35 ? topC2 : topC); }
});
const speckled = (name, c, c2, n = 40, v = 0.045) => tile(name, ({ fill, specks }) => { fill(c, v); specks(n, c2); });
speckled('grass', GRASS, GRASS2, 60); topOver('grass_side', GRASS, GRASS2, DIRT);
speckled('dirt', DIRT, shade(DIRT, 0.84), 34);
tile('stone', ({ fill, blobs, specks }) => { fill(hex(0x9a9db0), 0.035); blobs(9, hex(0x8b8ea3), 4); specks(12, hex(0xadb0c2)); });
speckled('sand', hex(0xf6e2a8), hex(0xe9d08e), 34, 0.03);
tile('snow', ({ fill, specks }) => { fill(hex(0xf4f9ff), 0.015); specks(16, hex(0xdfeafb)); });
topOver('snow_side', hex(0xf8fbff), hex(0xe4eefc), DIRT, 5);
tile('ice', ({ fill, px }) => { fill(hex(0xa5dcfa), 0.025); for (let i = 0; i < 9; i++) { px(2 + i, 11 - i, hex(0xdaf3ff)); px(5 + i, 14 - i, hex(0xc4eafd)); } });
const cobble = (name, a, b, m) => tile(name, ({ fill, rect, r }) => {
  fill(m, 0.05); const rows = [[0, 5], [5, 6], [11, 5]];
  rows.forEach(([y, h], ri) => { let x = ri * 3; while (x < T + ri * 3) { const w = 4 + ((r() * 3) | 0); rect(x, y, w - 1, h - 1, r() < 0.5 ? a : b, 0.04); rect(x, y, w - 2, 1, shade(a, 1.1)); x += w; } });
});
cobble('cobble', hex(0xa7a9ba), hex(0x969aac), hex(0x73768a));
cobble('mossy', hex(0x9bab92), hex(0x7fb06a), hex(0x66715f));
tile('path', ({ fill, blobs, specks }) => { fill(hex(0xdcbf8f), 0.04); blobs(12, hex(0xcaa872), 3); specks(12, hex(0xefd9b0)); });
const bark = (name, a, b) => tile(name, ({ px, r }) => { for (let x = 0; x < T; x++) { const c = r() < 0.45 ? b : a; for (let y = 0; y < T; y++) px(x, y, shade(r() < 0.12 ? b : c, 0.95 + r() * 0.1)); } });
const ring = (name, a, b) => tile(name, ({ px, r }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; px(x, y, shade(d >= 7 ? b : d % 2 ? a : mixc(a, b, 0.35), 0.96 + r() * 0.08)); } });
bark('oak', hex(0x9a6b43), hex(0x7f5535)); ring('oak_top', hex(0xd6a872), hex(0x8b5f3b));
bark('dark', hex(0x6b4a3a), hex(0x543a30)); ring('dark_top', hex(0xb98a62), hex(0x5d4033));
bark('cherry', hex(0x7b4a52), hex(0x633842)); ring('cherry_top', hex(0xf0b8b8), hex(0x6d3f49));
tile('birch', ({ fill, rect, r }) => { fill(hex(0xf3efe6), 0.02); for (let i = 0; i < 8; i++) rect((r() * 14) | 0, (r() * 16) | 0, 2 + ((r() * 3) | 0), 1, hex(0x4d4650)); });
const leaves = (name, a, b, hi) => tile(name, ({ fill, blobs, specks }) => { fill(a, 0.07); blobs(16, b, 2); specks(22, hi); });
leaves('leaf', hex(0x5fb84f), hex(0x4b9f43), hex(0x86d768));
leaves('leaf_birch', hex(0x9fce58), hex(0x84b848), hex(0xc3e67c));
leaves('leaf_autumn', hex(0xf39a4a), hex(0xdd7a37), hex(0xffc56e));
leaves('leaf_pine', hex(0x3f8f6a), hex(0x317658), hex(0x5cae83));
leaves('leaf_jungle', hex(0x3faa4a), hex(0x2f8c40), hex(0x74cf5b));
leaves('leaf_cherry', hex(0xffb3d1), hex(0xf793bd), hex(0xffd9e8));
leaves('leaf_purple', hex(0x9a7be0), hex(0x7f60c9), hex(0xc0a6f5));
tile('basalt', ({ fill, blobs, specks }) => { fill(hex(0x4d4557), 0.06); blobs(10, hex(0x3f3849), 3); specks(8, hex(0x635a70)); });
tile('ash', ({ fill, specks }) => { fill(hex(0x6d6277), 0.05); specks(30, hex(0x584e63)); specks(8, hex(0x8b7f96)); });
tile('magma', ({ fill, px, r }) => { fill(hex(0x4a3340), 0.08); let x = 3, y = 0; for (let k = 0; k < 3; k++) { x = 2 + k * 5; y = 0; while (y < T) { px(x, y, hex(0xff9a3c)); px(x + 1, y, hex(0xffd15c)); if (r() < 0.6) x += r() < 0.5 ? 1 : -1; y++; } } });
tile('lava', ({ px, r }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const q = r(); px(x, y, q < 0.2 ? hex(0xffe27a) : q < 0.6 ? hex(0xff9d3b) : hex(0xf9712b)); } });
speckled('sandstone', hex(0xeccf90), hex(0xdcb975), 30, 0.03);
tile('mesa', ({ px, r }) => { const c = [0xe09a62, 0xd98b56, 0xe8ad76, 0xcf7c4e]; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(hex(c[(y >> 2) & 3]), 0.96 + r() * 0.08)); });
speckled('jungle_top', hex(0x5fc152), hex(0x49a844), 70); topOver('jungle_side', hex(0x5fc152), hex(0x49a844), hex(0x946445));
// candy
speckled('icing', hex(0xffb9da), hex(0xff9fcb), 40, 0.02);
tile('icing_side', ({ fill, px, r, specks }) => { fill(hex(0x8a5638), 0.05); specks(16, hex(0x9d6a49)); for (let x = 0; x < T; x++) { const d = 4 + ((x >> 1) % 3) * 2 + ((r() * 2) | 0); for (let y = 0; y < d; y++) px(x, y, hex(y === d - 1 ? 0xff95c6 : 0xffb9da)); } });
tile('choc', ({ fill, rect }) => { fill(hex(0x8a5638), 0.04); rect(0, 7, 16, 1, hex(0x74452b)); rect(7, 0, 1, 16, hex(0x74452b)); rect(1, 1, 5, 1, hex(0xa66e4b)); rect(9, 9, 5, 1, hex(0xa66e4b)); });
tile('cane', ({ px }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, ((x + y) >> 2) & 1 ? hex(0xfff4f6) : hex(0xff5b78)); });
tile('sprinkle', ({ fill, rect, r }) => { fill(hex(0xfff3e2), 0.015); const c = [0xff6fa5, 0x6cc9ff, 0xffd34f, 0x86dc7b, 0xb58cff]; for (let i = 0; i < 14; i++) { const v = r() < 0.5; rect((r() * 14) | 0, (r() * 14) | 0, v ? 1 : 3, v ? 3 : 1, hex(c[i % 5])); } });
// building
const planks = (name, a, b) => tile(name, ({ fill, rect, r }) => { fill(a, 0.03); for (let y = 0; y < 4; y++) { rect(0, y * 4 + 3, 16, 1, b); rect((((r() * 3) | 0) * 5 + y * 6) % 16, y * 4, 1, 3, b); } });
planks('planks', hex(0xd9aa72), hex(0xb7844f)); planks('planks_dark', hex(0x7a5643), hex(0x5d3f31));
planks('planks_pink', hex(0xffc2d9), hex(0xf09bbd)); planks('planks_white', hex(0xfbf5ee), hex(0xdcd2c8)); planks('planks_blue', hex(0x8fb0f0), hex(0x6d8bd0));
const bricks = (name, a, m) => tile(name, ({ rect }) => { rect(0, 0, 16, 16, m, 0.03); for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) rect(x * 8 + (y & 1 ? 4 : 0), y * 4, 7, 3, a, 0.05); });
bricks('brick', hex(0xd9735e), hex(0xe9cdbb)); bricks('stone_brick', hex(0xa9abbf), hex(0x84879c)); bricks('basalt_brick', hex(0x5b5168), hex(0x3c3548));
const roof = (name, a) => tile(name, ({ rect, px }) => { rect(0, 0, 16, 16, a, 0.03); for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { px(x, y * 4 + 3, shade(a, 0.78)); if ((x + (y & 1) * 2) % 4 === 0) { px(x, y * 4 + 2, shade(a, 0.84)); px(x, y * 4 + 1, shade(a, 0.9)); } px(x, y * 4, shade(a, 1.08)); } });
roof('roof_pink', hex(0xff86ad)); roof('roof_blue', hex(0x6f86ea)); roof('roof_red', hex(0xe8655c)); roof('roof_teal', hex(0x4fbfae)); roof('roof_purple', hex(0xa77be0));
tile('glass', ({ px, art }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (x === 0 || y === 0 || x === 15 || y === 15) px(x, y, hex(0xe6f7ff)); art(['..w.', '.w..', 'w...'], { w: hex(0xffffff) }, 3, 3); art(['.w', 'w.'], { w: hex(0xffffff) }, 10, 9); });
export const WOOLS = { white: 0xf8f5f4, grey: 0x9b9aa8, black: 0x35313f, brown: 0x9a6a4a, red: 0xe9545d, orange: 0xf9994b, yellow: 0xffd85a, lime: 0x9fdc5c, green: 0x4fae5d, cyan: 0x55cfd6, blue: 0x5b7cf0, purple: 0xa57af0, pink: 0xffa6c9, hot: 0xff5f9e };
for (const k in WOOLS) tile('wool_' + k, ({ fill, px, r }) => { const c = hex(WOOLS[k]); fill(c, 0.025); for (let y = 0; y < T; y += 4) for (let x = 0; x < T; x += 4) px(x + ((y >> 2) & 1) * 2, y + ((r() * 2) | 0), shade(c, 0.9)); });
tile('plain', ({ fill }) => fill([250, 250, 250], 0.02));
tile('heart', ({ fill, art }) => { fill(hex(0xffd3e4), 0.02); const p = { a: hex(0xff4f8b), h: hex(0xffffff), d: hex(0xe03573) }; art(['..aa...aa..', '.ahha.aaaa.', 'ahaaaaaaaaa', 'aaaaaaaaaaa', 'aaaaaaaaaad', '.aaaaaaaad.', '..aaaaaad..', '...aaaad...', '....aad....', '.....d.....'], p, 2, 3); });
tile('paw', ({ fill, art }) => { fill(hex(0xcfd9ff), 0.02); art(['...bb..bb...', '...bb..bb...', 'bb.bb..bb.bb', 'bb........bb', '....bbbb....', '...bbbbbb...', '..bbbbbbbb..', '..bbbbbbbb..', '...bb..bb...'], { b: hex(0x4b5fd6) }, 2, 3); });
tile('lamp', ({ fill, rect }) => { fill(hex(0xffe9a6), 0.02); rect(0, 0, 16, 1, hex(0xc99a52)); rect(0, 15, 16, 1, hex(0xc99a52)); rect(0, 0, 1, 16, hex(0xc99a52)); rect(15, 0, 1, 16, hex(0xc99a52)); rect(5, 5, 6, 6, hex(0xffffff)); });
tile('crystal', ({ fill, rect, px }) => { fill(hex(0x8ff0ff), 0.04); for (let i = 0; i < 16; i++) { px(i, (i * 2) % 16, hex(0xd8fbff)); px(i, (i + 7) % 16, hex(0x63d3f2)); } rect(4, 3, 2, 5, hex(0xffffff)); });
tile('crystal_p', ({ fill, rect, px }) => { fill(hex(0xd39bff), 0.04); for (let i = 0; i < 16; i++) { px(i, (i * 2) % 16, hex(0xf0dcff)); px(i, (i + 7) % 16, hex(0xb070ee)); } rect(9, 5, 2, 5, hex(0xffffff)); });
tile('gold', ({ fill, rect }) => { fill(hex(0xffd354), 0.03); rect(1, 1, 14, 1, hex(0xfff0a8)); rect(1, 1, 1, 14, hex(0xfff0a8)); rect(1, 14, 14, 1, hex(0xe0a22e)); rect(14, 1, 1, 14, hex(0xe0a22e)); });
tile('marble', ({ fill, px, r }) => { fill(hex(0xf7f4fb), 0.012); let y = 3; for (let x = 0; x < T; x++) { px(x, y, hex(0xddd6ea)); px(x, y + 8, hex(0xe6e0f0)); if (r() < 0.5) y++; } });
tile('cloud', ({ fill, specks }) => { fill(hex(0xffffff), 0.008); specks(18, hex(0xeef3ff)); });
tile('rainbow', ({ px }) => { const c = [0xff7a8a, 0xffb066, 0xffe26b, 0x8fe07a, 0x74c7ff, 0xa58bff, 0xff8fd0, 0xff7a8a]; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, hex(c[y >> 1])); });
tile('jelly', ({ fill, rect }) => { fill(hex(0x8ff0b2), 0.02); rect(3, 3, 10, 10, hex(0x6fdc98)); rect(4, 4, 3, 2, hex(0xe0ffe9)); });
tile('hay', ({ px, r }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(hex(y === 4 || y === 11 ? 0xd8574f : r() < 0.4 ? 0xe5bb4b : 0xf5d267), 1)); });
tile('books', ({ rect, r }) => { rect(0, 0, 16, 16, hex(0xb7844f), 0.04); const c = [0xe9545d, 0x5b7cf0, 0x4fae5d, 0xffd85a, 0xa57af0, 0xff8fb8]; for (const y of [1, 9]) { let x = 1; while (x < 15) { const w = 1 + ((r() * 2) | 0), h = 4 + ((r() * 3) | 0); rect(x, y + 6 - h, Math.min(w, 15 - x), h, hex(c[(r() * 6) | 0])); x += w; } } });
tile('pumpkin', ({ px, r }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(hex(x % 5 === 0 ? 0xdf7a26 : 0xf79638), 0.97 + r() * 0.06)); });
tile('pumpkin_face', ({ px, r, art }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(hex(x % 5 === 0 ? 0xdf7a26 : 0xf79638), 0.97 + r() * 0.06)); art(['.yy......yy.', 'yyyy....yyyy', 'yyyy....yyyy', '............', '.....yy.....', 'y..........y', 'yyy.yyyy.yyy', '.yyyyyyyyyy.', '...yy..yy...'], { y: hex(0xfff08a) }, 2, 4); });
tile('bone', ({ fill, specks }) => { fill(hex(0xf5efdd), 0.015); specks(14, hex(0xded5bd)); });
tile('coral', ({ fill, specks }) => { fill(hex(0xff8fa3), 0.05); specks(40, hex(0xffc0c8)); });
tile('coral_o', ({ fill, specks }) => { fill(hex(0xffa55c), 0.05); specks(40, hex(0xffd19a)); });
tile('coral_b', ({ fill, specks }) => { fill(hex(0x6fa8ff), 0.05); specks(40, hex(0xb0d0ff)); });
tile('farm', ({ px, r }) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(x, y, shade(hex((y & 3) < 2 ? 0x8a5a3c : 0x744830), 0.95 + r() * 0.1)); });
tile('boulder', ({ fill, px, blobs }) => { fill(hex(0xb59a86), 0.05); blobs(8, hex(0xa58874), 4); const c = hex(0x5d4638); [[7, 0], [7, 1], [6, 2], [7, 3], [8, 4], [8, 5], [7, 6], [7, 7], [6, 8], [5, 9], [4, 10], [4, 11], [3, 12], [8, 8], [9, 9], [10, 10], [11, 10], [12, 11], [13, 12], [9, 5], [10, 4], [11, 4], [12, 3], [5, 7], [4, 6], [3, 6], [7, 9], [7, 10], [8, 11], [8, 12], [8, 13], [9, 14]].forEach(([x, y]) => px(x, y, c)); });
tile('magic_ice', ({ fill, px, art }) => { fill(hex(0x86c9ff), 0.03); for (let i = 0; i < 16; i++) px(i, 15 - i, hex(0xc6e9ff)); art(['..w..', 'w.w.w', '.www.', 'w.w.w', '..w..'], { w: hex(0xffffff) }, 6, 5); });
tile('dance', ({ rect }) => { rect(0, 0, 16, 16, hex(0xfafafa)); rect(0, 0, 16, 1, hex(0xc9c4da)); rect(0, 0, 1, 16, hex(0xc9c4da)); rect(3, 3, 10, 10, hex(0xffffff)); });
tile('gummy', ({ fill, rect }) => { fill(hex(0xff7d8f), 0.02); rect(2, 2, 4, 2, hex(0xffc2ca)); rect(10, 10, 3, 3, hex(0xf2607a)); });

// --- plants (cut-out) ---
const stem = hex(0x4fa348), stem2 = hex(0x6cc257);
const flower = (name, rows, pal) => tile(name, ({ art, px }) => { for (let y = 8; y < 16; y++) px(7, y, y & 1 ? stem : stem2); px(6, 12, stem2); px(5, 11, stem2); px(8, 13, stem); px(9, 12, stem2); art(rows, pal, 4, 2); });
tile('p_grass', ({ px, r }) => { for (let i = 0; i < 9; i++) { let x = 1 + i * 1.7; const h = 6 + ((r() * 7) | 0), l = r() - 0.5; for (let y = 0; y < h; y++) px(Math.round(x + l * y * 0.4), 15 - y, y > h - 3 ? hex(0xa4e57e) : y & 1 ? GRASS : GRASS2); } });
tile('p_fern', ({ px }) => { for (let y = 3; y < 16; y++) { px(7, y, hex(0x3b9444)); const w = Math.min(6, y - 2) * (y & 1 ? 1 : 0); for (let i = 1; i <= w; i++) { px(7 - i, y - (i >> 1), hex(0x5fc152)); px(7 + i, y - (i >> 1), hex(0x4cb148)); } } });
flower('p_red', ['.rrr..', 'rrrrr.', 'rryrr.', 'rrrrr.', '.rrr..'], { r: hex(0xf2525f), y: hex(0xffd85a) });
flower('p_yellow', ['.y.y..', 'yyyyy.', '.yoy..', 'yyyyy.', '.y.y..'], { y: hex(0xffdf5c), o: hex(0xf59a3a) });
flower('p_blue', ['.bbb..', 'bbbbb.', 'bbwbb.', '.bbb..'], { b: hex(0x6f95ff), w: hex(0xffffff) });
flower('p_tulip', ['p.p.p.', 'ppppp.', 'ppppp.', 'ppppp.', '.ppp..'], { p: hex(0xff7fb5) });
flower('p_white', ['.www..', 'wwwww.', 'wwyww.', 'wwwww.', '.www..'], { w: hex(0xffffff), y: hex(0xffd85a) });
tile('p_shroom', ({ art }) => art(['...rrrrr...', '..rwrrrwr..', '.rrrrrrrrr.', '.rwrrwrrwr.', '...ccccc...', '....ccc....', '....ccc....', '....ccc....'], { r: hex(0xe9545d), w: hex(0xffffff), c: hex(0xfff0dc) }, 2, 8));
tile('p_candy', ({ art }) => art(['..ppp..', '.pwwwp.', 'pwpppwp', 'pwpwpwp', 'pwpppwp', '.pwwwp.', '..ppp..', '...s...', '...s...', '...s...', '...s...', '...s...'], { p: hex(0xff6fa5), w: hex(0xffffff), s: hex(0xfdf6ee) }, 4, 4));
tile('p_kelp', ({ px }) => { for (let y = 0; y < 16; y++) { px(7 + (y >> 2 & 1), y, hex(0x2f9c74)); px(8 + (y >> 2 & 1), y, hex(0x47bd8b)); if (y % 4 === 1) { px(5, y, hex(0x47bd8b)); px(6, y, hex(0x47bd8b)); px(10, y + 1, hex(0x47bd8b)); px(11, y + 1, hex(0x47bd8b)); } } });
const crop = (name, h, fruit) => tile(name, ({ px }) => { for (const x of [3, 8, 13]) for (let y = 0; y < h; y++) { px(x, 15 - y, stem); if (y & 1) { px(x - 1, 15 - y, stem2); px(x + 1, 14 - y, stem2); } } if (fruit) for (const [x, y] of [[2, 10], [5, 12], [7, 9], [10, 11], [12, 9], [14, 12]]) { px(x, y, fruit); px(x, y + 1, fruit); px(x + 1, y, shade(fruit, 1.15)); px(x, y - 1, hex(0x8ee06a)); } });
crop('p_crop0', 3); crop('p_crop1', 6); crop('p_berry', 9, hex(0xf2405a)); crop('p_carrot', 9, hex(0xff9538));
tile('p_vine', ({ px, r }) => { for (let x = 1; x < 16; x += 3) { const h = 8 + ((r() * 8) | 0); for (let y = 0; y < h; y++) { px(x, y, stem); if (r() < 0.5) px(x + 1, y, stem2); } } });

// ---------------------------------------------------------------- blocks
export const B = {};          // name -> id
export const DEF = [];        // id -> def
export const SOLID = new Uint8Array(256);   // collision height in 1/16 (0 = walk through)
export const OPAQUE = new Uint8Array(256);  // hides neighbours
export const LIGHT = new Uint8Array(256);   // light strength
export const KIND = new Uint8Array(256);    // 0 air, 1 cube, 2 cross plant, 3 model, 4 water, 5 glass-like cube
export const LEAFY = new Uint8Array(256);
let next = 0;

function def(name, o) {
  const id = o.id ?? next; next = Math.max(next, id + 1);
  B[name] = id;
  const tl = o.t ? (Array.isArray(o.t) ? o.t : [o.t, o.t, o.t]) : null;
  const d = { id, name, label: o.label || name, cat: o.cat, tex: tl && tl.map((n) => tileIx.get(n)), glow: o.glow || 0, boxes: o.boxes, sway: o.sway || 0, rot: 0, base: id, hidden: !o.cat, bounce: o.bounce };
  DEF[id] = d;
  KIND[id] = o.kind ?? 1;
  SOLID[id] = o.h ?? (KIND[id] === 1 || KIND[id] === 5 ? 16 : 0);
  OPAQUE[id] = KIND[id] === 1 ? 1 : 0;
  LIGHT[id] = o.light || 0;
  LEAFY[id] = o.leafy ? 1 : 0;
  return id;
}
const cube = (name, t, label, cat, o = {}) => def(name, { t, label, cat, ...o });
def('air', { kind: 0 });
cube('grass', ['grass', 'grass_side', 'dirt'], 'Grass', 'Nature'); cube('dirt', 'dirt', 'Dirt', 'Nature'); cube('stone', 'stone', 'Stone', 'Nature'); cube('sand', 'sand', 'Sand', 'Nature');
def('water', { kind: 4 });
cube('snow', ['snow', 'snow_side', 'dirt'], 'Snow', 'Nature'); cube('ice', 'ice', 'Ice', 'Nature'); cube('cobble', 'cobble', 'Cobblestone', 'Build'); cube('mossy', 'mossy', 'Mossy stone', 'Build'); cube('path', 'path', 'Path', 'Nature');
cube('oak', ['oak_top', 'oak', 'oak_top'], 'Oak log', 'Nature'); cube('dark', ['dark_top', 'dark', 'dark_top'], 'Pine log', 'Nature'); cube('cherry', ['cherry_top', 'cherry', 'cherry_top'], 'Cherry log', 'Nature'); cube('birch', ['oak_top', 'birch', 'oak_top'], 'Birch log', 'Nature');
cube('leaf', 'leaf', 'Oak leaves', 'Nature', { leafy: 1 }); cube('leaf_birch', 'leaf_birch', 'Birch leaves', 'Nature', { leafy: 1 }); cube('leaf_autumn', 'leaf_autumn', 'Autumn leaves', 'Nature', { leafy: 1 }); cube('leaf_pine', 'leaf_pine', 'Pine leaves', 'Nature', { leafy: 1 });
cube('leaf_jungle', 'leaf_jungle', 'Jungle leaves', 'Nature', { leafy: 1 }); cube('leaf_cherry', 'leaf_cherry', 'Cherry blossom', 'Nature', { leafy: 1 }); cube('leaf_purple', 'leaf_purple', 'Magic leaves', 'Nature', { leafy: 1 });
cube('basalt', 'basalt', 'Basalt', 'Nature'); cube('ash', 'ash', 'Ash', 'Nature'); cube('magma', 'magma', 'Magma', 'Glow', { glow: 0.5, light: 4 }); def('lava', { t: 'lava', kind: 1, glow: 1, light: 7, h: 0 });
cube('sandstone', 'sandstone', 'Sandstone', 'Build'); cube('mesa', 'mesa', 'Canyon rock', 'Nature'); cube('jungle', ['jungle_top', 'jungle_side', 'dirt'], 'Jungle grass', 'Nature');
cube('icing', ['icing', 'icing_side', 'choc'], 'Pink icing', 'Candy'); cube('choc', 'choc', 'Chocolate', 'Candy'); cube('cane', 'cane', 'Candy cane', 'Candy'); cube('sprinkle', 'sprinkle', 'Sprinkles', 'Candy'); cube('gummy', 'gummy', 'Gummy', 'Candy');
cube('planks', 'planks', 'Oak planks', 'Build'); cube('planks_dark', 'planks_dark', 'Dark planks', 'Build'); cube('planks_pink', 'planks_pink', 'Pink planks', 'Build'); cube('planks_white', 'planks_white', 'White planks', 'Build'); cube('planks_blue', 'planks_blue', 'Blue planks', 'Build');
cube('brick', 'brick', 'Brick', 'Build'); cube('stone_brick', 'stone_brick', 'Stone brick', 'Build'); cube('basalt_brick', 'basalt_brick', 'Dark brick', 'Build');
cube('roof_pink', 'roof_pink', 'Pink roof', 'Build'); cube('roof_blue', 'roof_blue', 'Blue roof', 'Build'); cube('roof_red', 'roof_red', 'Red roof', 'Build'); cube('roof_teal', 'roof_teal', 'Teal roof', 'Build'); cube('roof_purple', 'roof_purple', 'Purple roof', 'Build');
def('glass', { t: 'glass', label: 'Glass', cat: 'Build', kind: 5 });
for (const k in WOOLS) cube('wool_' + k, 'wool_' + k, k === 'hot' ? 'Hot pink wool' : k[0].toUpperCase() + k.slice(1) + ' wool', 'Colour');
cube('heart', 'heart', 'Heart block', 'Glow', { glow: 0.35, light: 4 }); cube('paw', 'paw', 'Paw block', 'Glow', { glow: 0.25, light: 3 }); cube('lamp', 'lamp', 'Lamp', 'Glow', { glow: 0.9, light: 8 });
cube('crystal', 'crystal', 'Blue crystal', 'Glow', { glow: 0.55, light: 5 }); cube('crystal_p', 'crystal_p', 'Purple crystal', 'Glow', { glow: 0.55, light: 5 }); cube('gold', 'gold', 'Gold', 'Build'); cube('marble', 'marble', 'Marble', 'Build');
cube('cloud', 'cloud', 'Cloud', 'Candy', { bounce: 6 }); cube('rainbow', 'rainbow', 'Rainbow', 'Colour'); cube('jelly', 'jelly', 'Bouncy jelly', 'Candy', { bounce: 17 });
cube('hay', 'hay', 'Hay', 'Nature'); cube('books', ['planks', 'books', 'planks'], 'Bookshelf', 'Home'); cube('pumpkin', 'pumpkin', 'Pumpkin', 'Nature'); cube('jack', ['pumpkin', 'pumpkin_face', 'pumpkin'], 'Pumpkin lamp', 'Glow', { glow: 0.35, light: 6 });
cube('bone', 'bone', 'Bone', 'Nature'); cube('coral', 'coral', 'Pink coral', 'Nature'); cube('coral_o', 'coral_o', 'Orange coral', 'Nature'); cube('coral_b', 'coral_b', 'Blue coral', 'Nature'); cube('farm', ['farm', 'dirt', 'dirt'], 'Farm soil', 'Nature');
def('boulder', { t: 'boulder' }); def('magic_ice', { t: 'magic_ice', glow: 0.25, light: 3 }); cube('dance', 'dance', 'Dance tile', 'Glow', { glow: 0.45, light: 3 });
const plant = (name, t, label, o = {}) => def(name, { t, label, cat: o.hide ? undefined : 'Plants', kind: 2, sway: 1, ...o });
plant('p_grass', 'p_grass', 'Tall grass'); plant('p_fern', 'p_fern', 'Fern'); plant('p_red', 'p_red', 'Poppy'); plant('p_yellow', 'p_yellow', 'Daffodil'); plant('p_blue', 'p_blue', 'Bluebell'); plant('p_tulip', 'p_tulip', 'Pink tulip'); plant('p_white', 'p_white', 'Daisy');
plant('p_shroom', 'p_shroom', 'Mushroom', { sway: 0 }); plant('p_candy', 'p_candy', 'Lollipop', { sway: 0 }); plant('p_kelp', 'p_kelp', 'Kelp', { hide: 1 }); plant('p_crop0', 'p_crop0', 'Sprout', { hide: 1 }); plant('p_crop1', 'p_crop1', 'Growing plant', { hide: 1 }); plant('p_berry', 'p_berry', 'Strawberries'); plant('p_carrot', 'p_carrot', 'Carrots');

// Furniture: boxes [x0,y0,z0,x1,y1,z1, tint, tile?, glow?] in 1/16, facing +z.
function model(name, label, h, boxes, o = {}) {
  const make = (r, id) => {
    const bx = boxes.map(([a, b, c, d, e, f, tint, tl, gl]) => {
      let p = [a, b, c, d, e, f];
      for (let i = 0; i < r; i++) p = [p[2], p[1], 16 - p[3], p[5], p[4], 16 - p[0]];
      return { p, tint, tile: tileIx.get(tl || 'plain'), glow: gl || 0 };
    });
    def(r ? name + '_' + r : name, { id, kind: 3, h, boxes: bx, label, cat: r ? undefined : o.cat || 'Home', light: o.light });
    DEF[id].rot = r; DEF[id].base = id - r; DEF[id].turns = o.rot ? 4 : 1; DEF[id].seat = o.seat; DEF[id].use = o.use; DEF[id].tex = null;
  };
  const start = next;
  for (let r = 0; r < (o.rot ? 4 : 1); r++) make(r, start + r);
}
const W = 0xb98253, W2 = 0x9a6a42;
model('chair', 'Chair', 8, [[2, 0, 2, 4, 7, 4, W2], [12, 0, 2, 14, 7, 4, W2], [2, 0, 12, 4, 7, 14, W2], [12, 0, 12, 14, 7, 14, W2], [2, 7, 2, 14, 9, 14, W], [2, 9, 2, 14, 18, 4, W], [3, 9, 5, 13, 10, 13, 0xff9cc2]], { rot: 1, seat: 0.55, use: 'sit' });
model('sofa', 'Sofa', 8, [[0, 1, 1, 16, 8, 15, 0x7d8cf5], [0, 8, 1, 16, 16, 5, 0x6c7bee], [0, 8, 5, 2, 11, 15, 0x6c7bee], [14, 8, 5, 16, 11, 15, 0x6c7bee], [3, 8, 6, 13, 9, 14, 0x9aa6ff]], { rot: 1, seat: 0.5, use: 'sit' });
model('table', 'Table', 14, [[1, 0, 1, 3, 12, 3, W2], [13, 0, 1, 15, 12, 3, W2], [1, 0, 13, 3, 12, 15, W2], [13, 0, 13, 15, 12, 15, W2], [0, 12, 0, 16, 14, 16, W]]);
model('bed_pink', 'Pink bed', 8, [[0, 0, 0, 16, 4, 16, 0xf7e3d2], [1, 4, 1, 15, 8, 16, 0xff9cc2], [2, 8, 1, 14, 10, 6, 0xffffff], [0, 0, 0, 16, 13, 1, 0xff7fb0], [6, 8.2, 9, 10, 8.6, 13, 0xffffff]], { rot: 1, seat: 0.5, use: 'sleep' });
model('bed_blue', 'Blue bed', 8, [[0, 0, 0, 16, 4, 16, 0x5d4a44], [1, 4, 1, 15, 8, 16, 0x6c7bff], [2, 8, 1, 14, 10, 6, 0xffffff], [0, 0, 0, 16, 13, 1, 0x3b3f7a], [6, 8.2, 9, 10, 8.6, 13, 0xffffff]], { rot: 1, seat: 0.5, use: 'sleep' });
model('pot', 'Flower pot', 0, [[5, 0, 5, 11, 5, 11, 0xd9735e], [7, 5, 7, 9, 10, 9, 0x5bb24f], [5, 9, 5, 11, 13, 11, 0xff7fb5], [7, 13, 7, 9, 14, 9, 0xffe07a]]);
model('cat_plush', 'Kitty plush', 0, [[4, 0, 4, 12, 6, 11, 0xfff3e6], [3, 6, 4, 13, 13, 11, 0xfff3e6], [3, 13, 6, 6, 16, 8, 0xffb0cc], [10, 13, 6, 13, 16, 8, 0xffb0cc], [5, 9, 11, 6.5, 11, 11.4, 0x2a2140], [9.5, 9, 11, 11, 11, 11.4, 0x2a2140], [7.3, 8, 11, 8.7, 9, 11.6, 0xff7fb0], [10, 12.5, 8, 14, 15.5, 11.5, 0xff5f9e]], { rot: 1 });
model('wolf_plush', 'Wolfie plush', 0, [[4, 0, 4, 12, 6, 11, 0x5a5f78], [3, 6, 4, 13, 13, 11, 0x5a5f78], [3, 13, 6, 6, 16.5, 8, 0x3f4358], [10, 13, 6, 13, 16.5, 8, 0x3f4358], [5, 7, 11, 11, 9.6, 13.5, 0xd8dcea], [5, 10, 11, 6.5, 11.5, 11.4, 0x8fd0ff], [9.5, 10, 11, 11, 11.5, 11.4, 0x8fd0ff], [7, 9, 13.5, 9, 10, 14, 0x2a2140]], { rot: 1 });
model('cake', 'Cake', 8, [[1, 0, 1, 15, 1, 15, 0xffffff], [2, 1, 2, 14, 5, 14, 0xf6d7a4], [2, 5, 2, 14, 8, 14, 0xffa9cb], [4, 8, 4, 6, 10, 6, 0xf2405a], [10, 8, 4, 12, 10, 6, 0xf2405a], [7, 8, 9, 9, 10, 11, 0xf2405a], [7.5, 8, 6, 8.5, 12, 7, 0xffffff], [7.5, 12, 6, 8.5, 13.5, 7, 0xffc94f, 0, 1]], { use: 'eat', light: 3 });
model('fence', 'Fence', 16, [[6, 0, 6, 10, 16, 10, 0xfffaf4], [0, 5, 7, 16, 8, 9, 0xfffaf4], [0, 11, 7, 16, 14, 9, 0xfffaf4]], { rot: 1, cat: 'Build' });
model('campfire', 'Campfire', 4, [[1, 0, 6, 15, 3, 10, W2], [6, 0, 1, 10, 3, 15, W], [4, 3, 4, 12, 7, 12, 0xff8a3a, 0, 1], [5.5, 7, 5.5, 10.5, 11, 10.5, 0xffc14d, 0, 1], [7, 11, 7, 9, 14, 9, 0xfff0a0, 0, 1]], { use: 'cook', light: 9, cat: 'Home' });
model('stove', 'Kitchen', 16, [[0, 0, 0, 16, 14, 15, 0xfdf6f2], [0, 14, 0, 16, 16, 16, 0x6b6478], [2, 3, 15, 14, 10, 15.6, 0x4a4358], [2, 11, 15, 14, 12, 16, 0xff9cc2], [4, 16, 5, 12, 20, 12, 0xe9545d], [3, 18, 8, 13, 19, 9, 0x4a4358]], { rot: 1, use: 'cook' });
model('gift', 'Present', 10, [[2, 0, 2, 14, 9, 14, 0xff6f8f], [1, 9, 1, 15, 12, 15, 0xff8aa6], [7, 0, 1.8, 9, 12.2, 14.2, 0xfff2b0], [1.8, 0, 7, 14.2, 12.2, 9, 0xfff2b0], [5, 12, 6, 11, 15, 10, 0xfff2b0]]);
model('lantern', 'Lantern', 0, [[5, 0, 5, 11, 1, 11, 0x4a4358], [5.5, 1, 5.5, 10.5, 8, 10.5, 0xffe08a, 0, 1], [5, 8, 5, 11, 9.5, 11, 0x4a4358], [7.5, 9.5, 7.5, 8.5, 12, 8.5, 0x4a4358]], { light: 9, cat: 'Glow' });
model('post', 'Lamp post', 16, [[6.5, 0, 6.5, 9.5, 16, 9.5, 0x5a4b6a]], { cat: 'Build' });
model('chest', 'Treasure chest', 12, [[1, 0, 2, 15, 8, 14, 0xb5713f], [1, 8, 2, 15, 12, 14, 0xc98450], [0.6, 7, 1.6, 15.4, 8.4, 14.4, 0xffd354], [6.5, 5, 14, 9.5, 9, 15, 0xffe99a], [0.8, 0, 6, 2.6, 12.2, 10, 0xffd354], [13.4, 0, 6, 15.2, 12.2, 10, 0xffd354]], { rot: 1, use: 'chest' });
model('rug', 'Heart rug', 1, [[0, 0, 0, 16, 1, 16, 0xffd3e4], [3, 1, 4, 7, 1.3, 9, 0xff5f9e], [9, 1, 4, 13, 1.3, 9, 0xff5f9e], [4, 1, 7, 12, 1.3, 11, 0xff5f9e], [6, 1, 11, 10, 1.3, 13, 0xff5f9e]], { rot: 1 });
model('fairy', 'Fairy lights', 0, [[0, 14, 7.7, 16, 14.4, 8.3, 0x4a4358], [2, 11, 7, 4, 14, 9, 0xff8fb8, 0, 1], [7, 10, 7, 9, 13, 9, 0xffe08a, 0, 1], [12, 11, 7, 14, 14, 9, 0x8fd0ff, 0, 1]], { rot: 1, light: 6, cat: 'Glow' });
model('table_picnic', 'Picnic mat', 1, [[0, 0, 0, 16, 0.6, 16, 0xffffff], [0, 0.6, 0, 8, 0.8, 8, 0xff7f8f], [8, 0.6, 8, 16, 0.8, 16, 0xff7f8f]], { cat: 'Home' });
model('signpost', 'Sign', 0, [[7, 0, 7, 9, 10, 9, W2], [1, 8, 7, 15, 15, 8.6, W], [3, 11, 8.6, 13, 12, 8.8, 0x5d3f31], [3, 9.6, 8.6, 10, 10.4, 8.8, 0x5d3f31]], { rot: 1 });
export const BLOCK_COUNT = next;

export const CATS = ['Build', 'Colour', 'Home', 'Glow', 'Candy', 'Nature', 'Plants'];
export const catalog = (cat) => DEF.filter((d) => d && d.cat === cat);

export function tileTexture() {
  const n = tiles.length, data = new Uint8Array(T * T * 4 * n);
  tiles.forEach((t, i) => data.set(t.data, i * T * T * 4));
  const tex = new THREE.DataArrayTexture(data, T, T, n);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// Small isometric picture of a block for menus.
const iconCache = new Map();
// Average colour of a block's top (or its sprite / model), for the map and for crumbs when it breaks.
const avgCache = new Map();
export function blockColor(id) {
  if (avgCache.has(id)) return avgCache.get(id); const d = DEF[id]; let r = 0, g = 0, b = 0, n = 0;
  if (d.boxes && KIND[id] === 3) for (const o of d.boxes) { const c = hex(o.tint); r += c[0]; g += c[1]; b += c[2]; n++; } else if (d.tex) { const s = tiles[d.tex[0]].data; for (let i = 0; i < s.length; i += 4) if (s[i + 3] > 100) { r += s[i]; g += s[i + 1]; b += s[i + 2]; n++; } }
  const v = n ? ((r / n) << 16) | ((g / n) << 8) | (b / n) : 0xffffff; avgCache.set(id, v); return v;
}
export function blockIcon(id, size = 48) {
  if (iconCache.has(id)) return iconCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const d = DEF[id];
  const tcan = (ix, f = 1) => { const t = document.createElement('canvas'); t.width = t.height = T; const q = t.getContext('2d'); const im = q.createImageData(T, T); const s = tiles[ix].data; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const a = ((T - 1 - y) * T + x) * 4, b = (y * T + x) * 4; im.data[b] = s[a] * f; im.data[b + 1] = s[a + 1] * f; im.data[b + 2] = s[a + 2] * f; im.data[b + 3] = s[a + 3]; } q.putImageData(im, 0, 0); return t; };
  const S = size, h = S / 2;
  if (KIND[id] === 2) g.drawImage(tcan(d.tex[0]), 4, 4, S - 8, S - 8);
  else if (KIND[id] === 3) {
    const P = (x, y, z) => [h + (x - z) * S * 0.026, S * 0.72 + (x + z - 16) * S * 0.013 - y * S * 0.032];
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); };
    const css = (t, f) => { const c3 = shade(hex(t), f); return `rgb(${c3})`; };
    [...d.boxes].sort((a, b) => a.p[1] + a.p[0] * 0.1 + a.p[2] * 0.1 - b.p[1] - b.p[0] * 0.1 - b.p[2] * 0.1).forEach(({ p: [a, b, e, x, y, z], tint }) => {
      poly([P(a, y, e), P(x, y, e), P(x, y, z), P(a, y, z)], css(tint, 1));
      poly([P(a, y, z), P(x, y, z), P(x, b, z), P(a, b, z)], css(tint, 0.84));
      poly([P(x, y, z), P(x, y, e), P(x, b, e), P(x, b, z)], css(tint, 0.68));
    });
  } else {
    const k = (S * 0.44) / T, q = k * 0.5;
    g.setTransform(k, q, -k, q, h, S * 0.06); g.drawImage(tcan(d.tex[0]), 0, 0);
    g.setTransform(k, q, 0, k * 1.08, h - S * 0.44, S * 0.28); g.drawImage(tcan(d.tex[1], 0.86), 0, 0);
    g.setTransform(k, -q, 0, k * 1.08, h, S * 0.5); g.drawImage(tcan(d.tex[1], 0.7), 0, 0);
  }
  const url = c.toDataURL(); iconCache.set(id, url); return url;
}
