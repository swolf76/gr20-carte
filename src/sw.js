/* Coquille de l'application et tuiles déjà vues ou enregistrées : disponibles hors connexion. */
const V = 'gr20-app-__HASH__', T = 'gr20-tuiles', VUES = 'gr20-vues', MAX = 1500;
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'data.js', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png', 'icon-512.png'];
const HOSTS = ['data.geopf.fr', 'tiles.mapterhorn.com', 'a.tile.opentopomap.org', 'b.tile.opentopomap.org', 'c.tile.opentopomap.org'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gr20-app-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
let count = 0;
async function tile(req) {
  const hit = await (await caches.open(T)).match(req.url) || await (await caches.open(VUES)).match(req.url); if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) { const c = await caches.open(VUES); await c.put(req.url, r.clone()).catch(() => {}); if (++count % 100 === 0) { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - MAX))) await c.delete(x); } }
  return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  if (HOSTS.includes(u.hostname)) e.respondWith(tile(e.request));
  else if (u.origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
