// Two or more players over pretend relays that are slow, lose messages and throttle, like the real free ones.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Net } from '../src/net.js';
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 6000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await nap(15); return !!f(); };

class Hub { // one broker: everybody subscribed to a topic gets the message
  constructor({ delay = 20, loss = 0, limit = 1e9 } = {}) { Object.assign(this, { delay, loss, limit, subs: new Set(), dropped: 0 }); }
  link(b, onData, onState) {
    const hub = this, topics = new Set(), used = [], r = { b: { ...b, r: hub.limit < 100 ? 7 : 14 }, up: false, ms: 0, tok: 0,
      sub(t) { topics.add(t); setTimeout(() => { if (!r.dead) { r.up = true; onState(); } }, hub.delay); }, unsub(t) { topics.delete(t); },
      send(t, d) { if (!r.up) return false; const now = Date.now(); while (used.length && now - used[0] > 1000) used.shift(); if (used.length >= hub.limit) { hub.dropped++; return true; } used.push(now); for (const s of hub.subs) if (Math.random() >= hub.loss) setTimeout(() => s(t, d), hub.delay); return true; },
      wake() {}, close() { r.dead = true; r.up = false; hub.subs.delete(rx); } }; const rx = (t, d) => { if (topics.has(t)) onData(d, r, t); }; hub.subs.add(rx); return r;
  }
}
const player = (hubs, id, who) => {
  const n = new Net(id, () => ({ who }), 'test'); n.log = []; let i = 0; n.makeRelay = (b) => { const h = hubs[i++ % hubs.length]; return h ? h.link(b, (d, r, t) => n.recv(d, r, t), () => n.relayState()) : { b, up: false, sub() {}, unsub() {}, send() { return false; }, wake() {}, close() {} }; };
  n.startRtc = () => {}; n.on('msg', (k, d) => n.log.push([k, d])); return n;
};
const off = (...l) => l.forEach((n) => { n.leave(); n.lobby(false); n.stop(); });

describe('online', { concurrency: true, timeout: 25000 }, () => {
test('both tap "Play online" without sharing a code: they find each other and one tap each brings them together', async () => {
  const hubs = [new Hub(), new Hub()], w = player(hubs, 'w1', 'wolfie'), k = player(hubs, 'k9', 'kitty'); w.on('code', (c) => w.join(c)); k.on('code', (c) => k.join(c)); let asked = null; w.on('asked', (a) => (asked = a));
  await w.lobby(true); await k.lobby(true); await w.join('ROOM-OF-WOLFIE'); await k.join('ROOM-OF-KITTY');
  assert.ok(await until(() => w.near.size === 1 && k.near.size === 1), 'they see each other'); assert.equal([...w.near.values()][0].who, 'kitty');
  k.ask('w1'); assert.ok(await until(() => asked), 'Wolfie is asked first'); assert.equal(k.online, false); w.accept('k9');
  assert.ok(await until(() => w.online && k.online), 'together'); assert.equal(k.code, 'ROOM-OF-WOLFIE'); off(w, k);
});
test('both tap at the same moment: still one shared room', async () => {
  const hubs = [new Hub()], a = player(hubs, 'a', 'wolfie'), b = player(hubs, 'b', 'kitty'); for (const n of [a, b]) { n.on('code', (c) => n.join(c)); await n.lobby(true); } await a.join('ROOM-AAAA'); await b.join('ROOM-BBBB'); await until(() => a.near.size && b.near.size);
  a.ask('b'); b.ask('a'); assert.ok(await until(() => a.online && b.online)); assert.equal(a.code, b.code); off(a, b);
});
test('"Not now" tells the other side and hands over nothing', async () => {
  const hubs = [new Hub()], w = player(hubs, 'w', 'wolfie'), k = player(hubs, 'k', 'kitty'); let no = 0, code = 0; k.on('declined', () => no++); k.on('code', () => code++); w.on('asked', (a) => w.decline(a.id)); await w.lobby(true); await k.lobby(true); await w.join('ROOM-W'); await until(() => k.near.size); k.ask('w'); assert.ok(await until(() => no)); assert.equal(code, 0); assert.equal(k.asked, null); off(w, k);
});
test('a copied browser tab (same id) still meets the original', async () => {
  const hubs = [new Hub()], a = player(hubs, 'same', 'wolfie'), b = player(hubs, 'same', 'kitty'); a.born -= 5000; b.born -= 5000; await a.join('ROOM-TWIN'); await b.join('ROOM-TWIN'); assert.ok(await until(() => a.online && b.online, 14000)); off(a, b);
});
test('the room code never travels readable through the shared lobby', async () => {
  const hubs = [new Hub()], a = player(hubs, 'a', 'wolfie'), b = player(hubs, 'b', 'kitty'), spy = player(hubs, 's', 'kitty'), seen = []; const lob = spy.lob.bind(spy); spy.lob = (m) => { seen.push(JSON.stringify(m)); lob(m); }; for (const n of [a, b, spy]) await n.lobby(true); b.on('code', (c) => b.join(c)); a.on('asked', (x) => a.accept(x.id)); await a.join('SECRET-ROOM-77'); await until(() => b.near.size); b.ask('a'); assert.ok(await until(() => a.online)); assert.ok(seen.length > 2); assert.ok(!seen.join().includes('SECRET')); off(a, b, spy);
});
test('important messages all arrive once, over relays that lose a third and allow 10 per second', async () => {
  const hubs = [new Hub({ delay: 60, loss: 0.33, limit: 10 }), new Hub({ delay: 90, loss: 0.33 })], a = player(hubs, 'a', 'wolfie'), b = player(hubs, 'b', 'kitty'); await a.join('ROOM-LOSS'); await b.join('ROOM-LOSS'); assert.ok(await until(() => a.online && b.online));
  const t = setInterval(() => { a.post('st', [1, 2, 3], 'fast'); b.post('st', [1, 2, 3], 'fast'); }, 33); for (let i = 0; i < 25; i++) { a.post('bk', i); await nap(40); } assert.ok(await until(() => b.log.filter((x) => x[0] === 'bk').length >= 25, 7000)); await nap(400); clearInterval(t); assert.deepEqual(b.log.filter((x) => x[0] === 'bk').map((x) => x[1]).sort((x, y) => x - y), [...Array(25).keys()]); assert.equal(hubs[0].dropped, 0, 'stays below the limit of the relay'); off(a, b);
});
test('positions keep flowing smoothly when the first relay is throttled', async () => {
  const hubs = [new Hub({ delay: 120, limit: 10 }), new Hub({ delay: 130 })], a = player(hubs, 'a', 'wolfie'), b = player(hubs, 'b', 'kitty'); await a.join('ROOM-FLOW'); await b.join('ROOM-FLOW'); await until(() => a.online && b.online); await nap(300); const at = []; b.on('msg', (k) => k === 'st' && at.push(performance.now()));
  let n = 0; const t = setInterval(() => { a.post('st', [n++], 'fast'); a.post('ms', [n], 'fast'); if (n % 20 === 0) a.post('fl', n); }, 33); await nap(3000); clearInterval(t); const gaps = at.slice(1).map((x, i) => x - at[i]).sort((x, y) => x - y); assert.ok(at.length >= 26, `only ${at.length} in 3 s`); assert.ok(gaps[(gaps.length * 0.95) | 0] < 180, `95% gap ${gaps[(gaps.length * 0.95) | 0] | 0} ms`); off(a, b);
});
test('every relay packet carries the newest position, and a dead direct link falls back to the relays', async () => {
  const hubs = [new Hub({ delay: 40 }), new Hub({ delay: 50 })], a = player(hubs, 'a', 'wolfie'), b = player(hubs, 'b', 'kitty'); let x = 0; a.live = () => ['st', [++x]]; await a.join('ROOM-LIVE'); await b.join('ROOM-LIVE'); await until(() => a.online && b.online); a.post('say', 'hi'); assert.ok(await until(() => b.log.some((l) => l[0] === 'say'))); assert.ok(b.log.some((l) => l[0] === 'st'));
  const sent = []; a.dc = { readyState: 'open', bufferedAmount: 0, send: (m) => sent.push(m) }; a.direct = true; a.dAt = performance.now(); a.setMode('direct'); a.post('say', 'lost'); await nap(20); assert.ok(sent.join().includes('lost')); // the link swallows it without an error
  assert.ok(await until(() => b.log.some((l) => l[1] === 'lost'), 9000), 'arrives through the relays'); assert.equal(a.mode, 'relay'); off(a, b);
});
test('says so when the room is full or no relay answers', async () => {
  const hubs = [new Hub()], l = ['a', 'b', 'c'].map((x) => player(hubs, x, 'kitty')); await l[0].join('ROOM-FULL'); await l[1].join('ROOM-FULL'); await until(() => l[0].online && l[1].online); await l[2].join('ROOM-FULL'); assert.ok(await until(() => l[2].mode === 'full')); l[1].leave(); assert.ok(await until(() => l[2].online, 9000), 'gets in once there is space'); const d = player([null], 'd', 'kitty'); await d.join('ROOM-DEAD'); d.t0 -= 20000; assert.ok(await until(() => d.mode === 'blocked', 3000)); off(...l, d);
});
});
