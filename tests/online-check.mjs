// Real check over the public relays, without the direct link (as on a strict phone network). Run: node tests/online-check.mjs (about 20 seconds)
import assert from 'node:assert/strict';
import { Net, newCode } from '../src/net.js';
setTimeout(() => { console.error('FAIL: time limit'); process.exit(1); }, 45000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(20); return Math.round(Date.now() - t); }, site = 'test-' + newCode(), mk = (id, who) => new Net(id, () => ({ who }), site);
const a = mk('a1', 'wolfie'), b = mk('b2', 'kitty'), c = mk('c3', 'kitty'), got = [], late = []; a.on('msg', (k, d) => { if (k === 'st') late.push(performance.now() - d); else got.push(d); }); b.on('code', (x) => b.join(x)); a.on('asked', (o) => a.accept(o.id));
try {
  await Promise.all([a.lobby(true), b.lobby(true)]); await a.join('A-' + newCode()); await b.join('B-' + newCode()); const see = await until(() => b.near.has('a1'), 9000); assert.ok(b.near.has('a1'), 'sees the friend in the lobby'); b.ask('a1'); const met = await until(() => a.online && b.online, 9000); assert.ok(a.online && b.online, 'together after a yes'); assert.equal(a.code, b.code);
  await wait(2500); late.length = 0; const T = 8, t = setInterval(() => b.post('st', performance.now(), 'fast'), 16), important = 20; for (let i = 0; i < important; i++) setTimeout(() => b.post('bk', i), i * 350); await wait(T * 1000); clearInterval(t); await wait(1500); late.sort((x, y) => x - y);
  console.log(`relays a ${a.ups} b ${b.ups}, saw friend ${see} ms, met ${met} ms, positions ${(late.length / T).toFixed(1)}/s, age ${Math.round(late[late.length >> 1])} ms (95%: ${Math.round(late[(late.length * 0.95) | 0])}), important ${got.length}/${important}, answer ${Math.round(a.rtt)} ms, quickest ${a.best().map((r) => r.b.u.split('/')[2].split(':')[0] + ' ' + Math.round(r.ms)).join(', ')}`);
  assert.equal(got.length, important); assert.ok(late.length / T > 8, 'enough positions'); await c.join(a.code); await until(() => c.mode === 'full', 6000); assert.equal(c.mode, 'full'); console.log('PASS'); process.exit(0);
} catch (e) { console.error('FAIL', e.message); process.exit(1); }
