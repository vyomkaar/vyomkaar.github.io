/* Bhaada · offline copy. The game's files are stored when the worker installs, so it plays offline from the first
 * visit. Requests go to the network first and ask the server whether a file changed (not the browser's own cache), so
 * an update arrives whole rather than half old, half new; whatever was last fetched is kept. Only the game's own files
 * are handled; everything, fonts included, is served from this site. */
const CACHE = 'bhaada-v2';
const FONTS = ['mukta-400', 'mukta-500', 'mukta-600', 'mukta-700', 'rozha-one-400', 'khand-500', 'khand-600', 'yatra-one-400']
  .flatMap((f) => [`fonts/${f}-latin.woff2`, `fonts/${f}-devanagari.woff2`]);   // latin-ext is stored when first used
const FILES = ['./', 'style.css', 'fonts/fonts.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'js/boot.js', 'js/main.js', 'js/cities.js', 'js/garage.js', 'js/daily.js', 'js/endless.js', 'js/mumbai.js', 'js/mumbai-art.js', 'js/world.js',
  'js/jobs.js', 'js/tuning.js', 'js/draw.js', 'js/scenery.js', 'js/cattle.js', 'js/dash.js', 'js/audio.js', 'js/bot.js', 'js/crossing.js',
  'js/riddle-art.js', 'js/gully.js', 'js/gully-ui.js', 'js/vendor/planck.mjs', 'about/', 'about/about.css', ...FONTS];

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
  // the built site stamps links with ?v=<hash>: a file is kept under its plain name, so one copy of each is stored
  // (the newest) and offline it is found whatever stamp the page asks for
  const key = req.mode === 'navigate' ? req : url.origin + url.pathname;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
