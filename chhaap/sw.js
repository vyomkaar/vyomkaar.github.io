/* Chhaap · offline copy. The game's files are stored when the worker installs, so the game plays offline from the
 * first visit. Requests go to the network first and always ask the server whether a file changed (not the browser's
 * own cache), so an update arrives whole rather than half old, half new; whatever was last fetched is kept. Only the game's own files are handled; everything, fonts included, is served from this site. */
const CACHE = 'chhaap-v8';
const FONTS = ['martel-400', 'martel-600', 'mukta-400', 'mukta-500', 'mukta-600', 'mukta-700', 'rozha-one-400']
  .flatMap(f => [`fonts/${f}-latin.woff2`, `fonts/${f}-devanagari.woff2`]);   // latin-ext is stored when first used
const FILES = ['./', 'style.css', 'fonts/fonts.css', 'icon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/core.js', 'js/art/art.js', 'js/art/scenes.js', 'js/art/scenes-process.js', 'js/art/motifs-more.js', 'js/art/scenes-story.js',
  'js/audio.js', 'js/audio-music.js', 'js/audio-story.js', 'js/data/orders.js', 'js/data/script.js', 'js/cloth.js', 'js/score.js',
  'js/workshop.js', 'js/workshop-rules.js', 'js/teach.js', 'js/feedback.js', 'js/ambient.js', 'js/line.js', 'js/process.js', 'js/ui.js', 'js/story.js', 'js/carve.js', 'js/meta.js', 'js/daily.js',
  'js/creator.js', 'js/main.js', 'about/', 'about/about.css', ...FONTS];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('chhaap-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  // the built site stamps links with ?v=<hash>: a file is kept under its plain name, so one copy of each is stored
  // (the newest) and offline it is found whatever stamp the page asks for
  const key = req.mode === 'navigate' ? req : url.origin + url.pathname;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
