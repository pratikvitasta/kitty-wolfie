// Story progress. Everything is worked out from shared flags, so two saves can be merged in any order.
import { B } from './blocks.js';
import { makeMob, animateMob } from './mobrigs.js';
import { animate } from './anim.js';
import { SPOT_HINT } from './abilities.js';
import { Rig } from './rig.js';
import { rand, dist2, dampA, clamp, wrapA } from './util.js';

const K = { say: (npc, text) => [npc, text] }; void K;
export const NPCS = {
  mayor: { n: 'Mayor Bun', idle: ['Our island runs on friendship and carrots.', 'The Heart Crystal glows a little more every time you two hug. Scientific fact.', 'Try riding on Wolfie’s back. I would, but I have dignity. And a hat.'] },
  chef: { n: 'Chef Mochi', idle: ['Hungry? Everything tastes better when you cook it for someone.', 'Strawberries from the farm, fish from the pond. That is a feast!'], act: 'cook', actL: 'Cook something' },
  shop: { n: 'Penny', idle: ['Hats! Bows! Tiny horns! Friendship not for sale, sorry, that is free.', 'I accept coins and compliments.'], act: 'shop', actL: 'Open the shop' },
  farmer: { n: 'Farmer Bruno', idle: ['Pick what you like, it grows back in a minute.', 'I named every carrot. This one is Steve.'], act: 'errand', actL: 'Any work for us?' },
  dj: { n: 'DJ Purrcy', idle: ['The floor is lava! Kidding. The floor is DISCO.', 'Dance side by side and your friendship grows.'], act: 'dance', actL: 'Start a dance battle' },
  fisher: { n: 'Otto', idle: ['Stand by the water and press Fish. When it bites, pull!', 'Rare fish like the sea at night.'], act: 'sellfish', actL: 'Sell my fish' },
  racer: { n: 'Zoomy', idle: ['I am the fastest thing on this island. Prove me wrong!', 'Wolf for land, dragon for sky, siren for sea. Easy.'], act: 'race', actL: 'Race!' },
  mama: { n: 'Mama Marmalade', idle: ['My little ones talk about you two all day!'] },
  sakura: { n: 'Yuki', idle: ['The petals fall slower when you sit still.'] },
  snow: { n: 'Pudding', idle: ['Brrr. Dragons make great heaters.'] },
  ember: { n: 'Cinder', idle: ['Lava is only soup that is too hot.'] },
  dina: { n: 'Dina', idle: ['The babies practise roaring now. Nobody sleeps.'] },
  finn: { n: 'Old Finn', idle: ['Those pirates write poetry now. Terrible poetry.'] },
  grump: { n: 'King Grump', idle: ['I have three friends now. THREE. I counted twice.', 'Purrcy says I dance like a wardrobe. I said thank you.', 'Hug? I mean. If you want. I do not mind. Please.'], act: 'dance', actL: 'Dance with us!' },
  toffee: { n: 'Auntie Toffee', idle: ['Do not lick the house. Well… one lick.', 'There is a treasure on top of my jelly tower. Bounce, darling, bounce!'] },
};

export const QUESTS = [
  { id: 'hello', name: 'Best friends, broken heart', icon: '💗', steps: [
    { k: 'talk', npc: 'mayor', text: 'Talk to Mayor Bun', say: [['mayor', 'Kitty! Wolfie! Thank whiskers you are here!'], ['mayor', 'Our Heart Crystal is shattered. Grump, the grumpiest cloud king ever, broke it into six shards!'], ['mayor', 'Without it the whole island forgets how to cuddle. It is a disaster.'], ['kitty', 'No cuddles?! Not on my watch!'], ['wolfie', 'We’ll fix it. Together, tiny.'], ['mayor', 'Show me your magic first. Change your shape!']] },
    { k: 'count', pre: 'u.form.', n: 2, text: 'Change into 2 different forms', tip: 'form' },
    { k: 'flag', f: 'u.hug', text: 'Hug your best friend', tip: 'hug' },
    { k: 'talk', npc: 'mayor', text: 'Tell Mayor Bun you are ready', say: [['mayor', 'Beautiful! I am not crying, my hat is leaking.'], ['mayor', 'The shards fell in six places. Follow the roads, or open your map. Any order you like.'], ['mayor', 'Some places need Kitty’s magic, some need Wolfie’s. So stick together!']], gift: 40 }] },
  { id: 'forest', name: 'Three lost kittens', icon: '🐈', sh: 0, at: 'forest', steps: [
    { k: 'talk', npc: 'mama', text: 'Find Mama Marmalade in Whisper Forest', say: [['mama', 'Oh dears, my three kittens wandered off! They took my shiny shard with them.'], ['mama', 'Peach loves tiny tunnels. Smokey climbs the tallest tree. And Midnight… Midnight digs.'], ['wolfie', 'A tiny tunnel. Hmm, who do I know that’s tiny?'], ['kitty', 'I am FUN size.']] },
    { k: 'count', pre: 'u.kitten.', n: 3, text: 'Rescue the kittens' },
    { k: 'talk', npc: 'mama', text: 'Bring the kittens to Mama', say: [['mama', 'My babies! All three! And sticky. Why are you sticky?'], ['mama', 'Take the shard, sweethearts. And a treat for the road.']], shard: 1, gift: 60, item: ['treat', 2] }] },
  { id: 'cove', name: 'The gulping of the pirates', icon: '🏴‍☠️', sh: 1, at: 'cove', steps: [
    { k: 'talk', npc: 'finn', text: 'Meet Old Finn at Pirate Cove', say: [['finn', 'Pirates! Five of ’em, on that ship. They took the key to me treasure chest.'], ['finn', 'They fear nothin’. Except… sirens. A siren’s song makes any sailor go all googly-eyed.'], ['kitty', 'So I sing, they come close, and then I…'], ['wolfie', 'Kitty, no.'], ['kitty', 'Kitty YES. *gulp*']] },
    { k: 'count', pre: 'u.pirate.', n: 5, text: 'Lure and gulp the pirates', hint: 'Kitty as Siren: Siren song, then Gulp!' },
    { k: 'flag', f: 'u.chest', text: 'Open the sunken treasure chest', hint: 'It lies under the sea behind the ship. Sirens swim best.' },
    { k: 'talk', npc: 'finn', text: 'Show Old Finn the treasure', say: [['finn', 'Ye got it! And the lads came out… cleaner than before.'], ['finn', 'The shard is yours. I only wanted me lucky sock anyway.']], shard: 1, gift: 80 }] },
  { id: 'peaks', name: 'The frozen fire', icon: '❄️', sh: 2, at: 'peaks', steps: [
    { k: 'talk', npc: 'snow', text: 'Climb to Pudding at Frosty Peaks', say: [['snow', 'H-h-hello! A shard is in that cave, but magic ice grew over the door.'], ['snow', 'And the three great braziers went out. The cave is so c-c-cold.'], ['wolfie', 'Stand back. This calls for a dragon.'], ['kitty', 'You just want to show off.'], ['wolfie', '…Also that.']] },
    { k: 'flag', f: 'c.ice', text: 'Melt the ice wall', hint: 'Wolfie as Dragon: Fire breath or Fireball' },
    { k: 'count', pre: 'u.braz.', n: 3, text: 'Light the three braziers', hint: 'Any fire will do' },
    { k: 'flag', f: 'sh.2', text: 'Take the shard from the pedestal' }] },
  { id: 'dino', name: 'Roar of the tiny queen', icon: '🦖', sh: 3, at: 'dino', steps: [
    { k: 'talk', npc: 'dina', text: 'Meet Dina in Dino Valley', say: [['dina', 'A rockslide trapped our babies! Three of them, behind cracked boulders.'], ['dina', 'And Chomper guards the shard. He gives it only to whoever roars louder than him.'], ['kitty', 'I have been waiting for this my WHOLE LIFE.'], ['wolfie', 'She really has.']] },
    { k: 'count', pre: 'u.baby.', n: 3, text: 'Free the baby dinos', hint: 'Kitty as T-Rex: Stomp or Chomp the cracked rock' },
    { k: 'count', pre: 'c.roar.', n: 3, text: 'Out-roar Chomper', hint: 'Kitty as T-Rex: Roar near him, three times' },
    { k: 'talk', npc: 'dina', text: 'Talk to Dina', say: [['dina', 'He says you are the loudest thing he ever met. He is a little in love.'], ['dina', 'The shard is yours, tiny queen!']], shard: 1, gift: 80 }] },
  { id: 'volcano', name: 'Rifts of Mount Ember', icon: '🌋', sh: 4, at: 'volcano', steps: [
    { k: 'talk', npc: 'ember', text: 'Find Cinder at Mount Ember', say: [['ember', 'Boss! I mean… you LOOK like the boss. Kind of. With the horns on?'], ['wolfie', 'What’s wrong, little guy?'], ['ember', 'Three rifts opened. Imps keep falling out. Only a demon can slam them shut.'], ['kitty', 'Wolfie, put your spicy face on!']] },
    { k: 'count', pre: 'u.rift.', n: 3, text: 'Close the rifts', hint: 'Wolfie as Demon: Trident or Hellfire dash. Demons can walk on lava.' },
    { k: 'flag', f: 'sh.4', text: 'Take the shard in the crater', hint: 'Demon and Dragon do not mind lava' }] },
  { id: 'sakura', name: 'A picnic for two', icon: '🌸', sh: 5, at: 'sakura', steps: [
    { k: 'talk', npc: 'sakura', text: 'Visit Yuki in Sakura Hills', say: [['sakura', 'The shard here is shy. It only shows itself to real best friends.'], ['sakura', 'Cook something nice. Then share it on the picnic mat, side by side.'], ['kitty', 'A quest where I EAT? Finally.']] },
    { k: 'flag', f: 'u.cook', text: 'Cook a meal', hint: 'Any campfire or kitchen. Pick strawberries or carrots at the farm.' },
    { k: 'flag', f: 'u.picnic', text: 'Sit together on the picnic mat', hint: 'Both sit down on the mat for a moment' },
    { k: 'talk', npc: 'sakura', text: 'Talk to Yuki', say: [['sakura', 'Did you see? It fell from the blossoms while you two were laughing.'], ['sakura', 'Keep it. And keep each other.']], shard: 1, gift: 60, item: ['treat', 2] }] },
  { id: 'final', name: 'The loneliest king', icon: '👑', need: 6, at: 'sky', steps: [
    { k: 'talk', npc: 'mayor', text: 'Bring all six shards to Mayor Bun', say: [['mayor', 'All six! But the heart will not beat. Grump still holds its spark.'], ['mayor', 'His Cloud Castle floats in the south-east. A wind lift by the shore carries you up.'], ['wolfie', 'Ready, tiny?'], ['kitty', 'Born ready. Hold my bow.']] },
    { k: 'flag', f: 'boss.on', text: 'Reach the Cloud Castle', hint: 'Take the wind lift on the south-east shore, or fly' },
    { k: 'flag', f: 'boss.sad', text: 'Calm King Grump down', hint: 'Jump over his shockwaves!' },
    { k: 'flag', f: 'boss.hug', text: 'Give Grump a hug', tip: 'hug' },
    { k: 'flag', f: 'u.party', text: 'Dance together at the village party', tip: 'dance' }] },
];

const S3 = [['u.kitten.', 'kitten'], ['u.baby.', 'babydino']];
export class Quests {
  constructor(G) { this.G = G; this.f = {}; this.track = 'hello'; this.npc = {}; this.props = []; this.spots = []; this.time = 0; this.picT = 0; }
  // ---------------------------------------------------------------- flags
  flag(k, inc) { const v = inc ? (this.f[k] || 0) + inc : 1; if (!inc && this.f[k]) return false; this.apply(k, v); this.G.net.post('fl', [k, inc ? inc : v, inc ? 1 : 0]); this.G.dirty = true; return true; }
  receive([k, v, inc]) { if (typeof k !== 'string') return; this.apply(k, inc ? (this.f[k] || 0) + v : Math.max(v, this.f[k] || 0)); this.G.dirty = true; }
  merge(o) { for (const k in o) if ((this.f[k] || 0) < o[k]) this.apply(k, o[k], true); }
  hash() { let h = 0; for (const k in this.f) { let q = 7; for (let i = 0; i < k.length; i++) q = (Math.imul(q, 31) + k.charCodeAt(i)) | 0; h = (h + Math.imul(q, this.f[k] + 1)) | 0; } return h; }
  apply(k, v, quiet) {
    const was = this.active().map((q) => q.id + this.stepOf(q)), old = this.f[k] || 0; this.f[k] = v; if (old && !/^n\./.test(k)) return; this.hook(k, quiet); if (quiet) return; const G = this.G;
    if (k.startsWith('sh.')) { G.audio.sfx('shard'); G.toast(`Heart shard ${this.shards()} of 6!`, '💗'); for (let i = 0; i < 6; i++) G.fx.later(i * 0.3, () => G.fx.hearts(G.me.pos, 6)); G.acts.bond(30); if (this.shards() === 6) G.fx.later(3, () => G.toast('The heart is whole! Go see Mayor Bun.', '👑')); }
    for (const q of QUESTS) if (this.done(q) && was.some((w) => w.startsWith(q.id))) { G.audio.sfx('quest'); G.banner('Quest complete', q.name); if (q.id === 'hello') this.autoTrack(); else if (this.track === q.id) this.autoTrack(); G.acts.memo('q.' + q.id); } else if (this.active().includes(q) && !was.includes(q.id + this.stepOf(q)) && was.some((w) => w.startsWith(q.id))) { G.audio.sfx('quest'); this.track = q.id; } G.ui.quest();
  }
  // World changes that follow from a flag. They are re-applied on load, never stored as edits.
  hook(k) {
    const w = this.G.world, S = w.spots, put = (l, id) => l.forEach(([x, y, z]) => w.set(x, y, z, id, { record: false })); const [a, b, c] = k.split('.');
    if (a === 'sh') put(S.heart.filter((h) => h[3] === +b), B.heart); if (k === 'c.ice') put(S.iceWall, 0); if (a === 'u' && b === 'baby') put(S.boulders[+c], 0); if (a === 'u' && b === 'braz') { const p = S.braziers[+c]; w.set(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]), B.campfire, { record: false }); }
    if (k === 'boss.hug') { const G = this.G; if (G.running && !G.loading) { G.banner('Grump joins the family', 'The Heart Crystal beats again!'); for (let i = 0; i < 26; i++) G.fx.later(i * 0.45, () => G.fx.firework(G.me.pos)); G.audio.sfx('shard'); G.fx.later(6, () => G.cutscene([['grump', 'You… hugged me? Nobody ever hugged me.'], ['kitty', 'You are very squishy. You are coming to our party.'], ['wolfie', 'It’s not a request, big guy.'], ['grump', 'I have a CROWN for occasions like this!']])); } }
  }
  count(pre) { let n = 0; for (const k in this.f) if (k.startsWith(pre)) n++; return n; }
  shards() { return this.count('sh.'); }
  stepDone(q, i) { const s = q.steps[i]; if (s.k === 'talk') return !!this.f[`t.${q.id}.${i}`]; if (s.k === 'count') return this.count(s.pre) >= s.n; return !!this.f[s.f]; }
  stepOf(q) { let i = 0; while (i < q.steps.length && this.stepDone(q, i)) i++; return i; }
  done(q) { return this.stepOf(q) >= q.steps.length; }
  open(q) { if (q.id === 'hello') return true; if (!this.done(QUESTS[0])) return false; return !q.need || this.shards() >= q.need; }
  active() { return QUESTS.filter((q) => this.open(q) && !this.done(q)); }
  get(id) { return QUESTS.find((q) => q.id === id); }
  autoTrack() { const a = this.active(), p = this.G.me && this.G.me.pos; if (!a.length) { this.track = null; return; } a.sort((x, y) => (this.stepOf(y) > 0) - (this.stepOf(x) > 0) || (p ? this.d2(x, p) - this.d2(y, p) : 0)); this.track = a[0].id; }
  d2(q, p) { const t = this.target(q); return t ? dist2(t[0], t[2], p.x, p.z) : 0; }
  current() { let q = this.track && this.get(this.track); if (!q || this.done(q) || !this.open(q)) { this.autoTrack(); q = this.track && this.get(this.track); } return q || null; }

  // Where the compass should point for a quest.
  target(q = this.current()) {
    if (!q) return null; const i = this.stepOf(q), s = q.steps[i], S = this.G.world.spots, me = this.G.me ? this.G.me.pos : { x: 192, z: 196 }; if (!s) return null; if (s.k === 'talk') return S.npc[s.npc];
    const near = (l, pre) => l.filter((_, j) => !this.f[pre + j]).sort((a, b) => dist2(a[0], a[2], me.x, me.z) - dist2(b[0], b[2], me.x, me.z))[0];
    if (s.pre === 'u.kitten.') return near([S.kitten0, S.kitten1, S.kitten2], s.pre); if (s.pre === 'u.pirate.') return S.ship; if (s.f === 'u.chest') return S.chest; if (s.f === 'c.ice') return S.ice; if (s.pre === 'u.braz.') return near(S.braziers, s.pre); if (s.f === 'sh.2') return S.iceShard; if (s.pre === 'u.baby.') return near(S.babies, s.pre); if (s.pre === 'c.roar.') return S.chomper; if (s.pre === 'u.rift.') return near(S.rifts, s.pre); if (s.f === 'sh.4') return S.emberShard; if (s.f === 'u.cook') return S.kitchen; if (s.f === 'u.picnic') return S.picnic; if (s.f === 'boss.on') return dist2(me.x, me.z, S.arena[0], S.arena[2]) < 45 && this.G.me.pos.y > 45 ? S.arena : S.lift; if (s.f && s.f.startsWith('boss')) return S.arena; if (s.f === 'u.party') return S.dance; if (s.tip === 'hug' && this.G.mate) { const p = this.G.mate.pos; return [p.x, p.y, p.z]; } return null;
  }

  // ---------------------------------------------------------------- setup
  init() {
    const G = this.G, S = G.world.spots; for (const k of [...Object.keys(S.npc), 'grump']) { const gr = k === 'grump', [x, y, z, yaw] = gr ? [S.dance[0] + 6.5, S.dance[1], S.dance[2] - 3, -1.2] : S.npc[k], r = makeMob(gr ? 'boss' : k); if (gr) r.g.scale.setScalar(0.62); r.g.position.set(x, y, z); r.g.rotation.y = yaw; G.scene.add(r.g); this.npc[k] = { k, r, x, y, z, yaw, home: yaw, time: rand(9), talk: 0, ...NPCS[k] }; }
    const act = (id) => () => { const q = this.get(id); return this.open(q) && !this.done(q); }, step = (id, i) => () => this.open(this.get(id)) && this.stepOf(this.get(id)) >= i;
    const spot = (o) => this.spots.push(o);
    spot({ id: 'k2', kind: 'dig', p: S.kitten2, r: 3, f: 'u.kitten.2', on: step('forest', 1), fx: 0xa8764f });
    [S.kitten0, S.kitten1].forEach((p, i) => spot({ id: 'k' + i, kind: 'cat', p, r: 1.15, f: 'u.kitten.' + i, on: step('forest', 1), touch: 1 }));
    spot({ id: 'ice', kind: 'fire', p: [S.ice[0], S.ice[1] + 1, S.ice[2] - 2.5], r: 3.5, f: 'c.ice', on: step('peaks', 1), hp: 3, fx: 0xbfe8ff, snd: 'ice' });
    S.braziers.forEach((p, i) => spot({ id: 'b' + i, kind: 'fire', p, r: 2, f: 'u.braz.' + i, on: step('peaks', 2), fx: 0xffb347, snd: 'fire' }));
    S.babies.forEach((p, i) => spot({ id: 'd' + i, kind: 'smash', p: [p[0], p[1] + 1, p[2]], r: 2.4, f: 'u.baby.' + i, on: step('dino', 1), hp: 2, fx: 0xb59a86, snd: 'boom' }));
    S.rifts.forEach((p, i) => spot({ id: 'r' + i, kind: 'hell', p: [p[0], p[1] + 1, p[2]], r: 2, f: 'u.rift.' + i, on: step('volcano', 1), hp: 3, fx: 0xb07ce8, snd: 'portal', rift: 1 }));
    spot({ id: 'roar', kind: 'roar', p: [S.chomper[0], S.chomper[1] + 3.4, S.chomper[2]], r: 4, f: null, on: () => step('dino', 2)() && this.count('c.roar.') < 3, roar: 1 }); void act;
    for (const s of this.spots) if (s.rift) { const r = new Rig(0.1); r.kind = 'x'; r.joint('root', null, 0, 0, 0, [[0, -9, 0, 9, 18, 0.6, '#3a1a5e', { glow: 1 }], [0, -7, 0.3, 6, 14, 0.6, '#8a4fe0', { glow: 1 }], [0, -5, 0.6, 3, 10, 0.6, '#e0b0ff', { glow: 1 }], [5, -4, 0, 1.4, 8, 0.8, '#ff5f9e', { glow: 1 }], [-5, -4, 0, 1.4, 8, 0.8, '#ff5f9e', { glow: 1 }]]); G.scene.add(r.g); r.g.position.set(...s.p); s.rig = r; }
    // kittens and baby dinos: waiting where they are lost, later playing at home
    for (let i = 0; i < 3; i++) this.prop('u.kitten.' + i, ['kitten', 'kitten1', 'kitten2'][i], S['kitten' + i], [S.npc.mama[0] - 1.5 + i * 1.4, 0, S.npc.mama[2] + 1.6], i === 2); for (let i = 0; i < 3; i++) this.prop('u.baby.' + i, 'babydino', S.babies[i], [S.nest[0] - 6 + i * 2, 0, S.nest[2] + 7]);
    const shard = (f, p, on) => { const r = new Rig(0.06); r.joint('root', null, 0, 0, 0, [[-2, 2, 0, 4, 3, 2.4, '#ff5f9e', { glow: 1 }], [2, 2, 0, 4, 3, 2.4, '#ff7fb0', { glow: 1 }], [0, 0, 0, 5, 3, 2.4, '#ff4f8b', { glow: 1 }], [0, -2, 0, 2.4, 2.4, 2.4, '#e03573', { glow: 1 }], [-2.4, 3.4, 0.9, 1.2, 1.2, 1, '#ffffff', { glow: 1 }]]); G.scene.add(r.g); this.props.push({ shard: 1, f, r, p, on }); }; shard('sh.2', S.iceShard, step('peaks', 3)); shard('sh.4', S.emberShard, step('volcano', 2));
    for (const k in this.f) this.hook(k); this.autoTrack();
  }
  prop(f, type, a, b, hidden) { const r = makeMob(type); this.G.scene.add(r.g); this.props.push({ f, r, a, b, hidden, time: rand(9), yaw: rand(6) }); }

  // An ability was used at a point. Returns true if a quest spot reacted.
  use(kind, p, r, by) {
    const G = this.G; let hit = false; if (kind === 'bonk' && by && by.form === 'demon') kind = 'hell';
    for (const s of this.spots) {
      if (s.touch || (s.f && this.f[s.f]) || !s.on()) continue; const ok = s.kind === kind || (kind === 'hell' && s.kind === 'fire'); const d = Math.hypot(p.x - s.p[0], (p.y - s.p[1]) * 0.7, p.z - s.p[2]); if (d > r + s.r) continue;
      if (!ok) { if (['bonk', 'claw', 'fire', 'smash', 'hell', 'bolt'].includes(kind) && by === G.me && !(s.nag > G.now)) { s.nag = G.now + 6; G.toast('That needs ' + SPOT_HINT[s.kind][1]); } continue; }
      if (s.roar) { if (s.cool > G.now) continue; s.cool = G.now + 2; const n = this.count('c.roar.') + 1; G.fx.later(1.3, () => { this.flag('c.roar.' + n); G.audio.sfx('growl'); const c = G.mobs.m.get('ch'); G.bubbleAt({ x: s.p[0], y: s.p[1] - 1, z: s.p[2] }, ['Hm. Not bad.', 'Wait. That was LOUD.', '…I think I need to sit down. You win!'][n - 1]); if (c) c.act = n < 3 ? { n: 'roar', t: 0, d: 1.2 } : { n: 'hurt', t: 0, d: 0.7 }; G.fx.shake = 0.4; }); return true; }
      hit = true; s.dmg = (s.dmg || 0) + 1; const q = { x: s.p[0], y: s.p[1], z: s.p[2] }; G.parts.burst(q, 14, { c: s.fx, s: 0.26, sp: 4 }); if (s.snd) G.fx.sound(s.snd, G.tmp(q)); if (s.dmg >= (s.hp || 1)) { G.parts.burst(q, 40, { c: s.fx, s: 0.34, sp: 7, up: 3 }); this.flag(s.f); if (s.f.includes('kitten') || s.f.includes('baby')) this.saved(s, by); }
    } return hit;
  }
  saved(s, by) { const G = this.G; G.audio.sfx('meow'); G.fx.hearts({ x: s.p[0], y: s.p[1], z: s.p[2] }, 14, 1); G.toast(s.f.includes('kitten') ? 'Kitten rescued!' : 'Baby dino is free!', '💞'); if (by) G.say(by, s.f.includes('kitten') ? 'Got you, little one!' : 'Run free, baby!'); G.acts.bond(5); }
  // What the computer friend could do nearby.
  assist(me, mate) { let b = null, bd = 17; for (const s of this.spots) { if ((s.f && this.f[s.f]) || !s.on()) continue; const [form] = SPOT_HINT[s.kind], d = Math.hypot(me.pos.x - s.p[0], me.pos.z - s.p[2]); if (d < bd && ({ kitty: ['cat', 'trex', 'siren'], wolfie: ['wolf', 'dragon', 'demon'] })[mate.who].includes(form)) { bd = d; b = { s, form, kind: s.kind, p: s.p }; } } if (!b && mate.who === 'wolfie') { const c = this.props.find((q) => q.f === 'sh.4'); if (c && c.on() && !this.f[c.f] && Math.hypot(me.pos.x - c.p[0], me.pos.z - c.p[2]) < bd) b = { s: c, form: 'demon', kind: 'fetch', p: c.p }; if (!b) for (const i of this.G.acts.xmarks) if (!this.G.acts.m.tre.got.includes(i)) { const p = this.G.acts.spots()[i], d = Math.hypot(me.pos.x - p[0], me.pos.z - p[2]); if (d < Math.min(bd, 9)) { bd = d; b = { s: p, form: 'wolf', kind: 'dig', p }; } } } return b; }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const G = this.G, T = (this.time += dt), me = G.me, S = G.world.spots, cp = G.cam.position;
    for (const k in this.npc) { const n = this.npc[k], d = dist2(cp.x, cp.z, n.x, n.z); n.r.g.visible = d < G.q.mobs + 15 && this.home(k); if (!n.r.g.visible) continue; n.time += dt; const a = G.mobs.nearest({ x: n.x, y: n.y, z: n.z }, 7)[0], want = a ? Math.atan2(a.pos.x - n.x, a.pos.z - n.z) : n.home; n.yaw = dampA(n.yaw, want, 5, dt); n.r.g.rotation.y = n.yaw; n.talk = Math.max(0, n.talk - dt); const party = this.f['boss.hug'] || k === 'dj'; const ns = { time: n.time, sp: 0, gnd: true, vy: 0, look: a ? clamp((a.pos.y + a.h - n.y - 1.1) / 4, -0.4, 0.4) : 0, lookY: a ? clamp(wrapA(want - n.yaw), -1, 1) : 0, turn: 0, talk: n.talk > 0, act: null, emo: n.talk > 0 ? null : party && !a ? { n: 'dance', t: 0.5 } : a && n.greet > 0 ? { n: 'wave', t: 0.5 } : null }; if (n.r.kind === 'biped' || animateMob(n.r, ns, dt)) animate(n.r, ns, dt); if (a && !n.seen) { n.seen = 1; n.greet = 1.6; } else if (!a) n.seen = 0; n.greet = Math.max(0, (n.greet || 0) - dt); }
    for (const p of this.props) { if (p.shard) { const on = p.on() && !this.f[p.f]; p.r.g.visible = on; if (!on) continue; p.r.g.position.set(p.p[0], p.p[1] + 0.9 + Math.sin(T * 2) * 0.15, p.p[2]); p.r.g.rotation.y = T * 1.4; if (Math.random() < dt * 8) G.parts.add({ x: p.p[0] + rand(-0.6, 0.6), y: p.p[1] + rand(0.2, 1.6), z: p.p[2] + rand(-0.6, 0.6), vy: 0.6, c: 0xff8fb8, icon: 'spark', s: 0.22, life: 0.9 }); for (const a of [me, G.mate]) if (a && !a.remote && Math.hypot(a.pos.x - p.p[0], a.pos.y + a.h * 0.4 - p.p[1] - 0.8, a.pos.z - p.p[2]) < 1.5 + a.F.hw && (a === me || p.wait > 5)) this.flag(p.f); if (G.mate && !G.mate.remote && dist2(me.pos.x, me.pos.z, p.p[0], p.p[2]) < 14) p.wait = (p.wait || 0) + dt; continue; }
      const got = this.f[p.f], q = got ? p.b : p.a; if (got && !p.by) { p.by = 1; p.b[1] = G.world.ground(Math.floor(p.b[0]), Math.floor(p.b[2]), 45); } const vis = dist2(cp.x, cp.z, q[0], q[2]) < G.q.mobs && !(p.hidden && !got); p.r.g.visible = vis; if (!vis) continue; p.time += dt; const hop = got ? Math.max(0, Math.sin(p.time * 3 + p.yaw)) * 0.2 : 0; p.r.g.position.set(q[0], q[1] + hop, q[2]); p.r.g.rotation.y = got ? p.yaw + Math.sin(p.time * 0.5) * 2 : p.yaw + Math.sin(p.time) * 0.4; const s = { time: p.time, sp: got ? 1 : 0, gnd: true, vy: 0, happy: got, look: 0, lookY: 0, turn: 0 }; if (animateMob(p.r, s, dt)) animate(p.r, s, dt); if (!got && Math.random() < dt * 1.2) G.parts.add({ x: q[0], y: q[1] + 0.8, z: q[2], vy: 0.6, c: 0x8fd4ff, icon: 'drop', s: 0.14, life: 0.8 }); }
    for (const s of this.spots) { const on = s.on() && !(s.f && this.f[s.f]); if (s.rig) { s.rig.g.visible = on || (!this.f[s.f] && dist2(cp.x, cp.z, s.p[0], s.p[2]) < 90); s.rig.g.rotation.y = T * 0.9; s.rig.g.scale.setScalar(1 + Math.sin(T * 5) * 0.06); if (s.rig.g.visible && Math.random() < dt * 10) G.parts.add({ x: s.p[0] + rand(-1, 1), y: s.p[1] + rand(-1, 1), z: s.p[2] + rand(-1, 1), vy: 1, c: 0xb07ce8, s: 0.18, life: 0.8 }); }
      if (!on) continue; if (s.touch) for (const a of [me, G.mate]) if (a && !a.remote && a.form === 'cat' && Math.hypot(a.pos.x - s.p[0], (a.pos.y - s.p[1]) * 1.2, a.pos.z - s.p[2]) < s.r) { this.flag(s.f); this.saved(s, a); } if (s.id === 'k2' && Math.random() < dt * 5) G.parts.add({ x: s.p[0] + rand(-0.6, 0.6), y: s.p[1], z: s.p[2] + rand(-0.6, 0.6), vy: 1.2, g: -4, c: 0xa8764f, s: 0.13, life: 0.5 }); }
    // places that react to simply being there
    const fin = this.get('final'); if (this.open(fin) && this.stepOf(fin) === 1 && me.pos.y > 50 && dist2(me.pos.x, me.pos.z, S.arena[0], S.arena[2]) < 13) this.flag('boss.on');
    const m = G.mate, both = m && dist2(me.pos.x, me.pos.z, m.pos.x, m.pos.z) < 5; if (step3(this, 'sakura', 2) && both && dist2(me.pos.x, me.pos.z, S.picnic[0], S.picnic[2]) < 3.4 && isSit(me) && (isSit(m) || !m.remote)) { this.picT += dt; if (Math.random() < dt * 4) G.fx.hearts(me.pos, 1); if (this.picT > 5) { this.flag('u.picnic'); G.fx.hearts(me.pos, 20); G.fx.hearts(m.pos, 20); G.acts.bond(25); } }
    if (step3(this, 'final', 4) && both && dist2(me.pos.x, me.pos.z, S.dance[0], S.dance[2]) < 9 && isDance(me)) { this.partyT = (this.partyT || 0) + dt; if (this.partyT > 3) { this.flag('u.party'); G.acts.bond(60); for (let i = 0; i < 30; i++) G.fx.later(i * 0.4, () => G.fx.firework(me.pos)); G.fx.later(5, () => G.cutscene([['mayor', 'The heart is beating! Look at it! LOOK AT IT!'], ['kitty', 'We did it, Wolfie. Best team ever.'], ['wolfie', 'Always were, tiny.'], ['mayor', 'The island is yours to enjoy. Build, race, fish, nap. Together, always.']], true)); } }
  }
  // ---------------------------------------------------------------- talking
  talkTo(k) {
    const G = this.G, n = this.npc[k]; for (const q of this.active()) { const i = this.stepOf(q), s = q.steps[i]; if (s.k === 'talk' && s.npc === k) { G.cutscene(s.say, false, () => { this.flag(`t.${q.id}.${i}`); this.track = this.done(q) ? this.track : q.id; if (s.gift) G.acts.coins(s.gift); if (s.item) G.acts.give(...s.item); if (s.shard) this.flag('sh.' + q.sh); G.ui.quest(); }); return; } }
    n.li = ((n.li ?? -1) + 1) % n.idle.length; const q = this.active().find((x) => x.steps[this.stepOf(x)].npc === k || (x.at && G.world.spots.npc[k] && x.steps[0].npc === k)); const st = q && q.steps[this.stepOf(q)]; const line = st && st.hint ? st.text + '. ' + st.hint + '.' : n.idle[n.li]; G.cutscene([[k, line]], false, null, n.act ? [[n.actL, () => G.acts.service(n.act)], ['Bye!', null]] : null);
  }
  home(k) { return k !== 'grump' || !!this.f['boss.hug']; }
  wants(k) { return this.active().some((q) => { const s = q.steps[this.stepOf(q)]; return s.k === 'talk' && s.npc === k; }); }
}
const step3 = (Q, id, i) => { const q = Q.get(id); return Q.open(q) && Q.stepOf(q) === i; };
export const isSit = (a) => !!(a.sit || (a.emo && a.emo.n === 'sit')); export const isDance = (a) => !!(a.emo && a.emo.n.startsWith('dance'));
void S3;
