// Service worker van de Vertrektool Rijnmond: werkt zonder internet (ONTWERP §8).
// Pagina en modelgegevens: eerst het netwerk, anders de bewaarde versie. Kaarttegels: bewaarde versie eerst.
const VERSIE = 'rijnmond-1.1-1';
const PAGINA = ['./', './index.html', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSIE).then(c => c.addAll(PAGINA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rijnmond-') && k !== VERSIE && k !== 'rijnmond-tegels').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function netwerkEerst(req, naam = VERSIE) {
  const c = await caches.open(naam);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
  catch (e) { const oud = await c.match(req, { ignoreSearch: req.mode === 'navigate' }); if (oud) return oud; throw e; }
}
async function bewaardEerst(req) {
  const c = await caches.open('rijnmond-tegels'), oud = await c.match(req);
  if (oud) return oud;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) e.respondWith(netwerkEerst(req));
  else if (/arcgisonline\.com|openseamap\.org/.test(u.hostname)) e.respondWith(bewaardEerst(req));
});
