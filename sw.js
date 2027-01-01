// Works offline. The network is tried first so updates arrive; the saved copy covers the rest.
const CACHE = 'tiny-life-5';
const FILES = ['./', 'index.html', 'css/style.css', 'css/owner.css', 'manifest.webmanifest', 'fonts/zen-maru-gothic-latin-500-normal.woff2', 'fonts/zen-maru-gothic-latin-700-normal.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['main', 'ui', 'store', 'schedule', 'daylight', 'weather', 'brain', 'character', 'props', 'world', 'city', 'layout', 'util', 'audio', 'art-bedroom', 'art-kitchen', 'owner', 'owner-state', 'visitors'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tiny-life-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith((async () => {
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(u.origin + u.pathname, copy)); } return r; });
    net.catch(() => {});
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))]); } catch { return (await saved()) || net; }
  })());
});
