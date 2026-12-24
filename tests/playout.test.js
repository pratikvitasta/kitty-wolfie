import test from 'node:test';
import assert from 'node:assert/strict';
import { Playout } from '../src/playout.js';

// A friend who runs, turns, stops and runs again, seen through an uneven connection.
const run = ({ hz, delay, jitter, loss }) => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, S = 5.2, at = (t) => { const p = t % 6; let x = 0, z = 0; const go = (d) => Math.max(0, Math.min(p - d, 2)) * S; x = go(0) - go(3.5) * 0.7; z = go(2) * (p > 2 ? 1 : 0); return [x, z]; };
  const vel = (t) => { const a = at(t - 0.005), b = at(t + 0.005); return [(b[0] - a[0]) * 100, (b[1] - a[1]) * 100]; }, mail = [], P = new Playout(), CL = 1234.5; for (let t = 0; t < 40; t += 1 / hz) if (rnd() > loss) { const [x, z] = at(t), [vx, vz] = vel(t); mail.push([t + delay + rnd() * jitter, t + CL, [x, 20, z, 0, vx, 0, vz, 'wolfie', 1]]); } mail.sort((a, b) => a[0] - b[0]);
  const out = []; for (let n = 0; n < 39; n += 1 / 60) { while (mail.length && mail[0][0] <= n) { const m = mail.shift(); P.push(m[1], n, m[2]); } if (!P.empty) { const r = P.at(n, 1 / 60); if (n > 6 && n % 6 > 0.6) out.push([n, r[0], r[2]]); } }
  let best = [9, 9]; for (let d = 0; d < 0.7; d += 0.01) { let e = 0; for (const [n, x, z] of out) { const [a, b] = at(n - d); e += Math.hypot(x - a, z - b); } e /= out.length; if (e < best[1]) best = [d, e]; }
  let jerk = 0; for (let i = 1; i < out.length; i++) if (out[i][0] - out[i - 1][0] < 0.02) jerk = Math.max(jerk, Math.hypot(out[i][1] - out[i - 1][1], out[i][2] - out[i - 1][2]) * 60); return { behind: best[0], off: best[1], fastest: jerk, S };
};
test('direct link: the friend is shown less than 80 ms behind', () => { const r = run({ hz: 20, delay: 0.03, jitter: 0.02, loss: 0.02 }); assert.ok(r.behind <= 0.08, JSON.stringify(r)); assert.ok(r.off < 0.12, JSON.stringify(r)); });
test('relay: at most about 100 ms on top of the trip itself, even when arrival is uneven and some get lost', () => { const r = run({ hz: 10, delay: 0.1, jitter: 0.08, loss: 0.08 }); assert.ok(r.behind <= 0.21, JSON.stringify(r)); assert.ok(r.off < 0.25, JSON.stringify(r)); });
test('no jumps: the picture never moves much faster than the friend really runs', () => { const r = run({ hz: 10, delay: 0.1, jitter: 0.08, loss: 0.08 }); assert.ok(r.fastest < r.S * 2, JSON.stringify(r)); });
test('a teleport is shown as a jump, not as a slide across the map', () => { const P = new Playout(); P.push(1, 1.1, [0, 20, 0, 0, 0, 0, 0, 'cat', 1]); P.push(1.1, 1.2, [0, 20, 0, 0, 0, 0, 0, 'cat', 1]); P.push(1.2, 1.3, [90, 30, 90, 0, 0, 0, 0, 'cat', 1]); const xs = []; for (let n = 1.3; n < 1.6; n += 0.016) xs.push(P.at(n, 0.016)[0]); assert.ok(xs.every((x) => x < 0.5 || x > 89.5), xs.join()); assert.equal(Math.round(xs.at(-1)), 90); });
