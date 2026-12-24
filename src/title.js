// Title screen: one half of the screen for each friend, both alive in 3D.
import * as THREE from '../vendor/three.module.min.js';
import { h, icon, heartSvg } from './dom.js';
import { makeForm, FORM_LIST, FORMS } from './characters.js';
import { animate } from './anim.js';
import { boxGeo } from './rig.js';
import { newCode, cleanCode } from './net.js';
import { damp, rand, clamp } from './util.js';
const SIDE = { kitty: { bg: '#ffb0cf', top: '#8edb7a', top2: '#7fce6c', fl: '#ff5f9e', cl: '#ffd9e8' }, wolfie: { bg: '#8b98ff', top: '#7fd0a0', top2: '#70c293', fl: '#6c7bff', cl: '#c6ceff' } };
const POSE = { kitty: 'wave', cat: null, trex: 'roar', siren: 'sing', wolfie: 'pose', wolf: 'howl', dragon: 'gust', demon: 'slash' }, CAM = { kitty: [1.0, 4.6], cat: [0.62, 3.2], trex: [2.05, 9.8], siren: [1.05, 4.9], wolfie: [1.15, 5.0], wolf: [0.95, 5.2], dragon: [1.9, 11.5], demon: [1.3, 5.6] };
export class Title {
  constructor(G, root, invite, start) {
    this.G = G; this.start = start; this.invite = invite; this.cut = 0.5; this.side = {}; this.t = 0; this.chosen = null;
    for (const who of ['kitty', 'wolfie']) { const s = new THREE.Scene(), c = SIDE[who]; s.background = new THREE.Color(c.bg); s.add(new THREE.HemisphereLight(0xffffff, 0xc9a6c4, 2.3)); const l = new THREE.DirectionalLight(0xfff0d8, 3); l.position.set(who === 'kitty' ? 4 : -4, 6, 6); s.add(l); const B = []; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const d = Math.hypot(x, z); if (d > 3.3) continue; const k = (x * 5 + z * 3 + 40) % 4; B.push([x, -0.55, z, 1, 0.55, 1, k % 2 ? c.top : c.top2]); if (d < 3.1) B.push([x, -1.4 - (k % 2) * 0.4, z, 1, 0.9 + (k % 2) * 0.4, 1, k ? '#b98a5e' : '#a87a52']); if (d < 2) B.push([x, -2.4 - k * 0.3, z, 1, 1.2, 1, '#96694a']); }
      B.push([2.6, 0, -1, 0.14, 0.5, 0.14, '#4fae5d'], [2.6, 0.45, -1, 0.5, 0.42, 0.5, c.fl], [-2.5, 0, 0.7, 0.14, 0.35, 0.14, '#4fae5d'], [-2.5, 0.3, 0.7, 0.44, 0.38, 0.44, '#fff7fb'], [-1.6, 0, -2.3, 0.14, 0.6, 0.14, '#4fae5d'], [-1.6, 0.55, -2.3, 0.5, 0.42, 0.5, '#ffd66b']); const isle = new THREE.Mesh(boxGeo(B), new THREE.MeshLambertMaterial({ vertexColors: true })); s.add(isle); const cm = new THREE.MeshBasicMaterial({ color: c.cl }), cl = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(boxGeo([[0, 0, 0, rand(2, 3.4), 0.55, 0.6, '#ffffff'], [rand(-0.6, 0.4), 0.5, 0, rand(0.9, 1.7), 0.5, 0.6, '#ffffff']]), cm); m.position.set(-13 + i * 3.4, rand(-2.5, 6.5), rand(-14, -10)); s.add(m); cl.push(m); } this.side[who] = { who, s, isle, cl, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 60), i: 0, t: who === 'kitty' ? 0 : 1.6, y: 1, d: 5, sh: 0 }; this.form(this.side[who], who); }
    const saved = G.save.who; const half = (who) => h(`button.half.${who[0]}`, { onclick: () => this.pick(who), 'aria-label': 'Play as ' + FORMS[who].name }, h(`span.btn.${who[0]}`, null, saved === who ? `Keep playing ${FORMS[who].name}` : `Play as ${FORMS[who].name}`));
    this.el = h('div', { id: 'title' }, half('kitty'), half('wolfie'), h('div.logo', { role: 'heading', 'aria-level': 1, 'aria-label': 'Kitty and Wolfie', html: `<b>Kitty</b>${heartSvg('ttl')}<b>Wolfie</b>` }), (this.gr = h('div.grow', null, h('span', null, 'Growing the island'), h('i')))); root.append(this.el); if (invite) this.gr.before(h('div.hint.px', { style: 'top:auto;bottom:calc(var(--sb) + 9vh)' }, `You are invited to room ${invite}. Who are you?`));
  }
  form(o, f) { if (o.r) { o.s.remove(o.r.g); o.r.dispose(); } o.f = f; o.r = makeForm(f, this.G.save.look[o.who]); o.r.g.position.set(0, 0, 0); o.s.add(o.r.g); o.pop = 0.3; o.a = 0; }
  progress(p) { this.gr.style.setProperty('--p', p.toFixed(3)); if (p >= 1) this.gr.style.display = 'none'; }
  pick(who) {
    this.G.audio.start(); this.G.audio.sfx('transform'); this.chosen = who; this.el.classList.add('chosen'); document.body.classList.toggle('wolfie', who === 'wolfie'); this.panel();
  }
  near() { if (this.chosen && this.pn && this.pn.isConnected && !this.pm) { this.panel(); this.pn.style.animation = 'none'; } }
  panel(mode) {
    const who = this.chosen, me = FORMS[who].name, fr = who === 'kitty' ? 'Wolfie' : 'Kitty', go = (m, c) => { this.G.audio.start(); this.start(who, m, c); }; if (this.pn) this.pn.remove(); const kids = [h('button.btn.back', { onclick: () => { this.pn.remove(); this.chosen = null; this.el.classList.remove('chosen'); } }, 'Back')];
    const room = this.invite || this.G.save.room; if (mode === 'join') { const i = h('input.big', { type: 'text', placeholder: 'PAW-MOON-1234', 'aria-label': 'Room code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, onkeydown: (e) => { if (e.key === 'Enter') ok(); } }), ok = () => { const c = cleanCode(i.value); if (c.length >= 5) go('room', c); else i.focus(); }; kids.push(h('h2', null, 'Join a room'), h('p', null, `Type the code ${fr} sent you.`), h('div.two', null, i, h('button.btn.main', { onclick: ok }, 'Join'))); setTimeout(() => i.focus(), 60); }
    else {
      const here = this.G.net.waiting(who).slice(0, 2), nm = (o) => FORMS[o.who].name, inv = this.invite; kids.push(h('h2', null, `Hi, ${me}!`), h('p', null, here.length ? `${nm(here[0])} is waiting on a ${here[0].dev}.` : `Play online, or start now and let the computer be ${fr}.`), h('div.stack', null,
        here.map((o, i) => h('button.btn' + (i ? '' : '.main'), { onclick: () => { go('room', room || newCode()); this.G.askFriend(o.id); } }, icon('💞'), `Play with ${nm(o)} now`)),
        h('button.btn' + (here.length ? '' : '.main'), { onclick: () => go('room', room || newCode()) }, icon('💌'), inv ? `Join ${fr} in ${inv}` : here.length ? 'Wait in my own room' : `Play online with ${fr}`), h('button.btn', { onclick: () => this.panel('join') }, icon('🔑'), 'I have a room code'), h('button.btn', { onclick: () => go('solo') }, icon('🏝️'), 'Play solo')));
    } this.pm = mode;
    this.pn = h(`div.pick.px.at${who[0]}`, null, kids); this.el.append(this.pn);
  }
  frame(dt) {
    const R = this.G.renderer, W = innerWidth, H = innerHeight; this.t += dt; const want = this.chosen === 'kitty' ? 1 : this.chosen === 'wolfie' ? 0 : 0.5; this.cut = damp(this.cut, want, 7, dt); R.setScissorTest(true); const px = Math.round(this.cut * W);
    for (const o of Object.values(this.side)) {
      const k = o.who === 'kitty', x0 = k ? 0 : px, w = k ? px : W - px; if (w < 2) continue; const L = FORM_LIST[o.who]; o.t += dt; o.a += dt; if (o.t > 3.4) { o.t = 0; o.i = (o.i + 1) % L.length; this.form(o, L[o.i]); }
      o.pop = damp(o.pop, 1, 9, dt); o.r.pop = o.pop; const P = POSE[o.f], act = P && !['wave', 'pose'].includes(P) && o.a > 0.7 && o.a < 2.3 ? { n: P, t: clamp((o.a - 0.7) / 1.6, 0, 1) } : null; animate(o.r, { time: this.t, sp: 0, gnd: true, vy: 0, water: false, fly: false, climb: false, act, emo: P && ['wave', 'pose'].includes(P) && o.a > 0.6 ? { n: P, t: Math.min(1, (o.a - 0.6) * 2) } : null, sit: false, ride: false, carry: false, look: 0, lookY: 0, turn: 0, talk: false, fishing: 0 }, dt); o.r.g.rotation.y = (k ? 0.32 : -0.32) + Math.sin(this.t * 0.7) * 0.12 + (FORMS[o.f].big || o.f === 'wolf' || o.f === 'cat' ? (k ? 0.35 : -0.35) : 0);
      const [cy, cd] = CAM[o.f]; o.y = damp(o.y, cy, 5, dt); o.d = damp(o.d, cd, 5, dt); o.sh = damp(o.sh, this.chosen === o.who ? 1 : 0, 6, dt); const asp = w / H, narrow = Math.max(1, 0.82 / asp), small = H < 480, D = o.d * narrow * (small ? 1.3 : 1.14); o.cam.aspect = asp; const off = o.sh * D * 0.268 * asp * 0.46 * (k ? 1 : -1); o.cam.position.set(off, o.y + D * 0.16, D); o.cam.lookAt(off, o.y + D * (small ? 0.032 : -0.012), 0); o.cam.updateProjectionMatrix(); o.cl.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.05); if (c.position.x > 15) c.position.x = -15; }); o.isle.scale.setScalar(o.d * 0.064); o.isle.position.y = Math.sin(this.t * 1.1) * 0.012 * o.d - 0.01; o.r.g.position.y = o.isle.position.y; R.setViewport(x0, 0, w, H); R.setScissor(x0, 0, w, H); R.render(o.s, o.cam);
    }
    R.setScissorTest(false); R.setViewport(0, 0, W, H); const c = Math.min(Math.max(px, 4), W - 4); if (!this.seam) { this.seam = h('div', { style: 'position:absolute;top:0;bottom:0;width:26px;margin-left:-13px;pointer-events:none;background:repeating-linear-gradient(var(--ink) 0 26px,transparent 26px 52px) 0 0/50% 100% no-repeat,repeating-linear-gradient(transparent 0 26px,var(--ink) 26px 52px) 100% 0/50% 100% no-repeat' }); this.el.prepend(this.seam); } this.seam.style.left = c + 'px'; this.seam.style.opacity = this.chosen ? Math.max(0, 1 - Math.abs(this.cut - 0.5) * 2.6) : 1;
  }
  close() { this.el.classList.add('out'); setTimeout(() => this.el.remove(), 600); for (const o of Object.values(this.side)) { o.r.dispose(); o.s.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); } }
}
