import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');

test('offline list has every game file, and every listed file exists', () => {
  const list = new Function('self', 'location', read('sw.js') + '\nreturn FILES;')({ addEventListener() {} }, {});
  for (const f of readdirSync(new URL('src/', root))) assert.ok(list.includes('src/' + f), 'sw.js misses src/' + f);
  for (const f of list) assert.ok(existsSync(new URL(f, root)), f + ' does not exist');
});
test('page and manifest only point at files that exist, by relative path', () => {
  const m = JSON.parse(read('manifest.webmanifest')), refs = [...read('index.html').matchAll(/(?:href|src)="([^"]+)"/g)].map((x) => x[1]).concat(m.icons.map((i) => i.src));
  for (const r of refs) { assert.ok(!r.startsWith('/') && !r.startsWith('http'), r); assert.ok(existsSync(new URL(r, root)), r); }
});
