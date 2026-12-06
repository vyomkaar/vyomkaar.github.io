/* Chhaap · core: namespace, helpers, saves, the app loop and input.
 * Every other engine file adds to window.CH. Art (ChhaapArt / ChhaapScenes) and audio (Sfx) are optional at
 * runtime: the engine guards every call so a missing or failing module never stops play. */
(function () {
  'use strict';
  const CH = window.CH = {};
  const TAU = Math.PI * 2;

  // ---------- helpers
  const U = CH.U = {
    TAU,
    clamp: (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    ease: {
      out: t => 1 - Math.pow(1 - t, 3),
      inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      back: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    },
    rng(seed) { // mulberry32
      let s = (seed >>> 0) || 1;
      return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    },
    pick: (arr, r = Math.random) => arr[Math.floor(r() * arr.length) % arr.length],
    hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; },
    mix(h1, h2, t) {
      const a = U.hex(h1), b = U.hex(h2), k = U.clamp(t);
      return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')';
    },
    mixHex(h1, h2, t) {
      const a = U.hex(h1), b = U.hex(h2), k = U.clamp(t), c = i => Math.round(a[i] + (b[i] - a[i]) * k).toString(16).padStart(2, '0');
      return '#' + c(0) + c(1) + c(2);
    },
    // sRGB (0..255) → CIE Lab, for perceptual colour comparison in scoring
    lab(r, g, b) {
      const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const R = f(r), G = f(g), B = f(b);
      let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
      const h = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
      x = h(x); y = h(y); z = h(z);
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    },
    canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; },
    inRect: (x, y, r, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad,
  };

  // ---------- guarded bridges to the art and audio modules
  CH.sfx = function (name, ...args) {
    try { const S = window.Sfx, f = S && S[name]; if (typeof f === 'function') return f.apply(S, args); } catch (e) { /* audio must never break play */ }
    return undefined;
  };
  CH.art = () => window.ChhaapArt || null;
  CH.scenes = () => window.ChhaapScenes || null;
  CH.tryDraw = function (fn) { try { fn(); return true; } catch (e) { if (!CH._warned) { CH._warned = true; console.warn('[chhaap] art draw failed', e); } return false; } };

  // ---------- saves (localStorage, validated on load)
  const SAVE_KEY = 'vyomkaar:chhaap:v1';
  const DEFAULTS = { seals: {}, best: {}, settings: { sfx: 0.9, music: 0.55, reduced: false, assist: true, left: false }, reached: 0, pos: 0, finished: false, blocks: [], colours: [], carve: null, daily: null, taught: [], line: {} };
  CH.save = {
    data: JSON.parse(JSON.stringify(DEFAULTS)),
    load() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { raw = null; }
      try { this.data.settings.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* older browsers */ }
      if (!raw || typeof raw !== 'object') return;
      const d = this.data, s = raw.settings || {};
      for (const k of ['sfx', 'music']) if (typeof s[k] === 'number' && s[k] >= 0 && s[k] <= 1) d.settings[k] = s[k];
      for (const k of ['reduced', 'assist', 'left']) if (typeof s[k] === 'boolean') d.settings[k] = s[k];
      if (raw.seals && typeof raw.seals === 'object') for (const k in raw.seals) { const v = raw.seals[k]; if (Array.isArray(v) && v.length === 3) d.seals[k] = v.map(Boolean); }
      if (raw.best && typeof raw.best === 'object') for (const k in raw.best) { const v = raw.best[k]; if (typeof v === 'number' && v >= 0 && v <= 3) d.best[k] = v; }
      if (Number.isInteger(raw.reached) && raw.reached >= 0 && raw.reached < 64) d.reached = raw.reached;
      // pos: where Continue picks up; reached: the furthest the story has been (it unlocks the orders). Older saves had only reached.
      d.pos = Number.isInteger(raw.pos) && raw.pos >= 0 && raw.pos <= d.reached ? raw.pos : d.reached;
      if (raw.finished === true) d.finished = true;
      const words = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && /^[a-z]{2,12}$/.test(x)).slice(0, 32) : [];
      d.blocks = words(raw.blocks); d.colours = words(raw.colours); d.taught = words(raw.taught);
      const cv = raw.carve; if (cv && typeof cv.cells === 'string' && /^[01]{81}$/.test(cv.cells) && Number.isInteger(cv.v) && cv.v > 0 && cv.v < 1e6) d.carve = { cells: cv.cells, v: cv.v };
      const ln = raw.line, num = v => typeof v === 'number' && isFinite(v); // the cloth line: rebuilt and drawn, so every field is checked
      if (ln && typeof ln === 'object') for (const k in ln) {
        const e = ln[k], n = Number(k); if (!Number.isInteger(n) || n < 1 || n > 12 || !e || !Array.isArray(e.prints) || e.prints.length > 240) continue;
        const prints = [];
        for (const q of e.prints) {
          if (!q || typeof q.motif !== 'string' || !/^[a-z-]{2,16}$/.test(q.motif) || !/^(syahi|begar|dabu|iron)$/.test(q.paste) || !/^(solid|rekh|datta)$/.test(q.part || 'solid')) continue;
          if (!num(q.x) || !num(q.y) || !num(q.size) || q.size <= 0 || q.size > 1500) continue;
          const p = { motif: q.motif, part: q.part || 'solid', paste: q.paste, x: q.x, y: q.y, size: q.size };
          for (const f of ['rot', 'alpha', 'mottle', 'speckle', 'seed', 'clog', 'bleed', 'sawdust', 'dipsBefore', 'round']) if (num(q[f])) p[f] = q[f];
          for (const f of ['halo', 'cracked', 'pre', 'spot']) if (q[f] === true) p[f] = true;
          if (q.ghost && num(q.ghost.dx) && num(q.ghost.dy)) p.ghost = { dx: q.ghost.dx, dy: q.ghost.dy };
          if (q.pale && num(q.pale.qx) && num(q.pale.qy) && num(q.pale.amt)) p.pale = { qx: q.pale.qx, qy: q.pale.qy, amt: q.pale.amt };
          if (Array.isArray(q.smear) && q.smear.length === 2 && q.smear.every(num)) p.smear = q.smear.slice();
          prints.push(p);
        }
        const t = e.tone && typeof e.tone === 'object' ? e.tone : null;
        d.line[n] = { n, count: Number.isInteger(e.count) ? Math.max(0, Math.min(3, e.count)) : 0, prints, boil: num(e.boil) ? e.boil : 0,
          dips: Array.isArray(e.dips) ? e.dips.filter(num).slice(0, 6) : [], tone: t ? { dull: num(t.dull) ? t.dull : 0, stain: num(t.stain) ? t.stain : 0, yellow: num(t.yellow) ? t.yellow : 0 } : null, v: num(e.v) ? e.v : 1 };
      }
      const dy = raw.daily; if (dy && Number.isInteger(dy.day) && Array.isArray(dy.seals) && dy.seals.length === 3) d.daily = { day: dy.day, seals: dy.seals.map(Boolean) };
    },
    write() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* private mode / sandbox */ } },
    /** Everything back to a first visit on this browser, except the sound and display settings. */
    erase() { const keep = this.data.settings; this.data = JSON.parse(JSON.stringify(DEFAULTS)); this.data.settings = keep; this.write(); },
    get settings() { return this.data.settings; },
  };

  // ---------- app: canvas, loop, scenes, input
  const App = CH.App = {
    t: 0, timeScale: 1, W: 390, SH: 844, H: 844, GW: 390, gx: 0, k: 1, pxr: 1, dpr: 1, scene: null, cv: null, ctx: null, pointer: null,
    init() {
      this.cv = document.getElementById('cv'); this.ctx = this.cv.getContext('2d');
      this.resize(); addEventListener('resize', () => this.resize());
      this.bindInput();
      document.addEventListener('visibilitychange', () => CH.sfx('mute', document.hidden));
      let last = performance.now();
      const frame = now => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * this.timeScale; last = now; this.t += dt;
        try { this.step(dt); } catch (e) { console.error(e); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    resize() {
      // Phones: the game column is the screen. Laptops, desktops, tablets: the same portrait page,
      // laid out at a phone-like height (700..900 units) and scaled to fill the window's height.
      const pxr = Math.min(3, Math.max(1, window.devicePixelRatio || 1)), W = innerWidth, SH = innerHeight;
      let k = 1, H = SH;
      if (W >= 640) { H = U.clamp(SH, 700, 900); k = SH / H; }
      this.W = W; this.SH = SH; this.H = H; this.k = k; this.pxr = pxr; this.dpr = pxr * k; // dpr: device px per game unit
      this.GW = Math.min(480, W / k); this.gx = Math.round((W - this.GW * k) / 2);
      this.cv.width = Math.round(W * pxr); this.cv.height = Math.round(SH * pxr);
      this.cv.style.width = W + 'px'; this.cv.style.height = SH + 'px';
      const ui = document.getElementById('ui'), us = ui.style;
      us.left = this.gx + 'px'; us.width = this.GW + 'px'; us.height = H + 'px'; us.bottom = 'auto';
      us.transformOrigin = '0 0'; us.transform = k === 1 ? '' : 'scale(' + k + ')';
      const A = CH.art(); if (A && A.setScale) A.setScale(this.dpr);
      if (this.scene && this.scene.resize) this.scene.resize();
    },
    setScene(s, arg) {
      if (this.scene && this.scene.exit) this.scene.exit();
      this.scene = s; this.pointer = null;
      const te = document.getElementById('toast'); if (te) te.classList.remove('show'); // a hint never outlives its scene
      if (CH.Teach) CH.Teach.leave(); // nor does a tip card: unread, it comes back the next time it applies
      if (s && s.enter) s.enter(arg);
      if (s && s.resize) s.resize();
    },
    step(dt) {
      const c = this.ctx, s = this.scene;
      if (s && s.update) s.update(dt);
      c.setTransform(this.pxr, 0, 0, this.pxr, 0, 0);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#1d1511'; c.fillRect(0, 0, this.W, this.SH);
      if (this.gx > 0) this.margins(c);
      c.save(); c.translate(this.gx, 0); c.scale(this.k, this.k);
      c.beginPath(); c.rect(0, 0, this.GW, this.H); c.clip();
      if (s && s.draw) s.draw(c, this.GW, this.H);
      c.restore();
    },
    margins(c) { // wide screens: a soft shadow where the page meets the dark of the workshop
      const x0 = this.gx, x1 = this.gx + this.GW * this.k, w = Math.min(40, x0);
      for (const [x, d] of [[x0, -1], [x1, 1]]) {
        const g = c.createLinearGradient(x, 0, x + d * w, 0); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(Math.min(x, x + d * w), 0, w, this.SH);
      }
    },
    bindInput() {
      const cv = this.cv, loc = e => ({ x: (e.clientX - this.gx) / this.k, y: e.clientY / this.k, id: e.pointerId, t: this.t });
      const unlock = () => CH.sfx('unlock');
      cv.addEventListener('pointerdown', e => {
        unlock(); if (this.pointer && this.pointer.id !== e.pointerId) return; // one finger drives the game
        const p = loc(e); this.pointer = p; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
        if (this.scene && this.scene.down) this.scene.down(p.x, p.y, e);
        e.preventDefault();
      });
      cv.addEventListener('pointermove', e => {
        if (!this.pointer || this.pointer.id !== e.pointerId) { if (!this.pointer && this.scene && this.scene.hover) { const p = loc(e); this.scene.hover(p.x, p.y); } return; }
        const p = loc(e); if (this.scene && this.scene.move) this.scene.move(p.x, p.y, e);
      });
      const end = e => {
        if (!this.pointer || this.pointer.id !== e.pointerId) return;
        const p = loc(e); this.pointer = null;
        if (this.scene && this.scene.up) this.scene.up(p.x, p.y, e);
      };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      document.addEventListener('pointerdown', unlock, { capture: true });
      addEventListener('keydown', e => {
        unlock();
        if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
        if (this.scene && this.scene.key && this.scene.key(e.key, e) !== false && (e.key === ' ' || e.key.startsWith('Arrow'))) e.preventDefault();
      });
      cv.addEventListener('contextmenu', e => e.preventDefault());
    },
  };
})();
