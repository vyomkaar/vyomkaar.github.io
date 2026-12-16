/* Chhaap · offline copy. The game's files are stored when the worker installs, so it plays offline from the first
 * visit. On the public site every script and stylesheet has a stamped name (core.js?v=<hash>, added by the build,
 * which also stamps the list below and names the cache after the build). A stamped file never changes under that
 * name, so it comes straight from the cache; fonts too. Pages, the manifest and icons go to the network first and ask
 * the server whether they changed, so a new version arrives whole. Only the game's own files are handled. */
const CACHE = 'chhaap-5d80f6d5';
const FONTS = ['martel-400', 'martel-600', 'mukta-400', 'mukta-500', 'mukta-600', 'mukta-700', 'rozha-one-400']
  .flatMap(f => [`fonts/${f}-latin.woff2`, `fonts/${f}-devanagari.woff2`]);   // latin-ext is stored when first used
const FILES = ['./', 'style.css?v=87fd01f8', 'fonts/fonts.css?v=1a97b5d2', 'icon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/core.js?v=77b82ce9', 'js/art/art.js?v=285c4faf', 'js/art/scenes.js?v=6f02963a', 'js/art/scenes-process.js?v=f5f5389e', 'js/art/motifs-more.js?v=6a0878ce', 'js/art/scenes-story.js?v=210bf371',
  'js/audio.js?v=d42316b9', 'js/audio-music.js?v=f5ed5b61', 'js/audio-story.js?v=dc6f341d', 'js/data/orders.js?v=ca9934dc', 'js/data/script.js?v=3bbe9b91', 'js/cloth.js?v=5763335a', 'js/score.js?v=9a12b02a',
  'js/workshop.js?v=48efd279', 'js/workshop-rules.js?v=f216cdd3', 'js/teach.js?v=9ef7ed86', 'js/feedback.js?v=5e74e5d6', 'js/ambient.js?v=8e9830bd', 'js/line.js?v=dbc0ee61', 'js/process.js?v=5b6244a5', 'js/ui.js?v=4c1317e7', 'js/story.js?v=87b507de', 'js/carve.js?v=c97517ef', 'js/meta.js?v=ce2ee1f2', 'js/daily.js?v=2034e38b',
  'js/creator.js?v=cd407839', 'js/main.js?v=9ff8faab', 'about/', 'about/about.css?v=a91cd805', ...FONTS];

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
  if (url.searchParams.has('v') || url.pathname.includes('/fonts/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || Response.error())));
    return;
  }
  // anything else is kept under its plain name, so one copy of each is stored (the newest)
  const key = req.mode === 'navigate' ? req : url.origin + url.pathname;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
