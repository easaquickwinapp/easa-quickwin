// Offline cache for the installed web app (https hosting only; ignored in previews and in the Android/Windows apps)
const C = 'easa-qw-v2.1.0';
const FILES = ['./', './index.html', './app.js', './pics.js', './i18n.js', './values.js', './data.js', './lang-en.js', './lang-fr.js', './lang-de.js', './lang-es.js', './lang-nl.js', './lang-it.js', './lang-ar.js', './country-names.js', './rates.js',
  './logo.jpg', './icon-180.png', './icon-192.png', './icon-512.png', './manifest.webmanifest', './html2pdf.bundle.min.js', './archivo-latin.woff2', './archivo-latin-ext.woff2', './noto-sans-arabic.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /version\.json|values\.json/.test(u.pathname)) return;   // update checks always go to the network
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r;
  })));
});
