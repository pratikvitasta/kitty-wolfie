// All music and sound effects are synthesised, so there are no audio files to download.
import { clamp, rand, pick } from './util.js';
const N = (m) => 440 * 2 ** ((m - 69) / 12);
// Chord progressions (midi roots + chord) and moods per region
const SONGS = {
  village: { bpm: 92, ch: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], sc: [72, 74, 76, 79, 81, 84], d: 0.6 },
  forest: { bpm: 80, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 64]], sc: [69, 72, 74, 76, 79, 81], d: 0.45 },
  sakura: { bpm: 76, ch: [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 67]], sc: [74, 76, 78, 81, 83, 86], d: 0.5 },
  peaks: { bpm: 72, ch: [[64, 67, 71, 74], [60, 64, 67, 71], [62, 66, 69, 73], [59, 62, 66, 69]], sc: [76, 78, 79, 83, 86, 88], d: 0.4 },
  volcano: { bpm: 104, ch: [[52, 55, 59, 62], [48, 52, 55, 59], [50, 53, 57, 60], [47, 50, 54, 57]], sc: [64, 67, 69, 71, 74, 76], d: 0.5, drum: 1 },
  dino: { bpm: 100, ch: [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 60]], sc: [67, 69, 71, 74, 76, 79], d: 0.55, drum: 1 },
  cove: { bpm: 108, ch: [[62, 65, 69, 72], [60, 64, 67, 70], [58, 62, 65, 69], [57, 61, 64, 67]], sc: [69, 72, 74, 76, 77, 81], d: 0.6, drum: 1 },
  candy: { bpm: 116, ch: [[65, 69, 72, 76], [62, 65, 69, 72], [58, 62, 65, 69], [60, 64, 67, 70]], sc: [77, 79, 81, 84, 86, 89], d: 0.7, drum: 1 },
  sky: { bpm: 84, ch: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]], sc: [72, 76, 77, 79, 83, 84], d: 0.5 },
  boss: { bpm: 138, ch: [[57, 60, 64, 67], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 62]], sc: [69, 72, 74, 76, 79, 81], d: 0.8, drum: 2 },
  dance: { bpm: 122, ch: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], sc: [72, 74, 76, 79, 81, 84], d: 0.85, drum: 2 },
};
export class Audio {
  constructor() { this.mv = 0.6; this.sv = 0.8; this.song = 'village'; }
  start() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = (this.c = new AC()); const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.m = c.createGain(); this.m.connect(comp); this.s = c.createGain(); this.s.connect(comp);
    const d = c.createDelay(1); d.delayTime.value = 0.33; const fb = c.createGain(); fb.gain.value = 0.32; const lp = c.createBiquadFilter(); lp.frequency.value = 2200; const wet = c.createGain(); wet.gain.value = 0.3; d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.m); this.echo = d;
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; this.nb = nb; this.volumes(); this.beat = 0; this.next = c.currentTime + 0.1; setInterval(() => this.sched(), 60);
  }
  volumes() { if (this.c) { this.m.gain.value = this.mv * 0.5; this.s.gain.value = this.sv * 0.75; } }
  setSong(n) { if (SONGS[n] && n !== this.song) { this.song = n; this.beat = 0; } }
  get spb() { return 60 / SONGS[this.song].bpm; }
  // Plucked music-box note
  pluck(f, t, g = 0.2, d = 1.1, type = 'sine', out = this.m, echo = true) { const c = this.c, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), b = c.createGain(); o.type = type; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 4.01; b.gain.value = 0.18; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a); o2.connect(b); b.connect(a); a.connect(out); if (echo && this.echo) a.connect(this.echo); o.start(t); o2.start(t); o.stop(t + d); o2.stop(t + d * 0.5); }
  pad(f, t, d, g) { const c = this.c, o = c.createOscillator(), a = c.createGain(), l = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; l.frequency.value = 900; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + d * 0.35); a.gain.linearRampToValueAtTime(0, t + d * 1.1); o.connect(l); l.connect(a); a.connect(this.m); o.start(t); o.stop(t + d * 1.15); }
  noise(t, d, g, f = 1000, type = 'bandpass', out = this.s, f2, q = 1) { const c = this.c, s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; s.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + d); s.connect(l); l.connect(a); a.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d); }
  tone(f, f2, d, g = 0.2, type = 'square', delay = 0, vib = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vib; lg.gain.value = f * 0.03; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d); } a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a); a.connect(this.s); o.start(t); o.stop(t + d); }
  kick(t, g = 0.5) { const c = this.c, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(a); a.connect(this.m); o.start(t); o.stop(t + 0.21); }
  sched() {
    const c = this.c; if (c.state !== 'running') return; if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.22) { const S = SONGS[this.song], b = this.beat, t = this.next, sb = 60 / S.bpm / 2, bar = (b >> 3) % S.ch.length, ch = S.ch[bar], st = b & 7; // eighth notes
      if (st === 0) { this.pad(N(ch[0]), t, sb * 8, 0.09); this.pad(N(ch[2]), t, sb * 8, 0.06); this.pluck(N(ch[0] - 12), t, 0.2, 1.4, 'triangle', this.m, false); this.barAt = t; } if (st === 4) this.pluck(N(ch[2] - 12), t, 0.13, 1, 'triangle', this.m, false);
      if (st % 2 === 1 || st === 2) this.pluck(N(ch[(st * 3 + bar) % 4]), t, 0.06, 0.7);
      const phrase = ((b >> 5) % 4) !== 3; if (phrase && Math.random() < S.d * (st % 2 ? 0.45 : 0.85)) { this.li = clamp((this.li ?? 2) + pick([-1, -1, 1, 1, 2, -2, 0]), 0, 5); this.pluck(N(S.sc[this.li]), t + rand(0.008), 0.15, 1.2); }
      if (S.drum) { if (st % 4 === 0) this.kick(t, S.drum > 1 ? 0.5 : 0.28); if (st % 4 === 2) this.noise(t, 0.12, S.drum > 1 ? 0.16 : 0.08, 1800, 'bandpass', this.m); if (S.drum > 1 || st % 2) this.noise(t, 0.04, 0.045, 8000, 'highpass', this.m); }
      this.beat++; this.next += sb; }
  }
  // dist: metres from the listener; quieter when far
  sfx(n, dist = 0) {
    if (!this.c || this.c.state !== 'running') return; const k = clamp(1 - dist / 38, 0, 1); if (k <= 0.02) return; const t = this.c.currentTime, T = (...a) => { a[3] = (a[3] ?? 0.2) * k; this.tone(...a); }, Z = (d, g, f, ty, f2, q, dl = 0) => this.noise(t + dl, d, g * k, f, ty, this.s, f2, q);
    switch (n) {
      case 'step': Z(0.06, 0.07, rand(500, 900), 'lowpass'); break; case 'stomp': Z(0.25, 0.35, 160, 'lowpass'); T(80, 40, 0.18, 0.3, 'sine'); break; case 'jump': T(300, 560, 0.13, 0.1, 'triangle'); break; case 'jump2': T(460, 860, 0.13, 0.1, 'triangle'); break; case 'land': Z(0.1, 0.16, 300, 'lowpass'); break; case 'bounce': T(200, 700, 0.25, 0.2, 'sine'); break;
      case 'click': T(700, 900, 0.05, 0.08, 'triangle'); break; case 'open': T(520, 780, 0.09, 0.08, 'triangle'); break; case 'pop': T(420, 900, 0.08, 0.16, 'sine'); break; case 'place': Z(0.06, 0.2, 420, 'lowpass'); T(240, 180, 0.07, 0.12, 'triangle'); break; case 'break': Z(0.14, 0.25, 900, 'lowpass', 300); break; case 'no': T(240, 180, 0.16, 0.12, 'triangle'); break;
      case 'coin': T(988, 0, 0.09, 0.09); T(1319, 0, 0.25, 0.09, 'square', 0.08); break; case 'pick': T(620, 1050, 0.1, 0.13, 'sine'); break; case 'heart': T(784, 0, 0.14, 0.11, 'triangle'); T(1047, 0, 0.3, 0.11, 'triangle', 0.1); break;
      case 'hit': Z(0.09, 0.3, 1400, 'bandpass'); T(220, 110, 0.1, 0.18); break; case 'squeak': T(900, 1500, 0.07, 0.16, 'sine'); T(1500, 800, 0.1, 0.14, 'sine', 0.07); break; case 'hurt': T(500, 220, 0.2, 0.18, 'triangle'); break; case 'swing': Z(0.14, 0.13, 700, 'bandpass', 2400); break; case 'happy': [0, 4, 7, 12].forEach((s, i) => T(N(76 + s), 0, 0.16, 0.09, 'triangle', i * 0.06)); break;
      case 'meow': T(560, 900, 0.14, 0.17, 'sawtooth'); T(900, 520, 0.28, 0.15, 'sawtooth', 0.12, 9); break; case 'purr': for (let i = 0; i < 12; i++) Z(0.05, 0.16, 130, 'lowpass', 0, 1, i * 0.07); break; case 'hiss': Z(0.4, 0.14, 5200, 'highpass'); break;
      case 'roar': T(150, 62, 1.1, 0.4, 'sawtooth', 0, 24); Z(1.1, 0.4, 700, 'lowpass', 160); T(96, 48, 1.2, 0.3, 'square', 0.03, 17); break; case 'growl': T(100, 74, 0.35, 0.24, 'sawtooth', 0, 28); break; case 'chomp': Z(0.05, 0.3, 2400, 'bandpass'); T(170, 80, 0.12, 0.25); break;
      case 'howl': T(290, 590, 0.5, 0.2, 'triangle', 0, 5); T(590, 430, 1.1, 0.2, 'triangle', 0.42, 6); break; case 'bark': T(330, 150, 0.12, 0.25, 'sawtooth'); break; case 'dig': for (let i = 0; i < 5; i++) Z(0.08, 0.2, 600, 'bandpass', 300, 1, i * 0.12); break;
      case 'sing': [[659, 0], [784, 0.32], [988, 0.64], [880, 1.05], [784, 1.4], [659, 1.75], [740, 2.2]].forEach(([f, d]) => { T(f, 0, 0.62, 0.13, 'sine', d, 5.5); T(f * 1.5, 0, 0.5, 0.045, 'triangle', d, 5.5); T(f / 2, 0, 0.6, 0.05, 'sine', d, 5); }); break; case 'gulp': T(420, 90, 0.24, 0.3, 'sine'); T(110, 170, 0.12, 0.26, 'sine', 0.26); break; case 'burp': T(120, 85, 0.4, 0.26, 'sawtooth', 0, 34); T(500, 900, 0.1, 0.12, 'sine', 0.42); break; case 'bubble': T(rand(300, 500), 1100, 0.12, 0.12, 'sine'); break; case 'splash': Z(0.35, 0.22, 1700, 'bandpass', 500); break;
      case 'fire': Z(0.35, 0.22, 900, 'lowpass', 300); break; case 'fireball': T(420, 120, 0.3, 0.16, 'sawtooth'); Z(0.3, 0.18, 1200, 'lowpass', 300); break; case 'boom': Z(0.5, 0.45, 500, 'lowpass', 70); T(110, 34, 0.4, 0.4, 'sine'); break; case 'flap': Z(0.2, 0.15, 260, 'lowpass', 140); break; case 'gust': Z(0.6, 0.25, 500, 'bandpass', 2200); break; case 'dash': T(900, 160, 0.25, 0.14, 'sawtooth'); Z(0.25, 0.16, 2000, 'bandpass', 400); break; case 'portal': T(200, 800, 0.5, 0.13, 'sine', 0, 12); T(300, 1200, 0.5, 0.1, 'triangle', 0.05, 9); break; case 'shield': T(520, 0, 0.5, 0.11, 'sine', 0, 6); T(780, 0, 0.5, 0.09, 'sine', 0.05, 6); break;
      case 'transform': [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => T(N(m), 0, 0.22, 0.1, 'triangle', i * 0.045)); Z(0.5, 0.1, 1000, 'bandpass', 6000); break; case 'whistle': T(1000, 1900, 0.18, 0.13, 'sine'); T(1900, 1300, 0.28, 0.13, 'sine', 0.2); break; case 'kiss': T(1200, 2100, 0.07, 0.15, 'sine'); T(784, 0, 0.3, 0.09, 'triangle', 0.1); break; case 'ice': T(1800, 900, 0.4, 0.1, 'triangle'); Z(0.4, 0.2, 4000, 'highpass'); break;
      case 'quest': [72, 76, 79, 84].forEach((m, i) => T(N(m), 0, 0.4, 0.12, 'triangle', i * 0.11)); break; case 'shard': [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => { T(N(m), 0, 0.7, 0.12, 'triangle', i * 0.1); T(N(m + 7), 0, 0.5, 0.05, 'sine', i * 0.1 + 0.05); }); break; case 'fw': T(400, 1500, 0.4, 0.06, 'sine'); Z(0.6, 0.35, 900, 'lowpass', 200, 1, 0.45); break; case 'bite': T(660, 990, 0.09, 0.14, 'square'); T(990, 0, 0.12, 0.1, 'square', 0.1); break; case 'reel': Z(0.05, 0.1, 3000, 'bandpass'); break; case 'eat': for (let i = 0; i < 4; i++) Z(0.06, 0.2, 1500, 'bandpass', 700, 1, i * 0.13); break; case 'cook': Z(0.7, 0.14, 4000, 'bandpass', 6500); break; case 'ring': T(1047, 1568, 0.2, 0.13, 'triangle'); break; case 'chat': T(880, 1175, 0.12, 0.1, 'sine'); break; case 'talk': T(rand(340, 560), rand(380, 620), 0.05, 0.07, 'triangle'); break;
    }
  }
}
