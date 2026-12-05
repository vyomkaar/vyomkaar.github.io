/* Chhaap · offline copy. The game's files are stored when the worker installs, so the game plays offline from the
 * first visit. Requests go to the network first, so a new version is always picked up when online, and whatever was
 * last fetched is kept. Only the game's own files and its fonts are handled. */
const CACHE = 'chhaap-v2';
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Martel:wght@400;600&family=Mukta:wght@400;500;600;700&family=Rozha+One&display=swap';
const FILES = ['./', 'style.css', 'icon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/core.js', 'js/art/art.js', 'js/art/scenes.js', 'js/art/scenes-process.js', 'js/art/motifs-more.js', 'js/art/scenes-story.js',
  'js/audio.js', 'js/audio-music.js', 'js/audio-story.js', 'js/data/orders.js', 'js/data/script.js', 'js/cloth.js', 'js/score.js',
  'js/workshop.js', 'js/workshop-rules.js', 'js/process.js', 'js/ui.js', 'js/story.js', 'js/carve.js', 'js/meta.js', 'js/daily.js',
  'js/creator.js', 'js/main.js', 'about/', 'about/about.css'];

// The fonts are a nicety: if they cannot be stored the game still installs and falls back to system fonts.
async function storeFonts(cache) {
  try {
    const css = await fetch(FONTS_CSS); if (!css.ok) return;
    await cache.put(FONTS_CSS, css.clone());
    const urls = [...(await css.text()).matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
    await Promise.all(urls.map(u => fetch(u).then(r => r.ok && cache.put(u, r)).catch(() => {})));
  } catch (e) { /* offline or blocked: fonts are fetched again on the next visit */ }
}

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES).then(() => storeFonts(c))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('chhaap-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL(self.registration.scope);
  const ours = url.origin === scope.origin && url.pathname.startsWith(scope.pathname), fonts = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!ours && !fonts) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(hit => hit || (req.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
