// Real two-device check over the public brokers. Run: node tests/online-check.mjs (about 12 seconds)
import assert from 'node:assert/strict';
import { Net, newCode } from '../src/net.js';
setTimeout(() => { console.error('FAIL: time limit'); process.exit(1); }, 30000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), code = 'TEST-' + newCode(), mk = (id) => new Net(id, () => ({ who: id }));
const a = mk('a1'), b = mk('b2'), c = mk('c3'), x = mk('x9'), got = []; let full = false; a.on('msg', (k, d) => got.push([k, d])); c.on('status', (s) => { if (s === 'full') full = true; });
try {
  await Promise.all([a.join(code), b.join(code), x.join(code + '1')]); await wait(5000); assert.equal(a.peer?.id, 'b2'); assert.equal(b.peer?.id, 'a1'); assert.equal(x.peer, null); b.post('hello', { n: 5 }); await wait(1200); assert.deepEqual(got, [['hello', { n: 5 }]]);
  await c.join(code); await wait(4000); assert.equal(full, true); assert.equal(c.peer, null); console.log('PASS, relay round trip', Math.round(a.rtt), 'ms'); process.exit(0);
} catch (e) { console.error('FAIL', e.message); process.exit(1); }
