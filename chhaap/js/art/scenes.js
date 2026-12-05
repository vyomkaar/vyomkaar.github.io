/* CHHAAP · scenes.js — window.ChhaapScenes: block-printed backdrops and props for the engine.
 * Load order: art.js → scenes.js → scenes-process.js. All draws are in CSS px on a ctx that already
 * carries the DPR transform; static layers are cached in offscreen canvases keyed by (W,H,scale) and
 * only animated bits are drawn live, so every call is cheap enough for 60 fps on a phone.
 * Never uses ctx.filter (Safari). */
(function (root) {
  'use strict';
  const Art = root.ChhaapArt;
  const { C, TAU, rng, rgba, mix, clamp, inkLayer, at, motifs, printMotif } = Art;
  const S = () => Art.scale;
  const F = { d: "'Rozha One', Georgia, serif", ui: "'Mukta', 'Segoe UI', sans-serif", h: "'Martel', Georgia, serif" };

  // ---------- cache: offscreen layers keyed by group|key, rebuilt when size or scale changes; LRU per entry
  const store = new Map(), now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function cached(group, key, w, h, build) {
    const k = group + '|' + key, s = S(), pw = Math.ceil(w * s), ph = Math.ceil(h * s);
    let e = store.get(k);
    if (!e || e.cv.width !== pw || e.cv.height !== ph || e.s !== s) {
      if (e) e.cv.width = e.cv.height = 0;
      if (!depth++) guard = now();
      const cv = Art.makeCanvas(pw, ph), c = cv.getContext('2d'); c.setTransform(s, 0, 0, s, 0, 0);
      try { build(c); } finally { depth--; }
      Art.releasePool(); e = { cv, group, s, px: pw * ph, t: guard }; store.set(k, e); if (!depth) evict(guard - 500);
    }
    e.t = Math.max(e.t, now()); return e.cv;
  }
  let depth = 0, guard = 0;
  /** Keeps total cached pixels under ~6 full screens by dropping the least recently used layers.
   *  Anything used in the 0.5 s before the current build began is never dropped (no thrash). */
  function evict(old) {
    const budget = 6 * 430 * 932 * S() * S();
    let tot = 0; for (const e of store.values()) tot += e.px;
    while (tot > budget) {
      let lk = null, le = null; for (const [k, e] of store) if (e.t < old && (!le || e.t < le.t)) { lk = k; le = e; }
      if (!le) return;
      tot -= le.px; le.cv.width = le.cv.height = 0; store.delete(lk);
    }
  }
  /** Drops every cached layer (e.g. on a memory warning). Optional; caches rebuild on demand. */
  function clearCache() { for (const e of store.values()) e.cv.width = e.cv.height = 0; store.clear(); }
  /** Draws a cached layer at its CSS-px origin (no resampling). */
  const blit = (ctx, cv, x = 0, y = 0) => ctx.drawImage(cv, x, y, cv.width / S(), cv.height / S());
  const sizeKey = (W, H) => Math.round(W) + 'x' + Math.round(H);

  // ---------- shared painting helpers
  const blob = (c, x, y, rx, ry, a = 0) => { c.moveTo(x + rx * Math.cos(a), y + rx * Math.sin(a)); c.ellipse(x, y, rx, ry, a, 0, TAU); };
  function vignette(c, W, H, a = 0.35, cy = 0.45) {
    const g = c.createRadialGradient(W / 2, H * cy, H * 0.22, W / 2, H * 0.5, H * 0.78);
    g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, `rgba(20,10,4,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); Art.rrect(c, x, y, w, h, r); }
  /** Block-printed wood plank: base, grain, mottle, edge light. */
  function plank(c, x, y, w, h, base, seed, o = {}) {
    c.save(); c.beginPath(); o.r ? Art.rrect(c, x, y, w, h, o.r) : c.rect(x, y, w, h); c.clip();
    Art.woodGrain(c, x, y, w, h, seed, base);
    Art.patternFill(c, Art.tiles.cloud(), seed, 0.18, 'source-over', 1.2);
    if (o.light !== false) { c.fillStyle = 'rgba(255,224,176,0.16)'; c.fillRect(x, y, w, Math.max(1.5, h * 0.04)); c.fillStyle = 'rgba(20,8,2,0.28)'; c.fillRect(x, y + h - Math.max(1.5, h * 0.05), w, h); }
    c.restore();
  }
  /** Soft drop shadow of a shape via shadowBlur (works everywhere). */
  function dropShadow(c, shape, blur, dx, dy, a) {
    c.save(); c.shadowColor = `rgba(25,12,4,${a})`; c.shadowBlur = blur * S(); c.shadowOffsetX = (dx + 4000) * S(); c.shadowOffsetY = dy * S();
    c.translate(-4000, 0); c.beginPath(); shape(c); c.fillStyle = '#000'; c.fill(); c.restore();
  }
  /** A neem canopy: many small neem-leaf sprays in three greens. */
  function neem(c, clusters, n, seed, sc = 24) {
    const xs = clusters.map(q => q[0]), ys = clusters.map(q => q[1]), m = Math.max(...clusters.map(q => q[2])) + sc * 2.5;
    const box = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m];
    const sprays = (col, cnt, sd, k, spread) => { const q = rng(sd); inkLayer(c, cc => { for (let i = 0; i < cnt; i++) { const [x, y, s] = clusters[i % clusters.length], a = q() * TAU, d = s * spread * Math.sqrt(q()); at(cc, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, k + q() * 8, a + (q() - 0.5) * 1.2, m => motifs.neemBel(m, 'solid', 1.8)); } }, col, { mottle: 0.3, seed: sd + 1, box }); };
    sprays('#3E5634', n, seed, sc, 0.6); sprays(C.neem, Math.round(n * 0.8), seed + 4, sc * 0.85, 0.7); sprays('#8AA56A', Math.round(n * 0.28), seed + 6, sc * 0.62, 0.6);
  }

  // ---------- courtyard: morning in a Bagru printer's courtyard (title / story backdrop)
  function courtyardLayout(W, H) {
    const wallTop = H * 0.13, wallBot = H * 0.5, rope = x => H * 0.205 + Math.sin(clamp((x - W * 0.28) / (W * 0.8)) * Math.PI) * H * 0.022;
    const cw = W * 0.15, xs = [0.33, 0.51, 0.68, 0.86].map(f => W * f), hs = [0.15, 0.185, 0.135, 0.165].map(f => H * f);
    return { wallTop, wallBot, rope, cloths: xs.map((x, i) => ({ x, w: i === 3 ? cw * 1.05 : cw, h: hs[i], y: rope(x + cw / 2) })) };
  }
  /** tm: 'morning' (default) | 'evening' | 'night'; the other two times add their sky and finish via ChhaapScenes.courtyardTime. */
  function courtyardBack(c, W, H, tm = 'morning') {
    const Ly = courtyardLayout(W, H), wt = Ly.wallTop, wb = Ly.wallBot, X = tm !== 'morning' && root.ChhaapScenes.courtyardTime;
    if (X) X.sky(c, W, H, tm, wt); else {
      Art.gradFill(c, 0, 0, W, wt + 30, [[0, '#E8BF72'], [0.55, '#F1D597'], [1, '#F6E6BE']], { seed: 3, cloud: 0.5, cloudCol: '#FBF0D2' });
      const sx = W * 0.8, sy = H * 0.07, sr = W * 0.085;
      inkLayer(c, cc => { cc.beginPath(); cc.arc(sx, sy, sr, 0, TAU); cc.fill(); }, C.marigold, { mottle: 0.35, seed: 3, box: [sx - sr, sy - sr, sr * 2, sr * 2] });
      inkLayer(c, cc => at(cc, sx, sy, 1, 0, k => { k.beginPath(); Art.scallop(k, sr * 1.42, sr * 0.14, 22); Art.scallop(k, sr * 1.3, sr * 0.12, 22); k.fill('evenodd'); }), C.marigold, { mottle: 0.5, density: 0.6, seed: 4, box: [sx - sr * 1.5, sy - sr * 1.5, sr * 3, sr * 3] });
    }
    // neighbour's roof with a water tank (today's Bagru) beyond the parapet
    const nt = wt - H * 0.03, tx = W * 0.56, tw = W * 0.085, th = H * 0.034;
    inkLayer(c, cc => { cc.fillRect(W * 0.44, nt, W * 0.6, H * 0.04); at(cc, W * 0.44 - 4, nt - 5, 10, 0, k => motifs.kanguraBand(k, 'solid', W * 0.6 / 10 + 1)); }, '#DDBF92', { mottle: 0.3, seed: 7, density: 0.85, box: [W * 0.4, nt - 12, W * 0.62, H * 0.06] });
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(tx, nt - 2); cc.lineTo(tx, nt - th + 4); cc.quadraticCurveTo(tx + tw / 2, nt - th - 4, tx + tw, nt - th + 4); cc.lineTo(tx + tw, nt - 2); cc.closePath(); cc.fill(); }, '#34322E', { mottle: 0.3, seed: 8, density: 0.9, box: [tx - 4, nt - th - 8, tw + 8, th + 10] });
    inkLayer(c, cc => { for (let i = 1; i < 4; i++) cc.fillRect(tx + 2, nt - th + 4 + i * th / 4.2, tw - 4, 1.4); cc.fillRect(tx + tw * 0.15, nt - th + 5, 2.2, th - 8); }, '#5A5752', { mottle: 0.2, seed: 9, density: 0.8, misreg: 0, box: [tx - 4, nt - th - 8, tw + 8, th + 10] });
    // lime-washed wall with a kangura parapet
    inkLayer(c, cc => { cc.fillRect(0, wt, W, wb - wt + 4); at(cc, -6, wt - 9, 18, 0, k => motifs.kanguraBand(k, 'solid', W / 18 + 1)); }, C.lime, { mottle: 0.16, misreg: 0.5, seed: 5, soft: 0 });
    inkLayer(c, cc => { cc.fillRect(0, wt, W, 4); cc.fillRect(0, wt + 9, W, 1.5); }, '#C9B288', { mottle: 0.4, seed: 6, box: [0, wt, W, 12] });
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(0, wb + 4); for (let x = 0; x <= W; x += 6) cc.lineTo(x, wb - H * 0.07 + Math.sin(x * 0.05) * 1.2); cc.lineTo(W, wb + 4); cc.fill(); }, '#B8674A', { seed: 21, mottle: 0.45, density: 0.78, box: [0, wb - H * 0.08, W, H * 0.09] });
    Art.stains(c, 0, wt + H * 0.12, W, H * 0.16, C.indigoM, 22, { density: 0.28, washes: 6, drips: 7, size: 26, dots: 40 });
    Art.stains(c, 0, wb - H * 0.08, W, H * 0.08, C.indigoD, 23, { density: 0.3, washes: 4, drips: 0, dots: 24, size: 10 });
    Art.stains(c, W * 0.3, wt + H * 0.2, W * 0.5, H * 0.1, C.begar, 24, { density: 0.16, washes: 3, drips: 4, size: 14, dots: 16 });
    // arched doorway (indigo door, red frame) and a niche with a brass lota
    const dx = W * 0.6, dw = W * 0.2, dt = wb - H * 0.25;
    const arch = (cc, x, y, w, h) => { cc.moveTo(x, y + h); cc.lineTo(x, y + w * 0.5); cc.bezierCurveTo(x, y + w * 0.12, x + w * 0.32, y + w * 0.04, x + w / 2, y - w * 0.14); cc.bezierCurveTo(x + w * 0.68, y + w * 0.04, x + w, y + w * 0.12, x + w, y + w * 0.5); cc.lineTo(x + w, y + h); cc.closePath(); };
    inkLayer(c, cc => { cc.beginPath(); arch(cc, dx - 5, dt - 5, dw + 10, wb - dt + 5); cc.fill(); }, C.begar, { mottle: 0.5, seed: 25, box: [dx - 8, dt - dw * 0.3, dw + 16, wb - dt + dw * 0.3] });
    inkLayer(c, cc => { cc.beginPath(); arch(cc, dx, dt, dw, wb - dt); cc.fill(); }, C.indigoD, { mottle: 0.35, seed: 26, box: [dx - 8, dt - dw * 0.3, dw + 16, wb - dt + dw * 0.3] });
    inkLayer(c, cc => { cc.fillRect(dx + dw / 2 - 1, dt + dw * 0.2, 2, wb - dt - dw * 0.2); const q = rng(4); cc.beginPath(); for (let j = 0; j < 7; j++) for (const s of [-1, 1]) blob(cc, dx + dw / 2 + s * dw * 0.25, dt + dw * 0.45 + j * (wb - dt - dw * 0.5) / 7, 1.6, 1.6); cc.fill(); }, '#5D7AA0', { mottle: 0.3, seed: 27, density: 0.85, box: [dx, dt, dw, wb - dt] });
    const nx = W * 0.4, ny = wt + H * 0.16, nw = W * 0.09;
    inkLayer(c, cc => { cc.beginPath(); arch(cc, nx, ny, nw, nw * 1.1); cc.fill(); }, '#8A6F4E', { mottle: 0.4, seed: 28, box: [nx - 4, ny - nw * 0.3, nw + 8, nw * 1.5] });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(nx + nw / 2, ny + nw * 0.85, nw * 0.22, nw * 0.2, 0, 0, TAU); cc.fill(); cc.fillRect(nx + nw * 0.4, ny + nw * 0.55, nw * 0.2, nw * 0.12); cc.fillRect(nx + nw * 0.33, ny + nw * 0.52, nw * 0.34, nw * 0.06); }, '#C9973F', { mottle: 0.3, seed: 29, box: [nx - 4, ny - nw * 0.3, nw + 8, nw * 1.5] });
    // neem tree, left
    inkLayer(c, cc => { const br = (p, w) => { cc.lineWidth = w; cc.beginPath(); cc.moveTo(p[0][0] * W, p[0][1] * H); cc.bezierCurveTo(p[1][0] * W, p[1][1] * H, p[2][0] * W, p[2][1] * H, p[3][0] * W, p[3][1] * H); cc.stroke(); };
      br([[0.12, 0.56], [0.1, 0.45], [0.2, 0.36], [0.16, 0.24]], 15); br([[0.165, 0.33], [0.24, 0.29], [0.3, 0.24], [0.34, 0.2]], 6); br([[0.16, 0.27], [0.1, 0.21], [0.05, 0.18], [-0.01, 0.17]], 6); br([[0.17, 0.27], [0.18, 0.2], [0.26, 0.13], [0.25, 0.07]], 5); }, '#4A3626', { mottle: 0.35, seed: 30, box: [-20, 0, W * 0.4, H * 0.58] });
    neem(c, [[0.08 * W, 0.09 * H, 62], [0.3 * W, 0.06 * H, 54], [0.42 * W, 0.15 * H, 40], [0.02 * W, 0.19 * H, 50], [0.24 * W, 0.17 * H, 46], [-0.02 * W, 0.05 * H, 54], [0.47 * W, 0.08 * H, 34], [0.38 * W, 0.11 * H, 38]], 150, 40);
    // the drying rope
    inkLayer(c, cc => { cc.lineWidth = 1.6; cc.beginPath(); for (let x = W * 0.3; x <= W + 4; x += 4) cc.lineTo(x, Ly.rope(x)); cc.stroke(); }, C.syahi, { seed: 42, box: [W * 0.28, H * 0.17, W * 0.74, H * 0.08] });
    // the long printing table, seen from the front, and the floor
    const tt = wb - H * 0.005, tb = wb + H * 0.035;
    Art.gradFill(c, 0, wb, W, H - wb, [[0, '#CDB283'], [0.25, '#D9C39A'], [1, '#E6D6B2']], { seed: 9, cloud: 0.45 });
    inkLayer(c, cc => { const q = rng(31); cc.beginPath(); for (let i = 0; i < 14; i++) blob(cc, q() * W, wb + H * (0.08 + q() * 0.4), 10 + q() * 30, 3 + q() * 6); cc.fill(); }, '#8C7A5C', { density: 0.07, mottle: 0.6, soft: 1.5, seed: 31, box: [-40, wb, W + 80, H * 0.5] });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(W * 0.14, wb + H * 0.075, W * 0.3, H * 0.022, 0, 0, TAU); cc.fill(); }, '#5E4A30', { density: 0.22, mottle: 0.5, soft: 3, seed: 32, box: [-W * 0.2, wb, W * 0.7, H * 0.12] });
    const top = cc => { cc.moveTo(W * 0.24, tt); cc.lineTo(W + 4, tt); cc.lineTo(W + 4, tb); cc.lineTo(W * 0.21, tb); cc.closePath(); };
    inkLayer(c, cc => { cc.fillRect(W * 0.21, tb, W, H * 0.014); for (const lx of [0.25, 0.62, 0.95]) cc.fillRect(W * lx, tb + H * 0.012, 9, H * 0.04); }, C.sheesham, { mottle: 0.4, seed: 33, box: [W * 0.2, tb - 4, W * 0.82, H * 0.07] });
    inkLayer(c, cc => { cc.beginPath(); top(cc); cc.fill(); }, '#B7A07A', { mottle: 0.3, seed: 34, box: [W * 0.2, tt - 4, W * 0.82, tb - tt + 8] });
    Art.clothFill(c, cc => { cc.moveTo(W * 0.3, tt + 2); cc.lineTo(W * 0.92, tt + 2); cc.lineTo(W * 0.93, tb - 2); cc.lineTo(W * 0.28, tb - 2); cc.closePath(); }, C.harda, 35);
    for (let i = 0; i < 4; i++) { const x = W * (0.36 + i * 0.12), y = (tt + tb) / 2; inkLayer(c, cc => at(cc, x, y, 1, 0, k => { k.scale(W * 0.07, H * 0.018); motifs.buti(k); }), C.syahi, { seed: 36 + i, misreg: 0.4, box: [x - 20, y - 20, 40, 40] }); }
    inkLayer(c, cc => { cc.fillRect(W * 0.82, tt - H * 0.012, W * 0.07, H * 0.014); cc.fillRect(W * 0.845, tt - H * 0.024, W * 0.02, H * 0.014); cc.beginPath(); cc.arc(W * 0.855, tt - H * 0.026, W * 0.016, 0, TAU); cc.fill(); }, '#4a2a18', { mottle: 0.3, seed: 40, box: [W * 0.8, tt - H * 0.06, W * 0.12, H * 0.07] });
    Art.weaveOverlay(c, 7, 0.55);
    vignette(c, W, H, 0.2, 0.3);
    if (X) X.after(c, W, H, tm, Ly);
  }
  /** One hanging printed cloth as a sprite (top edge at y=0, slanted by `slope`). */
  function clothSprite(i, key, w, h, slope) {
    return cached('courtyard', 'cloth' + i + key, w + 8, h + Math.abs(slope) + 10, c => {
      c.translate(4, Math.max(0, -slope) + 2);
      const grounds = [C.begar, C.indigoM, C.harda, C.green], gnd = grounds[i];
      const shape = cc => { cc.moveTo(0, 0); cc.lineTo(w, slope); for (let t = 1; t >= -0.001; t -= 0.1) cc.lineTo(w * t, h + slope * t + Math.sin(t * 7 + i) * 2.5); cc.closePath(); };
      Art.clothFill(c, shape, gnd, 90 + i, { blotch: 0.14 });
      c.save(); c.beginPath(); shape(c); c.clip();
      if (i === 0) { for (let j = 0; j < 6; j++) for (let k = 0; k < 3; k++) printMotif(c, 'buti', w * (0.18 + k * 0.32) + (j % 2) * w * 0.16, h * 0.1 + j * h * 0.155, w * 0.28, C.cream, 'solid', { mottle: 0.4, seed: k * 7 + j, misreg: 0.4 }); }
      if (i === 1) inkLayer(c, k => { k.beginPath(); for (let j = 0; j < 16; j++) for (let q = 0; q < 6; q++) blob(k, w * (0.08 + q * 0.17) + (j % 2) * w * 0.085, h * 0.05 + j * h * 0.062, 1.7, 1.7); k.fill(); }, C.cream, { mottle: 0.4, seed: 51 });
      if (i === 2) for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) { const x = w * (0.27 + k * 0.46), y = h * (0.17 + j * 0.31); printMotif(c, 'gainda', x, y, w * 0.4, C.begar, 'datta', { seed: 60 + j * 2 + k, mottle: 0.45 }); printMotif(c, 'gainda', x, y, w * 0.4, C.syahi, 'rekh', { seed: 70 + j * 2 + k, misreg: 0.3 }); }
      if (i === 3) { inkLayer(c, k => { at(k, 0, h - 12, 11, 0, m => motifs.kanguraBand(m, 'solid', w / 11 + 1)); k.fillRect(0, h - 21, w, 2.5); }, C.begar, { seed: 81 }); inkLayer(c, k => { k.beginPath(); for (let j = 0; j < 8; j++) for (let q = 0; q < 4; q++) blob(k, w * (0.14 + q * 0.24) + (j % 2) * w * 0.12, h * 0.07 + j * h * 0.09, 2.1, 2.1); k.fill(); }, C.cream, { seed: 82 }); }
      for (const [fx, fw, a] of [[0.35, 0.16, 0.16], [0.75, 0.12, 0.12]]) { const g = c.createLinearGradient(w * (fx - fw), 0, w * (fx + fw), 0); g.addColorStop(0, 'rgba(30,15,5,0)'); g.addColorStop(0.5, `rgba(30,15,5,${a})`); g.addColorStop(1, 'rgba(30,15,5,0)'); c.fillStyle = g; c.fillRect(0, -10, w, h + 30); }
      c.restore();
      inkLayer(c, cc => { cc.lineWidth = 2.6; cc.beginPath(); cc.moveTo(5, 2); cc.lineTo(5, -4); cc.moveTo(w - 5, slope + 2); cc.lineTo(w - 5, slope - 4); cc.stroke(); }, '#6b4a2a', { seed: 95 + i });
    });
  }
  /** One of the player's own cloths on the line: the same hang, folds and pegs as the others. */
  function lineSprite(im, i, w, h, slope) {
    return cached('courtyard', 'mine' + i + '|' + im.key + '|' + Math.round(w) + 'x' + Math.round(h), w + 8, h + Math.abs(slope) + 10, c => {
      c.translate(4, Math.max(0, -slope) + 2);
      const shape = cc => { cc.moveTo(0, 0); cc.lineTo(w, slope); for (let t = 1; t >= -0.001; t -= 0.1) cc.lineTo(w * t, h + slope * t + Math.sin(t * 7 + i) * 2.5); cc.closePath(); };
      c.save(); c.beginPath(); shape(c); c.clip();
      const iw = im.cv.width, ih = im.cv.height, sc = Math.max(w / iw, (h + Math.abs(slope)) / ih); // cover the hang, top edge on the rope
      c.drawImage(im.cv, (w - iw * sc) / 2, Math.min(0, slope), iw * sc, ih * sc);
      for (const [fx, fw, a] of [[0.35, 0.16, 0.16], [0.75, 0.12, 0.12]]) { const g = c.createLinearGradient(w * (fx - fw), 0, w * (fx + fw), 0); g.addColorStop(0, 'rgba(30,15,5,0)'); g.addColorStop(0.5, `rgba(30,15,5,${a})`); g.addColorStop(1, 'rgba(30,15,5,0)'); c.fillStyle = g; c.fillRect(0, -10, w, h + 30); }
      c.restore();
      inkLayer(c, cc => { cc.lineWidth = 2.6; cc.beginPath(); cc.moveTo(5, 2); cc.lineTo(5, -4); cc.moveTo(w - 5, slope + 2); cc.lineTo(w - 5, slope - 4); cc.stroke(); }, '#6b4a2a', { seed: 95 + i });
    });
  }
  /** o.time: 'morning' (default) | 'evening' (low sun, cloth laid out on the ground) | 'night' (one bulb, the jajam). */
  function courtyard(ctx, W, H, t = 0, o = {}) {
    const key = sizeKey(W, H), Ly = courtyardLayout(W, H), tm = o && (o.time === 'evening' || o.time === 'night') ? o.time : 'morning', X = root.ChhaapScenes.courtyardTime;
    if (tm !== 'morning' && X) { blit(ctx, cached('courtyard', tm + key, W, H, c => courtyardBack(c, W, H, tm))); X.live(ctx, W, H, t, tm, Ly); return; }
    blit(ctx, cached('courtyard', 'back' + key, W, H, c => courtyardBack(c, W, H)));
    Ly.cloths.forEach((cl, i) => {
      const slope = Ly.rope(cl.x + cl.w) - Ly.rope(cl.x), mine = o && o.line && o.line[i], spr = mine ? lineSprite(mine, i, cl.w, cl.h, slope) : clothSprite(i, key, cl.w, cl.h, slope), off = Math.max(0, -slope) + 2;
      const sway = Math.sin(t * 1.15 + i * 1.7) * 0.035 + Math.sin(t * 2.3 + i) * 0.012, y0 = Ly.rope(cl.x);
      ctx.save(); ctx.translate(cl.x, y0); ctx.transform(1, 0, sway, 1 + Math.sin(t * 1.7 + i) * 0.006, 0, 0);
      ctx.globalAlpha = 0.16; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(spr, 2, -off + 7, spr.width / S(), spr.height / S());
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(spr, -4, -off, spr.width / S(), spr.height / S());
      ctx.restore();
    });
    // a few neem leaves drifting down
    ctx.save(); ctx.fillStyle = C.neem;
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.07 + i * 0.37) % 1), x = W * (0.1 + i * 0.22) + Math.sin(t * 1.3 + i * 2) * 14, y = H * 0.12 + p * H * 0.5;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8; ctx.beginPath(); ctx.ellipse(x, y, 4, 1.6, Math.sin(t * 2 + i) * 1.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- table: the long padded printing table seen from above, with the trolley bar and rack
  function tableBack(c, W, H, L) {
    const r = rng(203);
    c.fillStyle = '#A48D6B'; c.fillRect(0, 0, W, H);
    Art.patternFill(c, Art.tiles.cloud(), 201, 0.3, 'source-over', 2.4);
    // years of prints bled through into the padding, faint
    const ms = [['gainda', 'rekh'], ['buti', 'solid'], ['kamal', 'solid'], ['gainda', 'datta'], ['jaali', 'rekh']], cols = [C.syahi, C.begar, C.indigoM, C.dabuWet, C.ironMadder];
    for (let i = 0; i < 26; i++) { const [m, pt] = ms[(r() * ms.length) | 0], sz = 48 + r() * 70; printMotif(c, m, r() * W, r() * H, sz, cols[(r() * cols.length) | 0], pt, { seed: 300 + i, density: 0.05 + r() * 0.08, mottle: 0.75, rot: (r() - 0.5) * 0.3, misreg: 0 }); }
    Art.stains(c, 0, 0, W, H * 0.5, C.begar, 205, { density: 0.1, washes: 4, drips: 0, dots: 30 });
    Art.stains(c, 0, H * 0.4, W, H * 0.5, C.indigoM, 206, { density: 0.08, washes: 4, drips: 0, dots: 20 });
    Art.weaveOverlay(c, 207, 1.15);
    // wooden side rails
    for (const x of [0, W - 9]) plank(c, x, -2, 9, H + 4, '#4f2e1b', 210 + x, { light: false });
    const gl = c.createLinearGradient(9, 0, 22, 0); gl.addColorStop(0, 'rgba(25,12,4,0.35)'); gl.addColorStop(1, 'rgba(25,12,4,0)'); c.fillStyle = gl; c.fillRect(9, 0, 13, H);
    const gr = c.createLinearGradient(W - 9, 0, W - 22, 0); gr.addColorStop(0, 'rgba(25,12,4,0.35)'); gr.addColorStop(1, 'rgba(25,12,4,0)'); c.fillStyle = gr; c.fillRect(W - 22, 0, 13, H);
    // the cloth's bed: a damp halo of paste in the padding, contact shadow and pins
    const k = L.cloth;
    if (k) {
      inkLayer(c, cc => { cc.fillRect(k.x - 6, k.y - 6, k.w + 12, k.h + 12); }, '#6E5A40', { density: 0.18, mottle: 0.7, soft: 2.5, seed: 220, box: [k.x - 12, k.y - 12, k.w + 24, k.h + 24] });
      dropShadow(c, cc => cc.rect(k.x, k.y, k.w, k.h), 4, 0, 1.2, 0.4);
      const pin = (x, y) => {
        c.fillStyle = 'rgba(30,15,5,0.35)'; c.beginPath(); c.arc(x + 0.9, y + 1.2, 2.6, 0, TAU); c.fill();
        c.fillStyle = '#8C6A2E'; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); c.fillStyle = '#D8B45A'; c.beginPath(); c.arc(x - 0.5, y - 0.5, 1.5, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,248,220,0.8)'; c.beginPath(); c.arc(x - 0.8, y - 0.9, 0.55, 0, TAU); c.fill();
      };
      const nx = Math.max(2, Math.round(k.w / 52)), ny = Math.max(2, Math.round(k.h / 60));
      for (let i = 0; i <= nx; i++) { const x = k.x + 3 + (k.w - 6) * i / nx; pin(x, k.y - 2.5); pin(x, k.y + k.h + 2.5); }
      for (let j = 1; j < ny; j++) { const y = k.y + k.h * j / ny; pin(k.x - 2.5, y); pin(k.x + k.w + 2.5, y); }
    }
    // the trolley bar: a sheesham shelf, slots where the saj sit, and the carved block rack
    const b = L.bar;
    if (b) {
      dropShadow(c, cc => cc.rect(b.x, b.y, b.w, b.h + 40), 16, 0, -3, 0.5);
      plank(c, b.x, b.y, b.w, b.h + 40, '#553220', 12);
      c.fillStyle = 'rgba(255,214,160,0.2)'; c.fillRect(b.x, b.y, b.w, 2); c.fillStyle = 'rgba(20,8,2,0.35)'; c.fillRect(b.x, b.y + 2, b.w, 1.5);
      for (const t of L.trays || []) { rr(c, t.x - 5, t.y - 5, t.w + 10, t.h + 10, 12); c.fillStyle = 'rgba(15,6,2,0.32)'; c.fill(); }
      const q = L.rack;
      if (q) {
        dropShadow(c, cc => Art.rrect(cc, q.x, q.y, q.w, q.h, 9), 7, 0, 3, 0.55);
        plank(c, q.x, q.y, q.w, q.h, '#7A4A2C', 230, { r: 9 });
        rr(c, q.x + 6, q.y + 6, q.w - 12, q.h - 20, 6); c.fillStyle = 'rgba(25,10,3,0.45)'; c.fill();
        c.save(); rr(c, q.x + 6, q.y + 6, q.w - 12, q.h - 20, 6); c.clip(); const ig = c.createLinearGradient(0, q.y + 6, 0, q.y + 20); ig.addColorStop(0, 'rgba(0,0,0,0.35)'); ig.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = ig; c.fillRect(q.x, q.y, q.w, 20); c.restore();
        const ly = q.y + q.h - 12; // carved front lip: a small kangura band between two rosettes
        inkLayer(c, cc => { at(cc, q.x + 22, ly + 6, 7, 0, m => motifs.kanguraBand(m, 'solid', (q.w - 44) / 7)); }, '#3A2012', { density: 0.7, mottle: 0.3, misreg: 0, seed: 231, box: [q.x, ly - 2, q.w, 16] });
        for (const x of [q.x + 11, q.x + q.w - 11]) inkLayer(c, cc => at(cc, x, ly + 5, 13, 0, m => motifs.gainda(m, 'rekh')), '#3A2012', { density: 0.75, mottle: 0.2, misreg: 0, seed: 232, box: [x - 9, ly - 4, 18, 18] });
        c.fillStyle = 'rgba(255,214,160,0.22)'; c.fillRect(q.x + 6, ly - 2, q.w - 12, 1.2);
      }
    }
    vignette(c, W, H, 0.28, 0.4);
  }
  function table(ctx, W, H, L = {}) {
    const f = o => o ? [o.x, o.y, o.w, o.h].map(Math.round).join(',') : '-';
    const key = sizeKey(W, H) + '|' + f(L.cloth) + '|' + f(L.bar) + '|' + f(L.rack) + '|' + (L.trays || []).map(f).join(';');
    blit(ctx, cached('table', key, W, H, c => tableBack(c, W, H, L)));
  }

  // ---------- the saj (dye tray): wooden tray, bamboo mesh, cloth pad soaked with paste
  const PASTE = {
    syahi: { wet: '#3F3229', dry: '#76634F', pool: '#241C16', name: 'syahi' },
    begar: { wet: '#C9A693', dry: '#E0CEBF', pool: '#A3806D', name: 'begar' },
    dabu: { wet: '#463C33', dry: '#85776A', pool: '#2C251F', name: 'dabu' },
    kashish: { wet: '#B3AA9C', dry: '#D3CDC2', pool: '#8E8578', name: 'kashish' },
  };
  function trayGeo(w, h) { const fw = clamp(Math.min(w, h) * 0.075, 6, 11); return { fw, px: fw + 3, r: Math.min(w, h) * 0.09 }; }
  function padLayer(c, w, h, G, col, pool, seed) {
    const sh = cc => Art.rrect(cc, G.px, G.px, w - 2 * G.px, h - 2 * G.px, G.r * 0.45);
    Art.clothFill(c, sh, col, seed, { blotch: 0.22, weave: 0.9 });
    c.save(); c.beginPath(); sh(c); c.clip();
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.62); g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, `rgba(20,10,4,${pool})`); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
  }
  function trayBase(w, h, paste) {
    const P = PASTE[paste] || PASTE.syahi, G = trayGeo(w, h), m = 12;
    return cached('tray', 'base' + paste + w.toFixed(0) + 'x' + h.toFixed(0), w + 2 * m, h + 2 * m, c => {
      c.translate(m, m);
      dropShadow(c, cc => Art.rrect(cc, 0, 0, w, h, G.r), 8, 0, 3, 0.55);
      plank(c, 0, 0, w, h, '#6B4226', 240, { r: G.r });
      c.strokeStyle = 'rgba(255,220,170,0.25)'; c.lineWidth = 1; rr(c, 0.8, 0.8, w - 1.6, h - 1.6, G.r); c.stroke();
      rr(c, G.fw, G.fw, w - 2 * G.fw, h - 2 * G.fw, G.r * 0.6); c.fillStyle = P.pool; c.fill();
      inkLayer(c, cc => { rr(cc, G.fw, G.fw, w - 2 * G.fw, h - 2 * G.fw, G.r * 0.6); cc.lineWidth = 2.5; cc.stroke(); }, '#120A05', { density: 0.5, soft: 1, mottle: 0.3, seed: 241, misreg: 0 });
      c.save(); rr(c, G.fw, G.fw, w - 2 * G.fw, h - 2 * G.fw, G.r * 0.6); c.clip(); c.strokeStyle = 'rgba(200,170,110,0.35)'; c.lineWidth = 1.1; // bamboo chipri at the pad's edge
      for (let x = G.fw + 2; x < w - G.fw; x += 3.2) { c.beginPath(); c.moveTo(x, G.fw); c.lineTo(x, G.fw + 3); c.moveTo(x, h - G.fw - 3); c.lineTo(x, h - G.fw); c.stroke(); }
      c.restore();
      padLayer(c, w, h, G, P.dry, 0.35, 250);
    });
  }
  function trayWet(w, h, paste) {
    const P = PASTE[paste] || PASTE.syahi, G = trayGeo(w, h);
    return cached('tray', 'wet' + paste + w.toFixed(0) + 'x' + h.toFixed(0), w, h, c => {
      padLayer(c, w, h, G, P.wet, 0.5, 260);
      c.save(); rr(c, G.px, G.px, w - 2 * G.px, h - 2 * G.px, G.r * 0.45); c.clip();
      const q = rng(261), bs = Math.min(w, h) * 0.42; // impressions of earlier dabs
      for (let i = 0; i < 3; i++) { const x = G.px + bs * 0.2 + q() * (w - 2 * G.px - bs * 1.4), y = G.px + bs * 0.1 + q() * (h - 2 * G.px - bs * 1.2); inkLayer(c, cc => { cc.lineWidth = 2; cc.strokeRect(x, y, bs, bs); }, P.pool, { density: 0.35, soft: 1.2, mottle: 0.5, seed: 262 + i, misreg: 0 }); }
      if (paste === 'dabu') inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 90; i++) blob(cc, q() * w, q() * h, 0.6 + q() * 1.6, 0.5 + q() * 1.2, q() * 3); cc.fill(); }, '#8B7D6B', { density: 0.5, mottle: 0.2, seed: 264 });
      c.restore();
    });
  }
  function trayGloss(w, h, paste) {
    const G = trayGeo(w, h), lightCol = paste === 'begar' || paste === 'kashish' ? '#FFFDF6' : '#FFE9CF';
    return cached('tray', 'gloss' + paste + w.toFixed(0) + 'x' + h.toFixed(0), w, h, c => {
      const q = rng(270), iw = w - 2 * G.px, ih = h - 2 * G.px;
      c.save(); rr(c, G.px, G.px, iw, ih, G.r * 0.45); c.clip();
      inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 9; i++) { const u = q(); blob(cc, G.px + iw * (0.1 + 0.8 * u), G.px + ih * (0.15 + 0.7 * (1 - u) + (q() - 0.5) * 0.25), iw * (0.05 + q() * 0.09), ih * (0.02 + q() * 0.03), -0.5 + (q() - 0.5) * 0.3); } cc.fill(); }, lightCol, { density: 0.32, mottle: 0.55, soft: 1.2, misreg: 0, seed: 271 });
      inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 14; i++) blob(cc, G.px + iw * q(), G.px + ih * q(), 0.8 + q() * 1.4, 0.6 + q() * 0.8); cc.fill(); }, '#FFFFFF', { density: 0.5, mottle: 0.1, soft: 0.4, misreg: 0, seed: 272 });
      c.restore();
    });
  }
  function tray(ctx, x, y, w, h, paste = 'syahi', o = {}) {
    const G = trayGeo(w, h), wet = clamp(o.wet ?? 0.6), t = o.t || 0, P = PASTE[paste] || PASTE.syahi;
    const base = trayBase(w, h, paste); ctx.drawImage(base, x - 12, y - 12, base.width / S(), base.height / S());
    if (wet > 0.01) { ctx.save(); ctx.globalAlpha *= Math.min(1, wet * 1.25); blit(ctx, trayWet(w, h, paste), x, y); ctx.restore(); }
    const ix = x + G.px, iy = y + G.px, iw = w - 2 * G.px, ih = h - 2 * G.px;
    ctx.save(); rr(ctx, ix, iy, iw, ih, G.r * 0.45); ctx.clip();
    if (wet > 0.05) { ctx.save(); ctx.globalAlpha *= wet * (0.75 + 0.15 * Math.sin(t * 1.3)); blit(ctx, trayGloss(w, h, paste), x + Math.sin(t * 0.7) * 0.8, y); ctx.restore(); }
    const pr = clamp(o.press || 0); // a dab: the pad dents, paste squeezes to a darker rim, a ripple runs out
    if (pr > 0.01) {
      const px = o.px ?? x + w / 2, py = o.py ?? y + h / 2, bs = Math.min(iw, ih) * 0.6;
      ctx.fillStyle = rgba(P.pool, 0.5 * pr); rr(ctx, px - bs / 2 - 2.5, py - bs / 2 - 2.5, bs + 5, bs + 5, 6); ctx.fill();
      ctx.fillStyle = rgba(P.wet, 0.6 * pr); rr(ctx, px - bs / 2 + 2, py - bs / 2 + 2, bs - 4, bs - 4, 4); ctx.fill();
      const e = (1 - pr) * bs * 0.3 + 6; ctx.strokeStyle = `rgba(255,240,220,${0.22 * pr})`; ctx.lineWidth = 1.6;
      rr(ctx, px - bs / 2 - e, py - bs / 2 - e, bs + 2 * e, bs + 2 * e, 8 + e * 0.5); ctx.stroke();
    }
    ctx.restore();
    if (o.label) { ctx.save(); ctx.font = `400 14px ${F.h}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(246,239,224,0.88)'; ctx.fillText(P.name, x + w / 2, y + h + 5); ctx.restore(); }
  }

  // ---------- blocks: back view (held / on the cloth) and carved face (rack, chest). Square sheesham.
  const PART_MARK = { rekh: C.syahi, datta: C.begar2, solid: C.syahi };
  function sprite(ctx, spr, x, y, rot, k) {
    const w = spr.width / S(), h = spr.height / S();
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (k !== 1) ctx.scale(k, k); ctx.drawImage(spr, -w / 2, -h / 2, w, h); ctx.restore();
  }
  function blockBody(s, seed, motif, part) {
    const m = 6, sp = 0.03 * s;
    return cached('block', `body${motif}${part}${s}_${seed}`, s + 2 * m, s + 2 * m, c => {
      c.translate(m + s / 2, m + s / 2); const h = s / 2, sq = cc => Art.rrect(cc, -h, -h, s, s, sp);
      c.save(); c.beginPath(); sq(c); c.clip();
      Art.woodGrain(c, -h, -h, s, s, 40 + seed, '#5E3820');
      Art.patternFill(c, Art.tiles.cloud(), seed, 0.22, 'source-over', 1);
      inkLayer(c, cc => { cc.lineWidth = s * 0.09; cc.beginPath(); sq(cc); cc.stroke(); }, '#24150C', { density: 0.55, mottle: 0.55, soft: 1, misreg: 0, seed: 41 + seed });
      const q = rng(42 + seed); c.strokeStyle = 'rgba(20,8,2,0.35)'; c.lineWidth = Math.max(0.6, s * 0.008);
      for (let i = 0; i < 9; i++) { const a = q() * TAU, d = s * (0.24 + q() * 0.18); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, s * (0.03 + q() * 0.04), a, a + 1.2); c.stroke(); }
      c.restore();
      c.lineWidth = Math.max(1, s * 0.012); c.strokeStyle = 'rgba(255,220,170,0.32)'; c.beginPath(); c.moveTo(-h + sp, -h + 1); c.lineTo(h - sp, -h + 1); c.moveTo(-h + 1, -h + sp); c.lineTo(-h + 1, h - sp); c.stroke();
      c.strokeStyle = 'rgba(15,5,0,0.5)'; c.beginPath(); c.moveTo(-h + sp, h - 1); c.lineTo(h - sp, h - 1); c.moveTo(h - 1, -h + sp); c.lineTo(h - 1, h - sp); c.stroke();
      // air holes drilled through the block, and a dab of what the face carries (tells rekh from datta when held)
      for (const [x, y] of [[0.31, -0.31], [-0.31, 0.31]]) { c.fillStyle = '#140904'; c.beginPath(); c.arc(x * s, y * s, s * 0.024, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,214,160,0.25)'; c.lineWidth = 1; c.beginPath(); c.arc(x * s, y * s, s * 0.03, 0.6, 2.6); c.stroke(); }
      if (motifs[motif]) inkLayer(c, cc => at(cc, -0.3 * s, -0.3 * s, s * 0.2, 0, k => motifs[motif](k, part)), PART_MARK[part] || C.syahi, { density: 0.62, mottle: 0.45, misreg: 0, seed: 44, box: [-0.45 * s, -0.45 * s, 0.3 * s, 0.3 * s] });
      // the printer's mark: a notch cut in the top edge and a chalk line, so the block's top reads from any angle
      c.fillStyle = '#140904'; c.beginPath(); c.moveTo(-s * 0.07, -h); c.lineTo(0, -h + s * 0.09); c.lineTo(s * 0.07, -h); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(246,239,224,0.85)'; c.lineWidth = Math.max(1.2, s * 0.022); c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -h + s * 0.13); c.lineTo(0, -h + s * 0.27); c.stroke();
      // the turned handle knob
      c.save(); c.shadowColor = 'rgba(15,5,0,0.6)'; c.shadowBlur = s * 0.05 * S(); c.shadowOffsetX = s * 0.03 * S(); c.shadowOffsetY = s * 0.045 * S();
      c.fillStyle = '#3A2012'; c.beginPath(); c.arc(0, 0, s * 0.2, 0, TAU); c.fill(); c.restore();
      c.fillStyle = '#6F4126'; c.beginPath(); c.arc(-s * 0.006, -s * 0.008, s * 0.182, 0, TAU); c.fill();
      c.fillStyle = '#8E5A35'; c.beginPath(); c.arc(-s * 0.02, -s * 0.025, s * 0.15, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(30,12,3,0.55)'; c.lineWidth = Math.max(0.8, s * 0.01); for (const k of [0.125, 0.075]) { c.beginPath(); c.arc(-s * 0.012, -s * 0.016, s * k, 0, TAU); c.stroke(); }
      c.fillStyle = '#A8744A'; c.beginPath(); c.arc(-s * 0.02, -s * 0.024, s * 0.055, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,226,180,0.45)'; c.beginPath(); c.ellipse(-s * 0.075, -s * 0.085, s * 0.055, s * 0.022, -0.75, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,240,210,0.7)'; c.beginPath(); c.arc(-s * 0.03, -s * 0.04, s * 0.012, 0, TAU); c.fill();
      c.save(); c.beginPath(); sq(c); c.clip(); const g = c.createLinearGradient(-h, -h, h, h); g.addColorStop(0, 'rgba(255,220,170,0.14)'); g.addColorStop(0.5, 'rgba(255,220,170,0)'); g.addColorStop(1, 'rgba(0,0,0,0.16)'); c.fillStyle = g; c.fillRect(-h, -h, s, s); c.restore();
    });
  }
  function blockShadow(s, soft) {
    const m = Math.ceil(s * 0.3);
    return cached('block', `sh${s}${soft}`, s + 2 * m, s + 2 * m, c => { c.translate(m + s / 2, m + s / 2); dropShadow(c, cc => Art.rrect(cc, -s / 2, -s / 2, s, s, s * 0.03), soft ? s * 0.13 : s * 0.035, 0, 0, soft ? 0.55 : 0.75); });
  }
  /** Paste squeezed out around the face, seen past the block's edges; lq = load×10 (≥ 11 drips). */
  function blockOoze(s, ink, lq) {
    const m = Math.ceil(s * 0.22), load = lq / 10;
    return cached('block', `oz${s}${ink}${lq}`, s + 2 * m, s + 2 * m, c => {
      c.translate(m + s / 2, m + s / 2); const q = rng(70 + lq), h = s / 2, pts = [], n = 64;
      for (let i = 0; i < n; i++) {
        const u = i / n * 4, side = u | 0, f = u - side, e = s * (0.008 + 0.028 * Math.min(load, 1) + (q() - 0.3) * 0.016 * load);
        pts.push([[-h + f * s, -h - e], [h + e, -h + f * s], [h - f * s, h + e], [-h - e, h - f * s]][side]);
      }
      c.fillStyle = ink; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill();
      if (load > 1) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = q() * 4, side = a | 0, f = 0.1 + (a - side) * 0.8, L = s * (0.06 + q() * 0.09), wd = s * (0.022 + q() * 0.018), B = [[-h + f * s, -h, 0, -1], [h, -h + f * s, 1, 0], [h - f * s, h, 0, 1], [-h, h - f * s, -1, 0]][side], nx = B[2], ny = B[3], tx = -ny, ty = nx, P = (u, v) => [B[0] + nx * u + tx * v, B[1] + ny * u + ty * v];
        const p0 = P(-2, -wd * 1.6), p1 = P(L * 0.55, -wd * 0.45), p2 = P(L, 0), p3 = P(L * 0.55, wd * 0.45), p4 = P(-2, wd * 1.6); c.moveTo(...p0); c.quadraticCurveTo(...P(L * 0.2, -wd * 0.5), ...p1); c.quadraticCurveTo(...P(L * 1.08, -wd * 1.1), ...p2); c.quadraticCurveTo(...P(L * 1.08, wd * 1.1), ...p3); c.quadraticCurveTo(...P(L * 0.2, wd * 0.5), ...p4); c.closePath(); blob(c, ...P(L * 1.35, (q() - 0.5) * wd), wd * 0.55, wd * 0.55); } c.fill(); }
      c.fillStyle = 'rgba(255,245,230,0.28)'; c.beginPath(); for (let i = 0; i < n; i += 5) { const p = pts[i]; blob(c, p[0] * 1.004, p[1] * 1.004, s * 0.012, s * 0.006, q() * 3); } c.fill();
    });
  }
  function block(ctx, motif, part = 'solid', x = 0, y = 0, size = 100, rot = 0, o = {}) {
    const a = o.alpha ?? 1; if (a <= 0) return;
    const lift = clamp(o.lift || 0), press = clamp(o.press || 0), sb = Math.max(8, Math.round(size / 4) * 4), seed = ((o.seed ?? 1) >>> 0) % 3;
    const k = size / sb * (1 + 0.06 * lift) * (1 - 0.035 * press), off = size * (0.02 + 0.09 * lift) * (1 - 0.6 * press);
    ctx.save(); ctx.globalAlpha *= a; const ga = ctx.globalAlpha;
    if (lift < 0.98) { ctx.globalAlpha = ga * (1 - lift); sprite(ctx, blockShadow(sb, false), x + off * 0.5, y + off * 0.7, rot, k); }
    if (lift > 0.02) { ctx.globalAlpha = ga * lift * (0.85 - 0.3 * press); sprite(ctx, blockShadow(sb, true), x + off * 0.6, y + off, rot, k * 1.02); }
    ctx.globalAlpha = ga;
    const load = clamp(o.load || 0, 0, 1.15);
    if (o.ink && load > 0.04) sprite(ctx, blockOoze(sb, o.ink, Math.round(load * 10)), x, y, rot, k);
    sprite(ctx, blockBody(sb, seed, motif, part), x, y, rot, k);
    const clog = clamp(o.clog || 0); // paste dried into the carving shows as a dark crust at the edges
    if (clog > 0.25) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const e = sb * k / 2; ctx.strokeStyle = `rgba(28,14,6,${(clog - 0.25) * 0.8})`; ctx.lineWidth = sb * k * 0.07 * clog; ctx.strokeRect(-e + ctx.lineWidth / 2, -e + ctx.lineWidth / 2, 2 * e - ctx.lineWidth, 2 * e - ctx.lineWidth); ctx.restore(); }
    ctx.restore();
  }
  function blockFace(ctx, motif, part = 'solid', x = 0, y = 0, size = 100, rot = 0, o = {}) {
    const sb = Math.max(8, Math.round(size / 4) * 4), seed = ((o.seed ?? 1) >>> 0) % 3, ink = o.ink || '';
    const spr = cached('face', `${motif}${part}${sb}${ink}${seed}`, sb + 12, sb + 12, c => {
      const s = sb, h = s / 2; c.translate(6 + h, 6 + h);
      const sq = cc => Art.rrect(cc, -h, -h, s, s, s * 0.03);
      dropShadow(c, sq, s * 0.05, s * 0.02, s * 0.03, 0.6);
      c.save(); c.beginPath(); sq(c); c.clip();
      Art.woodGrain(c, -h, -h, s, s, 60 + seed, '#2E190D');
      const q = rng(61 + seed); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = Math.max(0.6, s * 0.01);
      for (let i = 0; i < 40; i++) { const x0 = (q() - 0.5) * s, y0 = (q() - 0.5) * s, a = q() * TAU, l = s * 0.04; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); c.stroke(); }
      c.restore();
      const tile = Art.tileMotifs && Art.tileMotifs.has(motif); // tile blocks are carved right to the edge
      const draw = tile ? cc => { cc.save(); cc.beginPath(); cc.rect(-h + 1, -h + 1, s - 2, s - 2); cc.clip(); at(cc, 0, 0, s * 0.95, 0, k => motifs[motif](k, part)); cc.restore(); } : cc => at(cc, 0, 0, s * 0.86, 0, k => motifs[motif](k, part));
      Art.stampShape(c, draw, '#0E0502', { alpha: 0.85, dx: s * 0.02, dy: s * 0.026 });
      Art.stampShape(c, draw, '#B98458', { alpha: 0.95, dx: -s * 0.009, dy: -s * 0.01 });
      Art.stampShape(c, draw, '#8A5A37');
      c.save(); c.fillStyle = '#000'; draw(c); c.clip(); Art.woodGrain(c, -h, -h, s, s, 63 + seed, '#8A5A37'); c.restore();
      inkLayer(c, draw, ink || (part === 'datta' ? '#7A4434' : '#2A1A10'), { mottle: ink ? 0.45 : 0.6, misreg: 0, density: ink ? 0.85 : 0.5, soft: 0.2, grain: 0.15, seed: 64 + seed });
      c.save(); c.beginPath(); sq(c); c.clip(); c.lineWidth = Math.max(1, s * 0.03); c.strokeStyle = 'rgba(255,215,160,0.18)'; c.beginPath(); sq(c); c.stroke(); c.restore();
    });
    sprite(ctx, spr, x, y, rot, size / sb);
  }

  root.ChhaapScenes = {
    courtyard, table, tray, block, blockFace,
    portrait(ctx, who, x, y, h, o = {}) { Art.portrait(ctx, who, x, y, h, o); },
    motifs: ['buti', 'gainda', 'kamal', 'keri', 'jaali'],
    pastes: Object.keys(PASTE),
    clearCache,
    _h: { cached, blit, sizeKey, blob, vignette, rr, plank, dropShadow, neem, sprite, F, S, courtyardLayout },
  };
})(typeof self !== 'undefined' ? self : this);
