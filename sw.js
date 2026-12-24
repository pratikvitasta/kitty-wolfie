// Keeps a copy of the game so it also opens without internet.
// Online: always asks the server first, so a new version shows up on the next load.
const CACHE = 'kw-2';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'vendor/three.module.min.js',
  'fonts/nunito-600.woff2', 'fonts/nunito-800.woff2', 'fonts/pixelify-600.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['abilities', 'activities', 'actor', 'anim', 'audio', 'blocks', 'buddy', 'build', 'characters', 'dance', 'dom', 'fx', 'input', 'main', 'mesher', 'mobrigs', 'mobs', 'mqtt', 'net', 'panels', 'playout', 'portraits', 'quests', 'render', 'rig', 'structures', 'title', 'ui', 'util', 'world'].map((f) => `src/${f}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kw-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate', home = new URL('./', location.href).pathname; if (page && u.pathname !== home && u.pathname !== home + 'index.html') return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = page ? './' : e.request;
    const net = fetch(page ? e.request.url : e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; });
    const old = await c.match(key, { ignoreSearch: true }); if (!old) return net;
    // a very slow connection should not keep anyone waiting
    return Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 6000))]);
  })());
});
