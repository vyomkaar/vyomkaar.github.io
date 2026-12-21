/* Bhaada · offline copy. The game's files are stored when the worker installs, so it plays offline from the first
 * visit. On the public site every script and stylesheet has a stamped name (main.js?v=<hash>, added by the build,
 * which also stamps the list below and names the cache after the build). A stamped file never changes under that
 * name, so it comes straight from the cache; fonts too. Pages, the manifest and icons go to the network first and ask
 * the server whether they changed, so a new version arrives whole. Only the game's own files are handled. */
const CACHE = 'bhaada-0cecb59f';
const FONTS = ['mukta-400', 'mukta-500', 'mukta-600', 'mukta-700', 'rozha-one-400', 'khand-500', 'khand-600', 'yatra-one-400']
  .flatMap((f) => [`fonts/${f}-latin.woff2`, `fonts/${f}-devanagari.woff2`]);   // latin-ext is stored when first used
const FILES = ['./', 'style.css?v=ee700b59', 'fonts/fonts.css?v=64835bc1', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'js/boot.js?v=376b02bc', 'js/main.js?v=376b02bc', 'js/cities.js?v=376b02bc', 'js/garage.js?v=376b02bc', 'js/daily.js?v=376b02bc', 'js/endless.js?v=376b02bc', 'js/mumbai.js?v=376b02bc', 'js/mumbai-art.js?v=376b02bc', 'js/world.js?v=376b02bc',
  'js/jobs.js?v=376b02bc', 'js/tuning.js?v=376b02bc', 'js/draw.js?v=376b02bc', 'js/scenery.js?v=376b02bc', 'js/cattle.js?v=376b02bc', 'js/dash.js?v=376b02bc', 'js/audio.js?v=376b02bc', 'js/bot.js?v=376b02bc', 'js/crossing.js?v=376b02bc',
  'js/riddle-art.js?v=376b02bc', 'js/gully.js?v=376b02bc', 'js/gully-ui.js?v=376b02bc', 'js/extras.js?v=376b02bc', 'js/festivals.js?v=376b02bc', 'js/lang.js?v=376b02bc', 'js/vendor/planck.mjs?v=49a686ad', 'about/', 'about/about.css?v=a91cd805', ...FONTS];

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
