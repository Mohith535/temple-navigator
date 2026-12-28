// App-shell cache so the app opens offline. Map tiles are cross-origin and are not cached here (offline tiles = later phase).
const V = 'tn-1.9.0', SHELL = ['./', 'index.html', 'style.css', 'core.js', 'plan.js', 'places.js', 'places.txt', 'hazards.txt', 'mapstyle.js', 'route.js', 'guide.js', 'xlsxw.js', 'store.js', 'demo.js', 'app.js', 'ui-temple.js', 'ui-visit.js', 'ui-plan.js', 'ui-tour.js', 'ui-more.js', 'ui-nav.js', 'ui-details.js', 'ui-find.js', 'ui-trip.js', 'ui-route.js', 'ui-safe.js', 'native.js', 'icon.svg', 'manifest.webmanifest', 'lib/maplibre-gl.js', 'lib/pmtiles.js', 'lib/maplibre-gl.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first so edits to the app show up immediately; cache is the offline fallback
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
