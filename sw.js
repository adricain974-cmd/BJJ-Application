/* Plan de jeu BJJ : fonctionne hors connexion.
   Fichiers du site : réseau d'abord (les mises à jour arrivent tout de suite), copie en cache si pas de réseau.
   Firebase et polices : cache d'abord. */
const CACHE = 'bjj-v3';
const FB = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const CORE = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png'];
const EXT = ['app', 'auth', 'firestore'].map(n => FB + n + '-compat.js');

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    ...CORE.map(u => c.add(u).catch(() => {})),
    ...EXT.map(u => fetch(u, {mode: 'no-cors'}).then(r => c.put(u, r)).catch(() => {}))
  ])));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) e.respondWith(netFirst(r));
  else if ((u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(cacheFirst(r));
  // tout le reste (connexion, base de données) passe directement par le réseau
});
async function netFirst(r) {
  const c = await caches.open(CACHE);
  const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
  net.catch(() => {});
  try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]); }
  catch (_) {
    const hit = (await c.match(r, {ignoreSearch: true})) || (r.mode === 'navigate' ? await c.match('./') : null);
    return hit || net;
  }
}
async function cacheFirst(r) {
  const c = await caches.open(CACHE), hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok || res.type === 'opaque') c.put(r, res.clone());
  return res;
}
