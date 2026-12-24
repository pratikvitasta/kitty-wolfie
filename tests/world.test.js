import test from 'node:test';
import assert from 'node:assert/strict';
import { World, W, H, SEA, PLACES } from '../src/world.js';
import { B, SOLID, BLOCK_COUNT } from '../src/blocks.js';

const make = () => { const w = new World(); for (const _ of w.generate()); return w; };
const w = make();

test('block ids fit in a byte', () => assert.ok(BLOCK_COUNT < 256, String(BLOCK_COUNT)));
test('two devices generate the same island', () => {
  const b = make(); let h1 = 0, h2 = 0;
  for (let i = 0; i < w.d.length; i++) { h1 = (Math.imul(h1, 31) + w.d[i]) | 0; h2 = (Math.imul(h2, 31) + b.d[i]) | 0; }
  assert.equal(h1, h2);
});
test('named spots stand on something and have head room', () => {
  const S = w.spots, bad = [];
  const check = (n, [x, y, z]) => { x = Math.floor(x); z = Math.floor(z); y = Math.floor(y); if (!w.get(x, y - 1, z) || SOLID[w.get(x, y - 1, z)] < 8) bad.push(n + ' floats'); if (SOLID[w.get(x, y, z)] > 1) bad.push(n + ' buried in ' + w.get(x, y, z)); };
  for (const k in S.npc) check('npc.' + k, S.npc[k]);
  for (const k of ['spawn', 'kitten0', 'kitten1', 'kitten2', 'picnic', 'ice', 'iceShard', 'arena', 'lift', 'pond', 'home', 'wish', 'dance', 'chomper', 'tower']) check(k, S[k]);
  S.pirates.forEach((p, i) => check('pirate' + i, p)); S.rifts.forEach((p, i) => check('rift' + i, p)); S.babies.forEach((p, i) => check('baby' + i, p));
  assert.deepEqual(bad, []);
});
test('places sit on land above the sea', () => { for (const k in PLACES) if (k !== 'sky') { const p = PLACES[k]; assert.ok(w.surface(p.x, p.z) >= SEA, k + ' ' + w.surface(p.x, p.z)); } });
test('edits merge newest-first in any order', () => {
  const a = make(), b = make();
  a.set(100, 60, 100, B.heart, { time: 5 }); b.set(100, 60, 100, B.gold, { time: 9 }); b.set(101, 60, 100, B.lamp, { time: 2 });
  a.mergeEdits(b.dumpEdits()); b.mergeEdits(a.dumpEdits());
  assert.equal(a.get(100, 60, 100), B.gold); assert.equal(b.get(100, 60, 100), B.gold); assert.equal(a.editHash(), b.editHash());
});
