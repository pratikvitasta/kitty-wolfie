// Shows a friend's movement smoothly and as close to "now" as the connection allows.
// Every position carries the time it was measured. We learn the quickest trip time, stay just far enough behind to hide uneven arrival,
// and carry on along the last known speed when the next position is not here yet. Corrections are blended in, never jumped.
import { clamp, lerp, wrapA } from './util.js';

const AIR = 1 | 2 | 4 | 8 | 16 | 32; // on the ground, swimming, flying, climbing, sitting, riding: anything else is falling or jumping
export class Playout {
  constructor() { this.b = []; this.d = []; this.off = 0; this.lag = 0.06; this.iv = 0.1; this.e = [0, 0, 0]; }
  get empty() { return !this.b.length; }
  // t = when the friend measured it (their clock), now = our clock, both in seconds. s = [x, y, z, yaw, vx, vy, vz, form, flags, ...]
  push(t, now, s) {
    const b = this.b, l = b[b.length - 1]; if (l && t <= l.t) return; const was = l ? this.raw(now) : null;
    if (l) this.iv += (Math.min(t - l.t, 0.35) - this.iv) * 0.12; this.d.push([now, now - t]); while (this.d.length > 2 && now - this.d[0][0] > 5) this.d.shift();
    const w = this.d.map((x) => x[1]).sort((p, q) => p - q); this.off = w[0]; const late = w[Math.floor((w.length - 1) * 0.8)] - w[0], want = clamp(this.iv + late - 0.1, 0.015, 0.3); this.lag += (want - this.lag) * (this.d.length < 8 ? 0.5 : 0.1);
    b.push({ t, s }); if (b.length > 40) b.shift(); if (!was) return; const is = this.raw(now); let far = 0; for (let i = 0; i < 3; i++) { this.e[i] += was[i] - is[i]; far += this.e[i] ** 2; } if (far > 20) this.e = [0, 0, 0];
  }
  raw(now) {
    const b = this.b, T = now - this.off - this.lag; let i = b.length - 1; while (i > 0 && b[i].t > T) i--; const a = b[i], c = b[i + 1], A = a.s;
    if (c) { const f = clamp((T - a.t) / (c.t - a.t), 0, 1), C = c.s, far = (C[0] - A[0]) ** 2 + (C[1] - A[1]) ** 2 + (C[2] - A[2]) ** 2 > 81; if (far) return [A[0], A[1], A[2], A[3], A, 0]; return [lerp(A[0], C[0], f), lerp(A[1], C[1], f), lerp(A[2], C[2], f), A[3] + wrapA(C[3] - A[3]) * f, C, 0]; }
    const x = clamp(T - a.t, 0, 0.22); return [A[0] + A[4] * x, A[1] + (A[8] & AIR && !(A[8] & 6) ? 0 : A[5] * x - (A[8] & AIR ? 0 : 13 * x * x)), A[2] + A[6] * x, A[3], A, x];
  }
  // [x, y, z, yaw, state, seconds guessed ahead]
  at(now, dt) { const r = this.raw(now), k = Math.exp(-8 * dt); for (let i = 0; i < 3; i++) { this.e[i] *= k; r[i] += this.e[i]; } return r; }
}
