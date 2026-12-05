/* CHHAAP · art.js — block-print art kit (Canvas2D, deterministic, no DOM inside draw fns).
 * Browser: window.ChhaapArt (load before scenes.js). Node: module.exports + Art.setCanvasFactory((w,h)=>canvas).
 * Call Art.setScale(dpr) once; draw in CSS px with the DPR transform already on the ctx.
 * Never relies on ctx.filter (Safari has none): soft edges and bleeds are multi-tap composites.
 *
 * MOTIF CONVENTION — Art.motifs[name](ctx, part = 'solid', len?) in unit space, centred, within ≈ ±0.5:
 *   · part: 'rekh' (outline) | 'datta' (fill that nests exactly inside the rekh) | 'solid'.
 *   · Every motif calls ctx.beginPath(), builds ONE path of closed sub-paths (solids wound clockwise,
 *     holes anticlockwise) and then calls ctx.fill() ONCE with the current fillStyle, 'nonzero' rule.
 *     No strokes, no composite operations: safe to draw straight into an accumulating white mask.
 *   · The path is left current, so an extra ctx.fill() by the caller is harmless (same pixels).
 *   · rekh and datta are built from the same boundary curves; datta overlaps each rekh line by 0.006
 *     units, so a perfectly registered pair shows no hairline gap. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const st = { S: 2, seq: 1, make: null, tiles: {}, pool: [] };

  // ---------- palette (01b-CRAFT-NOTES / 04-DESIGN §1)
  const C = { greige: '#EDE4D3', harda: '#E3D3A0', cream: '#F1E9D8', paper: '#F6EFE0',
    syahi: '#2E2A26', syahiWet: '#5A4A3A', begar: '#A23B2A', begar2: '#B8574A', begarPale: '#D9C3B0',
    rose: '#C98B7E', ironMadder: '#5A3238', indigoD: '#23314F', indigoM: '#3B5A80', indigoP: '#7E9CB8',
    green: '#5E7350', kashish: '#8A8578', khaki: '#A08E6B', turmeric: '#D9B24C', dabuWet: '#4A4038',
    dabuDry: '#8B7D6B', sawdust: '#C8A97A', neem: '#5F7A4A', sheesham: '#6B4226', copper: '#B86B3C',
    marigold: '#E39B2D', lime: '#EFE6D2', skinD: '#8E5235', skinK: '#A9673F', skinS: '#99593A',
  };

  // ---------- RNG / colour utils
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; }
  function mix(h1, h2, t) { const a = hex2rgb(h1), b = hex2rgb(h2);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const smooth = t => t * t * (3 - 2 * t);

  // ---------- canvases, tiles
  function makeCanvas(w, h) { w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h)); if (st.make) return st.make(w, h);
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function acquire(w, h) { let L = st.pool.find(l => !l.busy && l.c.width === w && l.c.height === h);
    if (!L) { L = { c: makeCanvas(w, h), busy: false }; st.pool.push(L); } L.busy = true; return L;
  }
  /** Frees the scratch layers inkLayer keeps (call after building big caches). */
  function releasePool() { st.pool = st.pool.filter(l => { if (l.busy) return true; l.c.width = l.c.height = 0; return false; }); }
  /** Tileable fbm value noise, n×n, lattice periods base·2^o. */
  function fbmTile(n, seed, base, oct) { const r = rng(seed), out = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) { const p = base << o, g = new Float32Array(p * p), cell = n / p;
      for (let i = 0; i < g.length; i++) g[i] = r(); for (let y = 0; y < n; y++) {
        const gy = y / cell, y0 = gy | 0, fy = smooth(gy - y0), y1 = (y0 + 1) % p; for (let x = 0; x < n; x++) {
          const gx = x / cell, x0 = gx | 0, fx = smooth(gx - x0), x1 = (x0 + 1) % p;
          const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], d = g[y1 * p + x1];
          const top = a + (b - a) * fx, bot = c + (d - c) * fx; out[y * n + x] += amp * (top + (bot - top) * fy); } }
      tot += amp; amp *= 0.5; } for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
  }
  const fbmCache = {};
  const fbmShared = (seed, base, oct) => fbmCache[seed + ':' + base] || (fbmCache[seed + ':' + base] = fbmTile(256, seed, base, oct));
  /** Builds (and caches) a tile canvas from a per-pixel function returning [r,g,b,a 0..1]. */
  function tile(key, n, fn) { const k = key + '@' + st.S; if (st.tiles[k]) return st.tiles[k];
    const c = makeCanvas(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
    fn(n, (i, r, g, b, a) => { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = clamp(a) * 255; });
    x.putImageData(im, 0, 0); return (st.tiles[k] = c);
  }
  const N = () => Math.max(128, Math.round(256 * st.S / 64) * 64);
  const T = {
    // ink erosion: blotches + salt speckle (alpha used with destination-out)
    mottle: () => tile('mottle', N(), (n, put) => { const f = fbmTile(n, 11, 4, 5), h = fbmTile(n, 12, 16, 3), r = rng(13);
      for (let i = 0; i < n * n; i++) { let a = clamp((f[i] - 0.5) * 3.2 + 0.18) * 0.75 + clamp((h[i] - 0.62) * 4) * 0.5;
        if (r() < 0.045) a = Math.max(a, 0.55 + r() * 0.45); put(i, 0, 0, 0, a + (r() - 0.5) * 0.12); } }),
    // darker ink pooling (alpha used with source-atop)
    grain: () => tile('grain', N(), (n, put) => { const f = fbmTile(n, 21, 8, 4), r = rng(22);
      for (let i = 0; i < n * n; i++) put(i, 0, 0, 0, clamp((f[i] - 0.52) * 3) + (r() < 0.02 ? 0.5 : 0)); }),
    cloud: () => tile('cloud', N(), (n, put) => { const f = fbmTile(n, 31, 2, 5);
      for (let i = 0; i < n * n; i++) put(i, 0, 0, 0, clamp((f[i] - 0.42) * 1.6)); }),
    // plain-weave cotton; dark and light passes so it reads on any ground
    weave: (light) => { const pd = Math.max(2, Math.round(2.6 * st.S)), TH = 48, n = TH * pd;
      return tile('weave' + (light ? 'L' : 'D'), n, (n2, put) => { const r = rng(41), wa = [], we = [], sl = [], f = fbmTile(n2, 43, 4, 4);
        for (let i = 0; i < TH; i++) { wa.push(r() - 0.5); we.push(r() - 0.5); }
        for (let i = 0; i < TH * TH; i++) sl.push(r() < 0.06 ? 0.5 : 0); for (let y = 0; y < n2; y++) for (let x = 0; x < n2; x++) {
          const i = (x / pd) | 0, j = (y / pd) | 0, fx = (x % pd + 0.5) / pd, fy = (y % pd + 0.5) / pd;
          const over = (i + j) & 1, prof = Math.sin(Math.PI * (over ? fx : fy)); const edge = Math.sin(Math.PI * (over ? fy : fx));
          let v = 0.55 * prof * (0.75 + 0.25 * edge) + (over ? wa[i] : we[j]) * 0.32 + sl[(over ? i : j) * TH + ((over ? j : i) >> 2) % TH] * 0.3 - 0.36 + (f[y * n2 + x] - 0.5) * 0.5;
          if (light) put(y * n2 + x, 255, 252, 240, clamp(v * 0.9)); else put(y * n2 + x, 40, 28, 12, clamp(-v * 1.1)); } }); },
    fibre: () => tile('fibre', N(), (n, put) => { const f = fbmTile(n, 51, 8, 4), r = rng(52);
      for (let i = 0; i < n * n; i++) put(i, 90, 70, 40, clamp((f[i] - 0.5) * 0.9) + (r() < 0.01 ? 0.25 : 0)); }),
  };
  /** Fill the device-space box (or rect [x,y,w,h] in device px) with a tile pattern at a seeded offset. */
  function patternFill(c, tileCanvas, seed, alpha, op, scale, rect) {
    const r = rng(seed), W = c.canvas.width, H = c.canvas.height, ox = (r() * 997) | 0, oy = (r() * 991) | 0;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha; c.globalCompositeOperation = op || 'source-over';
    if (rect) { c.beginPath(); c.rect(rect[0], rect[1], rect[2], rect[3]); c.clip(); }
    c.translate(-ox, -oy); if (scale) c.scale(scale, scale);
    c.fillStyle = c.createPattern(tileCanvas, 'repeat'); c.fillRect(0, 0, (W + ox) / (scale || 1) + 2, (H + oy) / (scale || 1) + 2);
    c.restore();
  }
  /** Dithered gradient (never bands): stops [[pos 0..1, hex], ...] along y (or x if o.horizontal),
   *  with o.cloud (0..1) soft fbm variation. Rendered per device pixel, drawn into x,y,w,h. */
  function gradFill(ctx, x, y, w, h, stops, o = {}) {
    const S = st.S, pw = Math.max(1, Math.round(w * S)), ph = Math.max(1, Math.round(h * S));
    const cv = makeCanvas(pw, ph), c = cv.getContext('2d'), im = c.createImageData(pw, ph), d = im.data;
    const f = fbmShared(o.seed ?? 7, 3, 4), r = rng((o.seed ?? 7) + 1), amp = (o.cloud ?? 0.4) * 22;
    const cs = stops.map(s => [s[0], hex2rgb(s[1])]), along = o.horizontal ? pw : ph, row = new Float32Array(along * 3);
    for (let j = 0; j < along; j++) { const t = j / Math.max(1, along - 1); let k = 0; while (k < cs.length - 2 && t > cs[k + 1][0]) k++;
      const a = cs[k], b = cs[k + 1], u = smooth(clamp((t - a[0]) / ((b[0] - a[0]) || 1)));
      for (let q = 0; q < 3; q++) row[j * 3 + q] = a[1][q] + (b[1][q] - a[1][q]) * u; }
    const sx = 1 / (S * (o.cloudW ?? 3.2)), sy = 1 / (S * (o.cloudH ?? 1.1)), cc = o.cloudCol ? hex2rgb(o.cloudCol) : null, ck = 2.2 * (o.cloud ?? 0.4);
    if (!st.dith) { st.dith = new Float32Array(4096); for (let i = 0; i < 4096; i++) st.dith[i] = (r() + r() - 1) * 2; }
    const dt = st.dith, hz = !!o.horizontal; for (let j = 0, k = 0; j < ph; j++) {
      const fy = (((j * sy) | 0) & 255) << 8, dy = (j & 63) << 6; for (let i = 0; i < pw; i++, k += 4) {
        const ri = (hz ? i : j) * 3, n = f[fy + (((i * sx) | 0) & 255)] - 0.5, dz = dt[dy + (i & 63)];
        if (cc) { let m = n * ck; m = m < 0 ? 0 : m > 1 ? 1 : m; d[k] = row[ri] + (cc[0] - row[ri]) * m + dz; d[k + 1] = row[ri + 1] + (cc[1] - row[ri + 1]) * m + dz; d[k + 2] = row[ri + 2] + (cc[2] - row[ri + 2]) * m + dz; }
        else { const v = n * amp + dz; d[k] = row[ri] + v; d[k + 1] = row[ri + 1] + v; d[k + 2] = row[ri + 2] + v * 0.8; } d[k + 3] = 255; }
    } c.putImageData(im, 0, 0); ctx.drawImage(cv, x, y, w, h); cv.width = cv.height = 0;
  }

  // ---------- cloth & paper
  /** Fills a rectangle (0,0,w,h in current user space) with dyed cotton ground + weave. */
  function clothWeave(ctx, w, h, ground, seed, o = {}) { clothFill(ctx, c => c.rect(0, 0, w, h), ground, seed, o);
  }
  /** Same, for any shape: shape(ctx) builds a path. */
  function clothFill(ctx, shape, ground, seed, o = {}) { ctx.save(); ctx.beginPath(); shape(ctx); ctx.clip();
    if (ground) { ctx.fillStyle = ground; ctx.fill(); } patternFill(ctx, T.cloud(), seed + 1, o.blotch ?? 0.16, 'source-over', 2.5);
    weaveOverlay(ctx, seed, o.weave ?? 1); ctx.restore();
  }
  /** Weave texture over whatever is already painted inside the current clip (k = 1 is the softened default). */
  function weaveOverlay(ctx, seed, k = 1) { patternFill(ctx, T.weave(false), seed + 2, 0.29 * k, 'source-over');
    patternFill(ctx, T.weave(true), seed + 2, 0.21 * k, 'source-over');
  }
  function deckle(c, x, y, w, h, amt, seed, step = 3) { const r = rng(seed), pts = []; const edge = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / step)), nx = (y1 - y0) / len, ny = -(x1 - x0) / len;
      for (let i = 0; i < n; i++) { const t = i / n, j = (r() - 0.5) * amt + Math.sin(t * 9 + seed) * amt * 0.3; pts.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
    }; edge(x, y, x + w, y); edge(x + w, y, x + w, y + h); edge(x + w, y + h, x, y + h); edge(x, y + h, x, y);
    c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.closePath();
  }
  /** Cotton-paper slip with deckled edges; returns the path builder for clipping. */
  function paperSlip(ctx, x, y, w, h, o = {}) { const seed = o.seed ?? 5, shape = c => deckle(c, x, y, w, h, o.deckle ?? 1.6, seed);
    ctx.save();
    if (o.shadow !== false) { ctx.shadowColor = 'rgba(30,18,8,0.28)'; ctx.shadowBlur = 10 * st.S; ctx.shadowOffsetY = 3 * st.S; }
    ctx.beginPath(); shape(ctx); ctx.fillStyle = o.fill || C.paper; ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); shape(ctx); ctx.clip(); patternFill(ctx, T.fibre(), seed, 0.5, 'source-over');
    patternFill(ctx, T.cloud(), seed + 3, 0.07, 'source-over', 1.5); ctx.restore(); return shape;
  }

  // ---------- the ink layer
  function devBox(m, b, pad, cw, ch) {
    const P = [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0], b[1] + b[3]], [b[0] + b[2], b[1] + b[3]]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const x0 = clamp(Math.floor(Math.min(...xs) - pad), 0, cw), y0 = clamp(Math.floor(Math.min(...ys) - pad), 0, ch);
    const x1 = clamp(Math.ceil(Math.max(...xs) + pad), 0, cw), y1 = clamp(Math.ceil(Math.max(...ys) + pad), 0, ch);
    return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
  }
  const TAPS = [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]], RING = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * TAU / 6), Math.sin(i * TAU / 6)]);
  /**
   * Renders `draw(c)` (which fills/strokes with the preset ink colour) as one block-printed
   * colour layer: mottle erosion, pooling grain, soft edge, mis-registration, bleed, ghost.
   * opts: mottle 0..1, grain 0..1, misreg (css px), bleed (css px), density 0..1, ghost [dx,dy]
   *       soft (css px), blend, seed, box [x,y,w,h] (user-space bounds: limits the work to that area).
   */
  function inkLayer(ctx, draw, color, o = {}) {
    const seed = o.seed ?? (st.seq++ * 7919), r = rng(seed), S = st.S, cw = ctx.canvas.width, ch = ctx.canvas.height;
    const soft = o.soft ?? 0.45, bleed = o.bleed || 0, ang = r() * TAU, mis = (o.misreg ?? 1.1) * S * (0.6 + 0.4 * r());
    const dx = Math.cos(ang) * mis, dy = Math.sin(ang) * mis, dens = clamp(o.density ?? 0.95);
    const m = ctx.getTransform(), B = o.box ? devBox(m, o.box, 2 * S, cw, ch) : [0, 0, cw, ch];
    const L = acquire(cw, ch), lc = L.c.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalAlpha = 1; lc.globalCompositeOperation = 'source-over';
    lc.clearRect(B[0], B[1], B[2], B[3]); lc.save(); lc.beginPath(); lc.rect(B[0], B[1], B[2], B[3]); lc.clip(); lc.setTransform(m);
    lc.fillStyle = color; lc.strokeStyle = color; lc.lineCap = 'round'; lc.lineJoin = 'round'; draw(lc); lc.restore();
    const g = o.grain ?? 0.15; if (g > 0) patternFill(lc, T.grain(), seed + 5, g, 'source-atop', 0, B);
    const mt = o.mottle ?? 0.55; if (mt > 0) patternFill(lc, T.mottle(), seed + 9, mt, 'destination-out', 0, B);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = o.blend || 'source-over'; const ga = ctx.globalAlpha;
    const blit = (ox, oy, a) => { ctx.globalAlpha = ga * a; ctx.drawImage(L.c, B[0], B[1], B[2], B[3], B[0] + dx + ox, B[1] + dy + oy, B[2], B[3]); };
    if (bleed) { const b = 1 - Math.pow(1 - dens * 0.35, 1 / 12); for (const k of [1, 0.5]) for (const [u, v] of RING) blit(u * bleed * S * k, v * bleed * S * k, b); }
    const sp = soft * S;
    if (sp > 0.15) { const a = 1 - Math.pow(1 - Math.min(dens, 0.985), 0.25); for (const [u, v] of TAPS) blit(u * sp, v * sp, a); }
    else blit(0, 0, dens); if (o.ghost) blit(o.ghost[0] * S, o.ghost[1] * S, dens * 0.35); ctx.restore(); L.busy = false;
  }
  /** Weathered dye stains on a wall: irregular splashes (heavier toward the foot), drips, spatter. Box x,y,w,h. */
  function stains(ctx, x, y, w, h, color, seed, o = {}) { const r = rng(seed); inkLayer(ctx, c => { c.beginPath();
      if (o.band) { // a continuous tide-line wash along the foot
        const ph = r() * 9; c.moveTo(x - 2, y + h);
        for (let xx = x - 2; xx <= x + w + 2; xx += 3) c.lineTo(xx, y + h * (1 - o.band) + Math.sin(xx * 0.02 + ph) * 3 + (r() - 0.5) * 3 - (r() < 0.05 ? 6 + r() * 14 : 0));
        c.lineTo(x + w + 2, y + h); c.closePath(); } for (let i = 0; i < (o.washes ?? 7); i++) {
        const cx = x + r() * w, cy = y + h * (1 - Math.pow(r(), 1.6) * 0.85), R = 8 + r() * (o.size ?? 26), ph = r() * 9, n = 28;
        for (let k = 0; k <= n; k++) {
          const t = k / n * TAU, rad = R * (0.8 + 0.14 * Math.sin(t * 3 + ph) + 0.1 * Math.sin(t * 7 + ph * 2) + (r() - 0.5) * 0.12);
          const px = cx + Math.cos(t) * rad * 1.2, py = cy + Math.sin(t) * rad * 0.85; k ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.closePath();
        for (let d = 0; d < 3; d++) { if (r() < (o.splashDrips ?? 0)) { const dx = cx + (r() - 0.5) * R * 2, L = 8 + r() * 24, wd = 0.7 + r() * 1.4; c.moveTo(dx - wd, cy); c.lineTo(dx + wd, cy); c.lineTo(dx + wd * 0.4, cy + L); c.arc(dx, cy + L, wd * 0.9, 0, Math.PI); c.closePath(); } }
        for (let d = 0; d < 6; d++) { const a = r() * TAU, dd = R * (1.3 + r() * 1.2), pr = 0.6 + r() * 1.8, px = cx + Math.cos(a) * dd * 1.5, py = cy + Math.sin(a) * dd * 0.8; c.moveTo(px + pr, py); c.arc(px, py, pr, 0, TAU); }
      } for (let i = 0; i < (o.drips ?? 10); i++) {
        const dx = x + r() * w, dy = y + h * (0.3 + r() * 0.5), L = 10 + r() * 30, wd = 0.6 + r() * 1.2;
        c.moveTo(dx - wd, dy); c.lineTo(dx + wd, dy); c.lineTo(dx + wd * 0.4, dy + L); c.arc(dx, dy + L, wd * 0.9, 0, Math.PI); c.closePath();
      }
      for (let i = 0; i < (o.dots ?? 30); i++) { const px = x + r() * w, py = y + h * (0.4 + r() * 0.6), pr = 0.5 + r() * 1.8; c.moveTo(px + pr, py); c.arc(px, py, pr, 0, TAU); }
      c.fill(); }, color, { density: o.density ?? 0.4, mottle: 0.6, soft: 0.8, misreg: 0, seed, box: [x - 60, y - 60, w + 120, h + 120] });
  }
  /** Flat, untextured shape via an offscreen layer (so motif "cuts" never punch the target). */
  function stampShape(ctx, draw, color, o = {}) {
    inkLayer(ctx, draw, color, { mottle: 0, grain: 0, misreg: 0, soft: o.soft ?? 0, density: o.alpha ?? 1, blend: o.blend, ...o, ghost: o.dx || o.dy ? [o.dx || 0, o.dy || 0] : null });
  }
  /** Draws `draw` cut (destination-out) — only for use inside an inkLayer/stampShape callback. */
  function cut(c, fn) { c.save(); c.globalCompositeOperation = 'destination-out'; fn(c); c.restore(); }
  /** Draws `draw` at unit scale centred at (x,y), size s, rotation a. */
  function at(c, x, y, s, a, fn) { c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(s, s); fn(c); c.restore(); }

  // ---------- fill-only geometry: solids clockwise (+), holes anticlockwise (−); nonzero does the rest
  function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; }
  function poly(c, p, hole) { if ((area(p) > 0) === !!hole) p = p.slice().reverse(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.closePath(); }
  function disc(c, x, y, r, hole) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU, !!hole); c.closePath(); }
  function polar(c, fn, hole, n = 360, ox = 0, oy = 0) { const p = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, r = fn(t); p.push([ox + Math.cos(t) * r, oy + Math.sin(t) * r]); } poly(c, p, hole); }
  const ring = (c, fo, fi, n) => { polar(c, fo, false, n); polar(c, fi, true, n); };
  /** Tapered thick line along pts (half-widths w0 → w1) as one closed polygon. */
  function ribbon(c, pts, w0, w1 = w0, hole) { const Lp = [], Rp = [], n = pts.length; for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], ddx = b[0] - a[0], ddy = b[1] - a[1], l = Math.hypot(ddx, ddy) || 1, w = w0 + (w1 - w0) * i / (n - 1);
      Lp.push([pts[i][0] - ddy / l * w, pts[i][1] + ddx / l * w]); Rp.push([pts[i][0] + ddy / l * w, pts[i][1] - ddx / l * w]); }
    poly(c, Lp.concat(Rp.reverse()), hole);
  }
  function bez(p0, p1, p2, p3, n = 16) {
    const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; o.push([a * p0[0] + b * p1[0] + d * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + d * p2[1] + e * p3[1]]); }
    return o;
  }
  /** Pointed leaf from (x,y) along angle ang: length len, half-width wid, bend (+/-), optional vein hole. */
  function leafPath(c, x, y, ang, len, wid, bend = 0.12, vein = true) {
    const ca = Math.cos(ang), sa = Math.sin(ang), P = (s, off) => { const lx = s * len, ly = bend * Math.sin(Math.PI * s) * len + off; return [x + lx * ca - ly * sa, y + lx * sa + ly * ca]; };
    const Lp = [], Rp = [], n = 18;
    for (let i = 0; i <= n; i++) { const s = i / n, w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.04)), 0.8) * (1 - 0.3 * s); Lp.push(P(s, -w)); Rp.push(P(s, w)); }
    poly(c, Lp.concat(Rp.reverse()));
    if (vein) { const v = []; for (let i = 0; i <= 10; i++) v.push(P(0.16 + i / 10 * 0.64, 0)); ribbon(c, v, wid * 0.13, wid * 0.04, true); }
  }
  /** Radial scallop function: R outer, amp depth, n lobes (cusps at sin = 0). */
  const sc = (R, amp, n, ph = 0) => t => R - amp + amp * Math.pow(Math.abs(Math.sin(n * t / 2 + ph)), 0.55);
  /** Inward teeth at the cusps of an n-lobed scallop (petal division lines carved into the rekh). */
  const teeth = (fn, n, ph, len, wd) => t => { const u = (n * t / 2 + ph) / Math.PI, dd = Math.abs(u - Math.round(u)) * TAU / n; return fn(t) - (dd < wd ? len * Math.pow(1 - dd / wd, 1.4) : 0); };
  /** Pointed petal crown: n petals, base r0, length A, fatness k (<1 = fat, pointed tips), phase = petal centre angle. */
  const crown = (n, ph, r0, A, k) => t => { let u = ((t - ph) / (TAU / n) + 0.5) % 1; if (u < 0) u += 1; return r0 + A * Math.pow(1 - Math.abs(u * 2 - 1), k); };

  // ---------- motifs (see MOTIF CONVENTION at the top)
  // legacy path builders kept for callers (seal rims, flames)
  function scallop(c, R, amp, n, ph = 0) { const steps = n * 16; for (let i = 0; i <= steps; i++) {
      const t = i / steps * TAU, r = R - amp + amp * Math.pow(Math.abs(Math.sin(n * t / 2 + ph)), 0.55);
      i ? c.lineTo(Math.cos(t) * r, Math.sin(t) * r) : c.moveTo(Math.cos(t) * r, Math.sin(t) * r); } c.closePath();
  }
  function petal(c, a, r0, r1, w) { c.save(); c.rotate(a); const L = r1 - r0;
    c.moveTo(r0, 0); c.bezierCurveTo(r0 + L * 0.25, w, r0 + L * 0.7, w * 0.9, r1, 0);
    c.bezierCurveTo(r0 + L * 0.7, -w * 0.9, r0 + L * 0.25, -w, r0, 0); c.restore();
  }
  const OV = 0.006;
  const motifs = {
    /** Gainda (marigold): three ruffled petal rings + centre. rekh lines and datta rings share curves. */
    gainda(c, part = 'solid') { const W = 0.034, ov = part === 'solid' ? -0.009 : OV;
      const A = sc(0.452, 0.066, 16), Ai = teeth(t => A(t) - W, 16, 0, 0.034, 0.05);
      const B = sc(0.292, 0.054, 12, Math.PI / 2), Bi = teeth(t => B(t) - W, 12, Math.PI / 2, 0.02, 0.06);
      const Q = sc(0.15, 0.034, 8, Math.PI / 4), Qi = t => Q(t) - W, D = 0.066; c.beginPath(); if (part !== 'datta') {
        ring(c, A, Ai, 512); ring(c, B, Bi, 384); ring(c, Q, Qi, 256); disc(c, 0, 0, D); disc(c, 0, 0, 0.034, true); disc(c, 0, 0, 0.015);
        for (let k = 0; k < 16; k++) { const t = (Math.PI / 2 + k * Math.PI) / 8; disc(c, Math.cos(t) * 0.482, Math.sin(t) * 0.482, 0.017); }
      }
      if (part !== 'rekh') { ring(c, t => Ai(t) + ov, t => B(t) - ov, 512); ring(c, t => Bi(t) + ov, t => Q(t) - ov, 384); ring(c, t => Qi(t) + ov, () => D - ov, 256); }
      c.fill(); },
    /** Kamal (lotus, opened flat): 8 pointed outer petals, 8 inner peeking between, seed pod. Reads in dabu white. */
    kamal(c, part = 'solid') {
      const ph = -Math.PI / 2, O = crown(8, ph, 0.17, 0.32, 0.55), I = crown(8, ph + Math.PI / 8, 0.122, 0.22, 0.6), g = 0.032, pod = 0.084;
      c.beginPath(); if (part === 'solid') { polar(c, O, false, 512); polar(c, t => Math.min(I(t) + g, O(t) - 0.002), true, 512);
        polar(c, I, false, 512); polar(c, t => Math.min(pod + 0.03, I(t) - 0.003), true, 256);
        disc(c, 0, 0, pod); disc(c, 0, 0, 0.015, true);
        for (let k = 0; k < 6; k++) { const t = k / 6 * TAU; disc(c, Math.cos(t) * 0.047, Math.sin(t) * 0.047, 0.013, true); }
        for (let k = 0; k < 8; k++) {
          const a = ph + k * TAU / 8, v = []; for (let i = 0; i <= 10; i++) { const rr = 0.19 + i / 10 * 0.2; v.push([Math.cos(a) * rr, Math.sin(a) * rr]); } ribbon(c, v, 0.013, 0.003, true);
          const b = a + Math.PI / 8, u = []; for (let i = 0; i <= 8; i++) { const rr = 0.155 + i / 8 * 0.12; u.push([Math.cos(b) * rr, Math.sin(b) * rr]); } ribbon(c, u, 0.009, 0.002, true);
        } } else if (part === 'rekh') { const W = 0.03; ring(c, O, t => O(t) - W, 512); ring(c, I, t => Math.max(0.01, I(t) - W), 512);
        ring(c, () => pod + 0.012, () => pod + 0.012 - W, 128);
        for (let k = 0; k < 7; k++) { const t = k / 6 * TAU, rr = k === 6 ? 0 : 0.045; disc(c, Math.cos(t) * rr, Math.sin(t) * rr, 0.014); }
      } else { polar(c, t => O(t) - 0.03 + OV, false, 512); } c.fill(); },
    /** Keri (mango / paisley), tip curling up-right. */
    keri(c, part = 'solid') { const body = (s, dx = 0, dy = 0) => {
        const segs = [[[0.2, -0.48], [0.5, -0.3], [0.44, 0.12], [0.24, 0.32]], [[0.24, 0.32], [0.06, 0.5], [-0.3, 0.5], [-0.38, 0.22]], [[-0.38, 0.22], [-0.44, -0.04], [-0.22, -0.2], [-0.02, -0.18]], [[-0.02, -0.18], [0.14, -0.17], [0.2, -0.3], [0.2, -0.48]]];
        let p = []; for (const sg of segs) p = p.concat(bez(...sg, 14).slice(1));
        return p.map(([x, y]) => [-0.03 + (x + 0.03) * s + dx, 0.08 + (y - 0.08) * s + dy]); }; c.beginPath(); if (part !== 'datta') {
        poly(c, body(1)); poly(c, body(0.88), true); poly(c, body(0.6, 0, 0.04)); if (part === 'rekh') poly(c, body(0.47, 0, 0.04), true);
        for (let k = 0; k < 11; k++) { const a = -0.2 + k * 0.32, px = -0.06 + Math.cos(a) * 0.255, py = 0.13 + Math.sin(a) * 0.235; disc(c, px, py, 0.018); }
      } if (part === 'datta') poly(c, body(0.88 + OV * 2)); c.fill(); },
    /** Buti: small sprig — five-petal flower, curved stem, two veined leaves. */
    buti(c) { c.beginPath();
      const hy = -0.215, ph = 7 * Math.PI / 4, head = teeth(sc(0.19, 0.105, 5, ph), 5, ph + Math.PI / 2, 0.022, 0.11);
      polar(c, head, false, 300, 0, hy); disc(c, 0, hy, 0.046, true); disc(c, 0, hy, 0.024);
      ribbon(c, bez([0, hy + 0.1], [0.05, 0.02], [-0.06, 0.25], [0.025, 0.47], 20), 0.03, 0.022);
      leafPath(c, 0.0, 0.2, -2.55, 0.3, 0.085, -0.1); leafPath(c, 0.01, 0.13, -0.55, 0.28, 0.08, 0.1);
      ribbon(c, bez([0.0, 0.0], [-0.08, -0.02], [-0.16, -0.06], [-0.2, -0.13], 10), 0.014, 0.008); leafPath(c, -0.195, -0.12, -2.1, 0.13, 0.048, 0.06, false);
      ribbon(c, bez([0.02, -0.04], [0.1, -0.06], [0.17, -0.07], [0.21, -0.12], 10), 0.014, 0.008); leafPath(c, 0.205, -0.11, -0.95, 0.12, 0.044, -0.06, false);
      c.fill(); },
    /** Jaali lattice tile: fills the unit square so repeats join. */
    jaali(c, part = 'rekh') { const dia = s => [[-s, 0], [0, -s], [s, 0], [0, s]]; c.beginPath();
      if (part !== 'datta') { poly(c, dia(0.5)); poly(c, dia(0.46), true); poly(c, dia(0.4)); poly(c, dia(0.36), true); }
      for (let k = 0; k < 4; k++) leafPath(c, Math.cos(k * Math.PI / 2) * 0.02, Math.sin(k * Math.PI / 2) * 0.02, k * Math.PI / 2, 0.19, 0.075, 0, false);
      for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) disc(c, x, y, 0.06); c.fill(); },
    /** Neem-patti ki bel: border creeper along x ∈ [0,len], height ≈ 1. */
    neemBel(c, part = 'solid', len = 4) {
      c.beginPath(); const sp = []; for (let x = 0; x <= len + 0.001; x += 0.05) sp.push([x, Math.sin(x * TAU / 1.2) * 0.12]); ribbon(c, sp, 0.025);
      for (let k = 0; k < len / 0.6; k++) {
        const x = 0.15 + k * 0.6, up = k % 2 ? 1 : -1, y = Math.sin(x * TAU / 1.2) * 0.12, a = up * 0.7, ca = Math.cos(a), sa = Math.sin(a), n = 7, L = 0.42, w = 0.09, p = [[0, 0]];
        for (let i = 1; i <= n; i++) { const t = i / n, ww = w * Math.sin(Math.PI * Math.min(t * 1.1, 1)); p.push([t * L - 0.02, -ww - 0.015], [t * L, -ww * 0.7]); }
        for (let i = n; i >= 1; i--) { const t = i / n, ww = w * Math.sin(Math.PI * Math.min(t * 1.1, 1)); p.push([t * L, ww * 0.7], [t * L - 0.02, ww + 0.015]); }
        poly(c, p.map(([px, py]) => [x + px * ca - py * sa, y + px * sa + py * ca])); disc(c, x + 0.3, -up * 0.27, 0.045); } c.fill(); },
    /** Kangura band (scenery): stepped battlement triangles along x ∈ [0,len], base at y=+0.5. The square
     *  tile block the engine prints is motifs.kangura (motifs-more.js). */
    kanguraBand(c, part = 'solid', len = 4) { c.beginPath();
      const p = [[0, .5], [.04, .5], [.04, .25], [.1, .25], [.1, 0], [.16, 0], [.16, -.25], [.21, -.25], [.21, -.5], [.29, -.5], [.29, -.25], [.34, -.25], [.34, 0], [.4, 0], [.4, .25], [.46, .25], [.46, .5], [.5, .5]];
      for (let x = 0; x < len - 0.01; x += 0.5) { poly(c, p.map(([dx, y]) => [x + dx, y])); disc(c, x + 0.25, 0.3, 0.045, true); } c.fill();
    },
  };

  /** Prints a motif as a block print at (x,y) size s. */
  function printMotif(ctx, name, x, y, s, color, part = 'solid', o = {}) {
    inkLayer(ctx, c => at(c, x, y, s, o.rot || 0, cc => motifs[name](cc, part, o.len)), color, { box: o.len ? undefined : [x - s * 0.75, y - s * 0.75, s * 1.5, s * 1.5], ...o });
  }
  /** Mask helper for the engine: fills the motif (convention above) in `color` at x,y, side `size`, rotation `rot`. */
  function motifMask(ctx, name, part, x, y, size, rot = 0, color = '#fff') {
    ctx.save(); ctx.fillStyle = color; at(ctx, x, y, size, rot, c => motifs[name](c, part)); ctx.restore();
  }

  // ---------- carved sheesham block
  function rrect(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function woodGrain(ctx, x, y, w, h, seed, base) { const r = rng(seed); ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 26; i++) { const yy = y + r() * h, amp = 1 + r() * 3, ph = r() * 9;
      ctx.strokeStyle = r() < 0.5 ? 'rgba(20,8,2,0.35)' : 'rgba(150,95,55,0.22)'; ctx.lineWidth = 0.4 + r() * 1.3;
      ctx.beginPath(); for (let xx = x; xx <= x + w; xx += 3) ctx.lineTo(xx, yy + Math.sin(xx * 0.05 + ph) * amp + Math.sin(xx * 0.013 + ph) * amp * 2); ctx.stroke();
    }
  }
  /**
   * woodBlock(ctx, motif, o): a carved, oiled sheesham block seen from above, centred at o.x,o.y,
   * size o.size. o.view 'face' shows the carved relief (inked with o.ink); 'back' shows the handle.
   */
  function woodBlock(ctx, motif, o = {}) {
    const x = o.x ?? 0, y = o.y ?? 0, s = o.size ?? 100, h = s / 2, rad = s * 0.03, seed = o.seed ?? 3;
    const ink = o.ink || C.syahi, body = c => rrect(c, x - h, y - h, s, s, rad); ctx.save();
    // shadow: the block sits proud of the surface on its handle
    ctx.save(); ctx.shadowColor = 'rgba(25,12,4,0.5)'; ctx.shadowBlur = s * 0.12 * st.S; ctx.shadowOffsetX = s * 0.06 * st.S; ctx.shadowOffsetY = s * 0.1 * st.S;
    ctx.beginPath(); body(ctx); ctx.fillStyle = '#3a2112'; ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); body(ctx); ctx.clip(); woodGrain(ctx, x - h, y - h, s, s, seed, o.view === 'back' ? '#5a3420' : '#4a2a18');
    // ink-stained edges, years of paste
    ctx.lineWidth = s * 0.1; ctx.strokeStyle = rgba(ink, 0.35); ctx.beginPath(); body(ctx); ctx.stroke(); ctx.restore();
    if (o.view === 'back') {
      ctx.save(); ctx.shadowColor = 'rgba(20,8,2,0.55)'; ctx.shadowBlur = s * 0.08 * st.S; ctx.shadowOffsetX = s * 0.08 * st.S; ctx.shadowOffsetY = s * 0.1 * st.S;
      const g = ctx.createRadialGradient(x - s * 0.06, y - s * 0.07, s * 0.02, x, y, s * 0.2);
      g.addColorStop(0, '#9a6640'); g.addColorStop(0.6, '#6b4226'); g.addColorStop(1, '#3b2212');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s * 0.18, 0, TAU); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(30,14,5,0.45)'; ctx.lineWidth = Math.max(0.6, s * 0.008);
      for (const rr of [0.13, 0.08]) { ctx.beginPath(); ctx.arc(x, y, s * rr, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,225,180,0.28)'; ctx.beginPath(); ctx.ellipse(x - s * 0.07, y - s * 0.08, s * 0.05, s * 0.025, -0.7, 0, TAU); ctx.fill();
    } else { const m = s * 0.86, draw = c => at(c, x, y, m, 0, cc => motifs[motif](cc, o.part || 'solid', o.len));
      ctx.save(); ctx.beginPath(); rrect(ctx, x - h * 0.9, y - h * 0.9, s * 0.9, s * 0.9, rad * 0.6); ctx.fillStyle = 'rgba(15,6,2,0.38)'; ctx.fill(); ctx.restore();
      stampShape(ctx, draw, '#170a04', { alpha: 0.8, soft: 0.6, dx: s * 0.018, dy: s * 0.022 });
      stampShape(ctx, draw, '#c08a5e', { alpha: 0.9, dx: -s * 0.008, dy: -s * 0.008 }); stampShape(ctx, draw, '#9a6a44');
      inkLayer(ctx, draw, ink, { mottle: 0.6, misreg: 0, density: o.inkAlpha ?? 0.6, soft: 0.2, grain: 0.1 }); }
    // oiled sheen
    ctx.save(); ctx.beginPath(); body(ctx); ctx.clip();
    const sh = ctx.createLinearGradient(x - h, y - h, x + h, y + h); sh.addColorStop(0, 'rgba(255,220,170,0.16)'); sh.addColorStop(0.45, 'rgba(255,220,170,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = sh; ctx.fillRect(x - h, y - h, s, s); ctx.restore(); ctx.restore();
  }

  // ---------- portraits: profile, unit box x∈[-50,50], y∈[0,120]; facing right. Layer colour tokens:
  // 'skin', 'shade' (skin in shadow: jaw, nape, finger lines), 'lip'; anything else is a hex ink.
  function headPath(c) { c.moveTo(-10, 84); c.bezierCurveTo(-11, 72, -16, 64, -19, 57); c.bezierCurveTo(-25, 45, -22, 21, -4, 16);
    c.bezierCurveTo(8, 13, 17, 21, 19, 31); c.lineTo(19.5, 36); c.bezierCurveTo(21, 40, 25, 44, 26, 47);
    c.bezierCurveTo(26.6, 49.4, 23, 50, 21, 50.2); c.bezierCurveTo(22.2, 52, 22.4, 53, 21, 54.2);
    c.bezierCurveTo(22, 55.6, 21.4, 57.2, 19.8, 57.6); c.bezierCurveTo(20, 61, 18, 64, 14, 65);
    c.bezierCurveTo(10, 66, 9, 68, 9, 72); c.lineTo(10, 84); c.closePath();
  }
  const eyeP = (c, k) => { c.moveTo(6.5, 37.4); c.quadraticCurveTo(12, 33.6 + (1 - k) * 2, 17.4, 36.6); c.quadraticCurveTo(12, 39.6, 6.5, 37.4); c.closePath(); };
  function eye(c, k = 1) { c.beginPath(); eyeP(c, k); c.fill(); } // almond "lotus" eye, Rajasthani profile idiom
  /** Eye ink over a cream eye-white: iris clipped to the almond, heavy kohl upper lid, fine lower lid. */
  function eyeInk(c, k) {
    c.save(); c.beginPath(); eyeP(c, k); c.clip(); c.beginPath(); c.arc(12.4, 36.3, 2.4, 0, TAU); c.fill(); c.restore();
    c.lineWidth = 0.7; c.beginPath(); eyeP(c, k); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.moveTo(6, 37.3); c.quadraticCurveTo(12, 33.1 + (1 - k) * 2, 18, 36.4); c.stroke();
    c.lineWidth = 0.8; c.beginPath(); c.moveTo(21.6, 47.4); c.quadraticCurveTo(19.4, 48.6, 18.4, 47); c.stroke(); // nostril
  }
  /** Shadowed skin: under the jaw, the nape, the cheek hollow, and a rekh line round the profile. */
  function faceShade(c) {
    c.save(); c.beginPath(); headPath(c); c.clip(); c.beginPath(); c.moveTo(19, 62.5); c.bezierCurveTo(11, 68.5, 1, 67, -8, 60.5); c.lineTo(-22, 60); c.lineTo(-22, 90); c.lineTo(22, 90); c.closePath(); c.fill(); c.restore();
    c.lineWidth = 1; c.beginPath(); headPath(c); c.stroke();
  }
  const lips = c => { c.beginPath(); c.moveTo(21, 50.4); c.bezierCurveTo(22.8, 51.6, 22.6, 53.2, 21, 54.2); c.bezierCurveTo(22.2, 55.4, 21.6, 57, 19.8, 57.6); c.bezierCurveTo(18.6, 56.4, 18.4, 55, 18.9, 54.3); c.bezierCurveTo(18.4, 53, 19, 51.4, 21, 50.4); c.fill(); };
  const eyeWhite = k => [C.cream, c => { c.beginPath(); eyeP(c, k); c.fill(); }];
  function torso(c, w = 46) { c.moveTo(-50, 121); c.lineTo(-50, 104); c.bezierCurveTo(-46, 88, -24, 84, -8, 80); c.lineTo(12, 80); c.bezierCurveTo(34, 84, w, 92, 50, 106); c.lineTo(50, 121); c.closePath(); }
  /** Two hands clasped at the waist (unit box): the right hand's fingers wrap the left, thumb laid over. */
  function clasp(c) {
    c.ellipse(-3, 107, 10.5, 7, 0.1, 0, TAU); c.ellipse(9, 101.5, 8, 5.5, -0.3, 0, TAU); c.ellipse(-3, 100.6, 6.8, 2.5, -0.15, 0, TAU);
    for (let i = 0; i < 4; i++) { const x = 2.6 + i * 3.5; c.moveTo(x + 2, 105 + i * 0.6); c.ellipse(x, 105 + i * 0.6, 2, 5.6 - i * 0.45, 0.32, 0, TAU); }
  }
  /** hands: 'grip' (fingers curled over an edge at y=0, knuckles above) or 'fold' (clasped at the waist). One fill each. */
  function hand(c, kind) { c.beginPath(); if (kind === 'grip') {
      c.moveTo(-12, 1); c.lineTo(-12.6, -6); c.quadraticCurveTo(-12.4, -11.6, -6, -12.2); c.lineTo(6, -11.8); c.quadraticCurveTo(12.6, -11.2, 12.6, -5); c.lineTo(12, 1); c.closePath();
      const F = [[-11, 4.8, 10.4], [-5.8, 5.2, 12], [-0.2, 5.2, 11.6], [5.4, 4.6, 9.6]];
      for (const [x, w, L] of F) { rrect(c, x, -5, w, L + 5, w / 2); c.moveTo(x + w, -11.4); c.ellipse(x + w / 2, -11.4, w / 2, 1.7, 0, 0, TAU); }
      c.moveTo(-11, -3); c.ellipse(-13.4, -3, 2.8, 6.8, 0.28, 0, TAU); c.fill();
      cut(c, k => { k.lineWidth = 0.8; k.beginPath(); for (const [x, w] of F) { k.moveTo(x + w * 0.25, 2.4); k.quadraticCurveTo(x + w / 2, 3.4, x + w * 0.75, 2.4); } for (let i = 1; i < 4; i++) { k.moveTo(F[i][0] - 0.2, 0.5); k.lineTo(F[i][0] - 0.2, F[i][2] - 3); } k.stroke(); });
      return; } clasp(c); c.fill();
    cut(c, k => { k.lineWidth = 0.7; k.beginPath(); for (let i = 1; i < 4; i++) { const x = 2.6 + i * 3.5 - 1.8; k.moveTo(x, 101 + i * 0.6); k.lineTo(x - 1.2, 108 + i * 0.4); } k.stroke(); });
  }
  function sOdhni(c) { // Sunita's dabu-printed odhni, over the head
    c.moveTo(20, 26); c.bezierCurveTo(18, 10, 4, 3, -10, 6); c.bezierCurveTo(-30, 10, -36, 34, -34, 60); c.bezierCurveTo(-34, 80, -44, 92, -50, 98);
    c.lineTo(-50, 121); c.lineTo(-20, 121); c.bezierCurveTo(-24, 100, -18, 86, -10, 76); c.bezierCurveTo(-16, 60, -14, 40, -2, 28); c.bezierCurveTo(6, 22, 14, 22, 20, 26); c.closePath();
    c.moveTo(14, 121); c.bezierCurveTo(18, 104, 30, 94, 44, 96); c.lineTo(50, 98); c.lineTo(50, 121); c.closePath();
  }
  const safa = c => { c.moveTo(19.5, 30); c.bezierCurveTo(23, 18, 14, 3, -2, 1.5); c.bezierCurveTo(-22, 0, -34, 12, -32, 27); c.bezierCurveTo(-31, 38, -25, 46, -19, 51); c.bezierCurveTo(-15, 43, -6, 35, 4, 32.4); c.bezierCurveTo(11, 31, 15, 31, 19.5, 30); };
  const people = { dadosa: { skin: C.skinD, layers: [ [C.cream, c => { c.beginPath(); torso(c); c.fill(); }],
      [C.indigoM, c => { c.beginPath(); c.moveTo(-50, 121); c.lineTo(-50, 106); c.bezierCurveTo(-44, 92, -30, 88, -18, 86); c.lineTo(2, 121); c.closePath(); c.moveTo(22, 121); c.lineTo(28, 88); c.bezierCurveTo(40, 92, 48, 98, 50, 108); c.lineTo(50, 121); c.closePath(); c.fill(); }],
      ['skin', c => { c.beginPath(); headPath(c); c.fill(); c.beginPath(); c.ellipse(-5, 41, 4, 6, 0.2, 0, TAU); c.fill(); }],
      ['shade', c => { faceShade(c); c.beginPath(); c.moveTo(13, 40); c.quadraticCurveTo(15, 44, 13.6, 47); c.lineWidth = 0.9; c.stroke(); }],
      ['lip', lips], eyeWhite(0.6), [C.begar, c => { c.beginPath(); safa(c); c.fill();
        c.beginPath(); c.moveTo(-28, 40); c.bezierCurveTo(-38, 50, -42, 64, -40, 80); c.lineTo(-33, 78); c.bezierCurveTo(-34, 64, -31, 52, -24, 44); c.fill(); }],
      [C.syahi, c => { eyeInk(c, 0.6); c.lineWidth = 1.1;
        c.save(); c.beginPath(); safa(c); c.clip(); c.beginPath(); for (const [y0, y1] of [[29, 38], [21, 29], [13, 20], [6, 12]]) { c.moveTo(22, y0); c.bezierCurveTo(10, y0 - 4, -12, y1 - 6, -34, y1 + 4); } c.stroke(); c.restore();
        c.lineWidth = 1; c.beginPath(); c.moveTo(3, 34.5); c.lineTo(5.5, 37); c.moveTo(3, 39); c.lineTo(6, 38.6); c.moveTo(4, 40.5); c.quadraticCurveTo(10, 42.6, 15.6, 40.8);
        c.moveTo(-7, 39); c.quadraticCurveTo(-3, 41, -5, 45); c.moveTo(-2, 84); c.lineTo(4, 95); c.lineTo(10, 84); c.stroke(); }],
      [C.cream, c => { c.beginPath(); c.moveTo(22, 50.6); c.bezierCurveTo(18, 56, 8, 57, 1, 51); c.bezierCurveTo(-2, 48, 0, 43, 4, 44.5); c.bezierCurveTo(2, 47, 4, 50.5, 9, 50.5); c.bezierCurveTo(14, 50.5, 17, 49, 22, 50.6); c.fill();
        c.beginPath(); c.moveTo(6, 33.4); c.quadraticCurveTo(12, 30.4, 18.6, 33); c.quadraticCurveTo(12, 32.4, 6, 35); c.fill();
        c.beginPath(); c.moveTo(18.5, 58); c.bezierCurveTo(18, 63, 15, 66, 10, 66.5); c.bezierCurveTo(13, 63, 15, 60, 16, 57); c.fill();
        c.save(); c.beginPath(); safa(c); c.clip(); c.beginPath(); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = 16 - i * 9 - j * 2, y = 9 + j * 8.4 + i * 1.6; c.moveTo(x + 1.1, y); c.arc(x, y, 1.1, 0, TAU); } c.fill(); c.restore(); }],
    ], hands: [
      [C.cream, c => { c.lineWidth = 17; c.beginPath(); c.moveTo(-38, 94); c.quadraticCurveTo(-32, 112, -11, 110); c.moveTo(38, 94); c.quadraticCurveTo(32, 112, 15, 104); c.stroke(); }],
      ['skin', c => { c.beginPath(); clasp(c); c.fill(); }],
      ['shade', c => { c.lineWidth = 0.8; c.beginPath(); for (let i = 1; i < 4; i++) { const x = 2.6 + i * 3.5 - 1.8; c.moveTo(x, 101 + i * 0.6); c.lineTo(x - 1.2, 108 + i * 0.4); } c.moveTo(-9.5, 101.4); c.quadraticCurveTo(-4, 102.6, 2, 100.4); c.stroke();
        c.lineWidth = 0.9; c.beginPath(); c.moveTo(-12.5, 102); c.quadraticCurveTo(-14.5, 108, -11.5, 114); c.moveTo(16, 98.6); c.quadraticCurveTo(18.6, 104, 16.6, 109); c.stroke(); }],
    ] }, kesar: { skin: C.skinK, layers: [ [C.marigold, c => { c.beginPath(); torso(c, 40); c.fill(); }],
      [C.begar, c => { c.beginPath(); c.moveTo(-50, 121); c.lineTo(-50, 100); c.bezierCurveTo(-40, 84, -22, 82, -14, 78); c.bezierCurveTo(-4, 96, 18, 104, 50, 98); c.lineTo(50, 121); c.closePath(); c.fill(); }],
      ['skin', c => { c.beginPath(); headPath(c); c.fill(); }], ['shade', faceShade], ['lip', lips], eyeWhite(1), [C.syahi, c => {
        c.beginPath(); c.moveTo(18.6, 27); c.bezierCurveTo(16, 14, 2, 10, -10, 14); c.bezierCurveTo(-24, 19, -27, 38, -21, 54); c.bezierCurveTo(-16, 60, -12, 62, -8, 64); c.bezierCurveTo(-12, 52, -10, 40, -4, 33); c.bezierCurveTo(4, 26, 12, 24, 18.6, 27); c.fill();
        c.beginPath(); for (let i = 0; i < 7; i++) { const yy = 62 + i * 8, xx = -8 + i * 1.8; c.ellipse(xx, yy, 5 - i * 0.35, 4.6, -0.5, 0, TAU); } c.fill();
        eyeInk(c, 1); c.lineWidth = 1.2; c.beginPath(); c.moveTo(6.5, 37.4); c.lineTo(3.4, 36.4); c.moveTo(7, 33.2); c.quadraticCurveTo(12, 30.6, 17.5, 32.8); c.stroke();
        c.lineWidth = 0.8; c.beginPath(); c.moveTo(21, 54.2); c.lineTo(18.6, 54.6); c.moveTo(-9, 86); c.quadraticCurveTo(4, 94, 18, 84); c.stroke(); }],
      [C.begar, c => { c.beginPath(); c.arc(19.3, 31.5, 1.5, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(-50, 106); c.bezierCurveTo(-40, 90, -24, 86, -14, 80); c.lineTo(-10, 84); c.bezierCurveTo(-22, 90, -38, 96, -50, 112); c.fill(); }],
      [C.marigold, c => { c.beginPath(); c.arc(-4, 49, 2.6, 0, TAU); c.moveTo(-4, 51); c.lineTo(-4, 54); c.arc(-4, 54, 2, 0, TAU); c.fill(); c.lineWidth = 0.9; c.beginPath(); c.arc(22.5, 47.5, 2.8, -1.2, 2.6); c.stroke();
        c.beginPath(); for (let i = 0; i < 10; i++) { const t = i / 9, xx = -48 + t * 36, yy = 104 - t * 22; c.moveTo(xx + 1.3, yy); c.arc(xx, yy, 1.3, 0, TAU); } for (let i = 0; i < 8; i++) { c.moveTo(-30 + i * 10, 110); c.arc(-31 + i * 10, 110 - Math.sin(i) * 2, 1.4, 0, TAU); } c.fill(); }],
    ] }, sunita: { skin: C.skinS, layers: [ [C.begar2, c => { c.beginPath(); torso(c, 42); c.fill(); }],
      ['skin', c => { c.beginPath(); headPath(c); c.fill(); }], ['shade', faceShade], ['lip', lips], eyeWhite(0.8),
      [C.syahi, c => { c.beginPath(); c.moveTo(19, 29); c.bezierCurveTo(16, 21, 8, 18, 0, 19); c.lineTo(-2, 32); c.bezierCurveTo(6, 27, 12, 26, 19, 29); c.fill(); eyeInk(c, 0.8);
        c.lineWidth = 1.1; c.beginPath(); c.moveTo(6.5, 37.4); c.lineTo(3.6, 36.6); c.moveTo(7, 33.4); c.quadraticCurveTo(12, 31.2, 17.5, 33.2); c.stroke();
        c.lineWidth = 0.8; c.beginPath(); c.moveTo(21, 54.2); c.lineTo(18.6, 54.6); c.stroke(); }],
      [C.indigoD, c => { c.beginPath(); sOdhni(c); c.fill(); }],
      [C.cream, c => { c.save(); c.beginPath(); sOdhni(c); c.clip(); c.beginPath();
        for (let j = 0; j < 14; j++) for (let i = 0; i < 12; i++) { const xx = -50 + i * 9 + (j % 2) * 4.5, yy = 4 + j * 9; c.moveTo(xx + 1.2, yy); c.arc(xx, yy, 1.2, 0, TAU); }
        c.fill(); c.restore(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(20, 26); c.bezierCurveTo(14, 22, 4, 23, -3, 29); c.stroke(); }],
      [C.begar, c => { c.beginPath(); c.arc(18.8, 30.5, 1.5, 0, TAU); c.fill(); }], ] },
  };

  /** Half-length block-print portrait. who: 'dadosa'|'kesar'|'sunita' (+ 'salim'|'bablu'|'tinku' from motifs-more.js). (x = centre, y = top, h = height).
   *  o: flip, hands (Dadosa's folded hands), base (opaque ground colour under the inks), misreg, seed. */
  function portrait(ctx, who, x, y, h, o = {}) { const P = people[who], k = h / 120, base = o.seed ?? (who.length * 101);
    ctx.save(); ctx.translate(x, y); ctx.scale(o.flip ? -k : k, k); const L = o.hands && P.hands ? P.layers.concat(P.hands) : P.layers;
    if (o.base) L.forEach(([col, fn]) => { if (col !== C.syahi && col !== 'shade') stampShape(ctx, c => fn(c, o), o.base); }); // opaque ground under the inks
    const tok = { skin: P.skin, shade: mix(P.skin, '#2A140A', 0.42), lip: mix(P.skin, '#6E2420', 0.5) };
    L.forEach(([col, fn], i) => inkLayer(ctx, c => fn(c, o), tok[col] || col,
      { seed: base + i * 17, misreg: o.misreg ?? 0.9, mottle: col === C.syahi ? 0.35 : 0.45, grain: 0.18, soft: 0.35, density: col === 'shade' ? 0.75 : 0.95 }));
    ctx.restore();
  }
  const Art = { C, TAU, rng, rgba, mix, clamp, hex2rgb, smooth,
    setScale(s) { st.S = s; }, setCanvasFactory(f) { st.make = f; }, get scale() { return st.S; },
    makeCanvas, releasePool, gradFill, fbmTile, clothWeave, clothFill, weaveOverlay, paperSlip, deckle, rrect,
    inkLayer, stampShape, stains, cut, at, printMotif, motifMask, motifs, scallop, petal, woodBlock, woodGrain,
    poly, disc, polar, ribbon, bez, leafPath, sc, crown, portrait, hand, headPath, patternFill, tiles: T,
    /** Portrait internals for the files that add people (motifs-more.js) and dress them (scenes-story.js). */
    _pp: { people, headPath, faceShade, lips, eyeP, eyeInk, eyeWhite, torso, clasp, safa, sOdhni },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Art; else root.ChhaapArt = Art;
})(typeof self !== 'undefined' ? self : this);
