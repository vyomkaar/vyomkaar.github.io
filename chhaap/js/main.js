/* Chhaap · start-up: load the save, start the app, warm the scene caches, and (on the public site only) keep a
 * copy of the game for playing offline. Kept out of index.html so the page can run under a strict
 * Content-Security-Policy with no inline script. */
(function () {
  'use strict';
  CH.save.load();
  const st = CH.save.settings;
  CH.App.init(); CH.UI.init();
  CH.sfx('setVolume', st.sfx, st.music);
  const prewarm = () => { // build the scene caches while the player reads the title
    const S = window.ChhaapScenes; if (!S || !S.prewarm) return;
    ['courtyard', 'bhatti', 'vat', 'wash', 'courtyard:evening', 'sun', 'carve', 'courtyard:night', 'wedding'].forEach((n, i) => setTimeout(() => { try { S.prewarm([n], CH.App.GW, CH.App.H); } catch (e) { /* drawn on demand instead */ } }, 400 + i * 250));
  };
  const start = () => {
    if (!(CH.Creator && CH.Creator.on && CH.Creator.start())) CH.Flow.home();
    prewarm();
    try { window.claude && window.claude.hot && window.claude.hot.ready && window.claude.hot.ready(); } catch (e) { /* not in an artifact */ }
  };
  (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(start, start);

  // offline play, on the public site only (never in previews or on a local server)
  if ('serviceWorker' in navigator && location.protocol === 'https:' && /\.github\.io$/.test(location.hostname)) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* online only, then */ }); });
  }
})();
