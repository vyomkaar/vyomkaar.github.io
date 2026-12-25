/* Bhaada · offline copy. The game's files are stored when the worker installs, so it plays offline from the first
 * visit. On the public site every script and stylesheet has a stamped name (main.js?v=<hash>, added by the build,
 * which also stamps the list below and names the cache after the build). A stamped file never changes under that
 * name, so it comes straight from the cache; fonts too. Pages, the manifest and icons go to the network first and ask
 * the server whether they changed, so a new version arrives whole. Only the game's own files are handled. */
const CACHE = 'bhaada-6d1f37cd';
const FONTS = ['mukta-400', 'mukta-500', 'mukta-600', 'mukta-700', 'rozha-one-400', 'khand-500', 'khand-600', 'yatra-one-400']
  .flatMap((f) => [`fonts/${f}-latin.woff2`, `fonts/${f}-devanagari.woff2`]);   // latin-ext is stored when first used
const FILES = ['./', 'style.css?v=ee700b59', 'fonts/fonts.css?v=64835bc1', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'js/boot.js?v=06519bb9', 'js/main.js?v=06519bb9', 'js/cities.js?v=06519bb9', 'js/garage.js?v=06519bb9', 'js/daily.js?v=06519bb9', 'js/endless.js?v=06519bb9', 'js/mumbai.js?v=06519bb9', 'js/mumbai-art.js?v=06519bb9', 'js/world.js?v=06519bb9',
  'js/jobs.js?v=06519bb9', 'js/tuning.js?v=06519bb9', 'js/draw.js?v=06519bb9', 'js/scenery.js?v=06519bb9', 'js/cattle.js?v=06519bb9', 'js/dash.js?v=06519bb9', 'js/audio.js?v=06519bb9', 'js/bot.js?v=06519bb9', 'js/crossing.js?v=06519bb9',
  'js/riddle-art.js?v=06519bb9', 'js/gully.js?v=06519bb9', 'js/gully-ui.js?v=06519bb9', 'js/extras.js?v=06519bb9', 'js/festivals.js?v=06519bb9', 'js/lang.js?v=06519bb9', 'js/vendor/planck.mjs?v=49a686ad', 'about/', 'about/about.css?v=a91cd805', ...FONTS];

self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => (k.startsWith('bhaada-') || k.startsWith('overload-')) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (url.searchParams.has('v') || url.pathname.includes('/fonts/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error())));
    return;
  }
  // anything else is kept under its plain name, so one copy of each is stored (the newest)
  const key = req.mode === 'navigate' ? req : url.origin + url.pathname;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
