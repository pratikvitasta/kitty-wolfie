import test from 'node:test';
import assert from 'node:assert/strict';
import { Net, mq, newCode, cleanCode } from '../src/net.js';

test('mqtt length bytes', () => { assert.deepEqual(mq.len(0), [0]); assert.deepEqual(mq.len(127), [127]); assert.deepEqual(mq.len(128), [128, 1]); assert.deepEqual(mq.len(16384), [128, 128, 1]); });
test('mqtt packets survive being split and glued', () => {
  const a = mq.publish('t/x', new Uint8Array(300).fill(7)), b = mq.publish('t/x', new Uint8Array([1, 2])); const all = new Uint8Array(a.length + b.length); all.set(a); all.set(b, a.length);
  const [p1, rest] = mq.parse(all.slice(0, 150)); assert.equal(p1.length, 0); const j = new Uint8Array(rest.length + all.length - 150); j.set(rest); j.set(all.slice(150), rest.length);
  const [p2, r2] = mq.parse(j); assert.equal(p2.length, 2); assert.equal(p2[0].topic, 't/x'); assert.equal(p2[0].data.length, 300); assert.deepEqual([...p2[1].data], [1, 2]); assert.equal(r2.length, 0);
});
test('room codes are readable and forgiving', () => { assert.match(newCode(), /^[A-Z]+-[A-Z]+-\d{4}$/); assert.equal(cleanCode('  paw moon  1234 '), 'PAW-MOON-1234'); });

// Two Nets joined by a fake relay that we can delay, repeat and reorder.
const pair = () => {
  const mk = (id) => { const n = new Net(id, () => ({ who: id })); n.log = []; n.rtc = 0; n.out = []; n.post = (k, d) => n.out.push({ f: n.id, n: n.n, s: ++n.seq, k, d }); n.startRtc = () => { n.rtc++; }; n.on('join', () => n.log.push('join')); n.on('leave', () => n.log.push('leave')); n.on('msg', (k) => n.log.push(k)); return n; };
  const flush = (a, b) => { for (let i = 0; i < 20 && (a.out.length || b.out.length); i++) { for (const m of a.out.splice(0)) b.handle(m); for (const m of b.out.splice(0)) a.handle(m); } }; return { mk, flush };
};
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
test('friends meet, and one side starts the direct link once both agree', async () => { const { mk, flush } = pair(), a = mk('a'), b = mk('b'); a.hi(); flush(a, b); await nap(180); assert.deepEqual([a.log, b.log], [['join'], ['join']]); assert.deepEqual([a.rtc, b.rtc], [0, 1]); assert.equal(a.host, true); assert.equal(b.host, false); });
test('a late hello from before goodbye does not bring back a ghost', () => { const { mk, flush } = pair(), a = mk('a'), b = mk('b'); a.hi(); flush(a, b); a.hi(); const late = a.out.pop(); a.leave(true); flush(a, b); assert.equal(b.online, false); b.handle(late); assert.equal(b.online, false); a.hi(); flush(a, b); assert.equal(b.online, true); assert.equal(a.online, true); });
test('a reloaded page is heard at once even though its counter restarts', async () => { const { mk, flush } = pair(), a = mk('a'), b = mk('b'); a.hi(); flush(a, b); await nap(180); const a2 = mk('a'); a2.hi(); const old = { f: 'a', n: a.n, s: 99, k: 'say', d: 'x' }; flush(a2, b); await nap(180); assert.deepEqual(b.log, ['join', 'join']); assert.equal(a2.online, true); assert.equal(b.rtc, 2); b.handle(old); assert.deepEqual(b.log, ['join', 'join']); });
test('repeated and out of order messages are handled once', () => { const { mk, flush } = pair(), a = mk('a'), b = mk('b'); a.hi(); flush(a, b); a.post('say', 'hi'); a.post('hug', 1); const [m, n] = a.out.splice(0); [n, m, n, m].forEach((x) => b.handle(x)); assert.deepEqual(b.log, ['join', 'hug', 'say']); });
test('a third player is turned away', () => { const { mk, flush } = pair(), a = mk('a'), b = mk('b'), c = mk('c'); let full = 0; c.on('status', (s) => { if (s === 'full') full = 1; }); a.hi(); flush(a, b); c.hi(); for (const m of c.out.splice(0)) a.handle(m); for (const m of a.out.splice(0)) c.handle(m); assert.equal(full, 1); assert.equal(c.online, false); assert.equal(a.peer.id, 'b'); });
