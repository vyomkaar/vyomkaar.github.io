/* CHHAAP · scenes-story.js — the story scenes for window.ChhaapScenes: the courtyard at evening and at night,
 * the drying ground at noon (sun), Salim-chacha's carving bench (carve) and the wedding night (wedding).
 * Load after motifs-more.js. Static art is cached per size (and per texture canvas, for the wedding); only small
 * live bits are drawn each frame. Never uses ctx.filter. */
(function (root) {
  'use strict';
  const Art = root.ChhaapArt, Sc = root.ChhaapScenes; if (!Art || !Sc) return;
  const { C, TAU, rng, rgba, mix, clamp, inkLayer, at, motifs, printMotif } = Art;
  const { cached, blit, sizeKey, blob, vignette, rr, plank, dropShadow, sprite, S } = Sc._h;
  const hash = (Sc._p && Sc._p.hash) || ((i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); });
  const glow = (Sc._p && Sc._p.glow) || (col => cached('fx', 'glow' + col, 200, 200, c => { const g = c.createRadialGradient(100, 100, 0, 100, 100, 100); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(0.35, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, 200, 200); }));

  // ---------- shared helpers
  /** Draws src into the ground trapezoid Q = [yFar, xL, xR, yNear, xL, xR] with true perspective depth
   *  (horizontal strips; rows near the far edge are compressed), clipped to the trapezoid. */
  function persp(c, src, Q, n = 56) {
    const [y0, a0, b0, y1, a1, b1] = Q, r = (b1 - a1) / (b0 - a0), sw = src.width, sh = src.height;
    const yh = Math.abs(r - 1) < 1e-3 ? null : (y1 - r * y0) / (1 - r), vOf = y => yh === null ? (y - y0) / (y1 - y0) : ((y0 - yh) / (y - yh) - 1) / (1 / r - 1);
    const pad = Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0)) / n;
    c.save(); c.beginPath(); c.moveTo(a0, y0); c.lineTo(b0, y0); c.lineTo(b1, y1); c.lineTo(a1, y1); c.closePath(); c.clip();
    for (let k = 0; k < n; k++) { const ya = y0 + (y1 - y0) * k / n, yb = y0 + (y1 - y0) * (k + 1) / n, f = (ya + yb) / 2 - y0, u = f / (y1 - y0);
      const xl = a0 + (a1 - a0) * u - pad, xr = b0 + (b1 - b0) * u + pad, va = clamp(vOf(ya)), vb = clamp(vOf(yb));
      c.drawImage(src, 0, va * sh, sw, Math.max(0.5, (vb - va) * sh), xl, ya - 0.4, xr - xl, yb - ya + 0.8); }
    c.restore();
  }
  /** A flat printed cloth canvas (CSS size w×h at the current scale): ground + weave, then paint(c, w, h). */
  function flatCloth(w, h, ground, seed, paint) {
    const s = S(), cv = Art.makeCanvas(w * s, h * s), c = cv.getContext('2d'); c.setTransform(s, 0, 0, s, 0, 0);
    Art.clothWeave(c, w, h, ground, seed); if (paint) paint(c, w, h); return cv;
  }
  const dots = (c, w, h, col, nx, ny, r, seed) => inkLayer(c, k => { k.beginPath(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) blob(k, (i + 0.5 + (j % 2) * 0.5) * w / nx, (j + 0.5) * h / ny, r, r); k.fill(); }, col, { mottle: 0.4, seed });
  const grid = (c, w, h, m, col, part, nx, ny, sz, seed, half = true) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) printMotif(c, m, (i + 0.5 + (half && j % 2 ? 0.5 : 0)) * w / nx, (j + 0.5) * h / ny, sz, col, part, { seed: seed + i * 7 + j, misreg: 0.5, mottle: 0.45 }); };
  const flameSpr = k => cached('fx', 'sflame' + k, 20, 40, c => inkLayer(c, cc => at(cc, 10, 38, 1, -Math.PI / 2, m => { m.beginPath(); Art.petal(m, 0, 0, 34, 7); m.fill(); }), ['#C0502A', C.marigold, '#F8E3A2'][k], { mottle: 0.2, soft: 0.6, misreg: 0, seed: 700 + k }));
  /** A small oil lamp flame, flickering, at (x,y) (base of the flame), height h. */
  function diyaFlame(ctx, x, y, h, t, i) {
    const f = 0.85 + 0.1 * Math.sin(t * 11 + i * 3) + 0.06 * Math.sin(t * 23 + i);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28 + 0.05 * Math.sin(t * 9 + i); ctx.drawImage(glow('#F2A040'), x - h * 2.2, y - h * 2.6, h * 4.4, h * 4.4); ctx.restore();
    for (let k = 0; k < 3; k++) { const hh = h * f * [1, 0.75, 0.45][k]; ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, Math.sin(t * 3 + i) * 0.1, 1, 0, 0); ctx.drawImage(flameSpr(k), -hh * 0.25, -hh, hh * 0.5, hh); ctx.restore(); }
  }
  function lamp(c, x, y, s, seed) { // a clay diya on a small brass plate
    inkLayer(c, k => { k.beginPath(); k.ellipse(x, y + s * 0.25, s * 1.3, s * 0.32, 0, 0, TAU); k.fill(); }, '#B98E34', { mottle: 0.3, seed, box: [x - s * 2, y - s, s * 4, s * 2] });
    inkLayer(c, k => { k.beginPath(); k.moveTo(x - s, y - s * 0.1); k.quadraticCurveTo(x, y + s * 0.6, x + s, y - s * 0.1); k.lineTo(x + s * 1.2, y - s * 0.3); k.quadraticCurveTo(x, y - s * 0.05, x - s, y - s * 0.1); k.fill(); }, '#9E5638', { mottle: 0.35, seed: seed + 1, box: [x - s * 2, y - s, s * 4, s * 2] });
  }

  // ======================= COURTYARD at evening and at night (hooks used by scenes.js) =======================
  function eveningCloths(c, W, H, wb) {
    const list = [
      [C.begar, (k, w, h) => grid(k, w, h, 'buti', C.cream, 'solid', 5, 3, h * 0.36, 510), [0.6, 0.03, 0.5, 0.69, -0.01, 0.53]],
      [C.indigoM, (k, w, h) => { dots(k, w, h, C.cream, 14, 8, 1.6, 511); grid(k, w, h, 'phool', C.cream, 'solid', 4, 2, h * 0.38, 512); }, [0.655, 0.57, 1.03, 0.79, 0.55, 1.09]],
      [C.harda, (k, w, h) => { for (const [col, pt, sd] of [[C.begar, 'datta', 520], [C.syahi, 'rekh', 530]]) grid(k, w, h, 'gainda', col, pt, 4, 2, h * 0.42, sd, false); }, [0.815, 0.06, 0.72, 1.02, -0.03, 0.78]]];
    list.forEach(([g, paint, q], i) => {
      const cv = flatCloth(220, 130, g, 500 + i * 3, paint), Q = [q[0] * H, q[1] * W, q[2] * W, q[3] * H, q[4] * W, q[5] * W];
      inkLayer(c, k => { k.beginPath(); k.moveTo(Q[1] - 3, Q[0] + 2); k.lineTo(Q[2] - 3, Q[0] + 2); k.lineTo(Q[5] - 6, Q[3] + 2); k.lineTo(Q[4] - 6, Q[3] + 2); k.fill(); }, '#4A3530', { density: 0.3, soft: 2, mottle: 0.3, misreg: 0, seed: 540 + i });
      persp(c, cv, Q); cv.width = cv.height = 0;
      for (const [x, y] of [[Q[1], Q[0]], [Q[2], Q[0]], [Q[4], Q[3]], [Q[5], Q[3]]]) { if (x < 4 || x > W - 4 || y > H - 4) continue; const s = 2.5 + (y - wb) / H * 6, b = [x - 60, y - 12, 76, 24];
        inkLayer(c, k => { k.beginPath(); k.moveTo(x, y - s * 0.4); k.lineTo(x - s * 9, y + s * 0.1); k.lineTo(x, y + s * 0.5); k.fill(); }, '#3E2C30', { density: 0.35, soft: 1.5, mottle: 0.3, misreg: 0, seed: 550, box: b });
        inkLayer(c, k => { k.beginPath(); blob(k, x, y, s * 1.3, s * 0.8); k.fill(); }, '#8C8270', { mottle: 0.3, seed: 551, box: b }); }
    });
  }
  Sc.courtyardTime = {
    sky(c, W, H, tm, wt) {
      if (tm === 'evening') {
        Art.gradFill(c, 0, 0, W, wt + 30, [[0, '#7B7090'], [0.5, '#D59468'], [1, '#EFC38C']], { seed: 13, cloud: 0.5, cloudCol: '#F3D2A2' });
        inkLayer(c, k => { k.beginPath(); blob(k, W * 0.66, wt * 0.32, W * 0.2, 2.6); blob(k, W * 0.84, wt * 0.55, W * 0.13, 2.2); blob(k, W * 0.5, wt * 0.66, W * 0.1, 1.8); k.fill(); }, '#E8A47F', { density: 0.65, mottle: 0.4, soft: 1, seed: 14, box: [0, 0, W, wt + 10] });
      } else Art.gradFill(c, 0, 0, W, wt + 30, [[0, '#0E1324'], [0.6, '#18203B'], [1, '#252C4A']], { seed: 15, cloud: 0.35, cloudCol: '#222B4C' });
    },
    after(c, W, H, tm, Ly) {
      const wt = Ly.wallTop, wb = Ly.wallBot, tt = wb - H * 0.005, tb = wb + H * 0.035;
      if (tm === 'evening') {
        // the house opposite already shades the foot of the wall; the top still catches the sun
        inkLayer(c, k => { k.beginPath(); k.moveTo(0, wt + H * 0.1); k.lineTo(W, wt + H * 0.24); k.lineTo(W, H); k.lineTo(0, H); k.fill(); }, '#8E7C9C', { density: 0.42, soft: 6, mottle: 0.2, misreg: 0, blend: 'multiply', seed: 560 });
        inkLayer(c, k => { k.beginPath(); k.moveTo(W * 0.21, tb + H * 0.012); k.lineTo(W, tb + H * 0.012); k.lineTo(W * 0.58, tb + H * 0.075); k.lineTo(-W * 0.3, tb + H * 0.075); k.fill(); for (const lx of [0.25, 0.62, 0.95]) { k.beginPath(); k.moveTo(W * lx, tb + H * 0.05); k.lineTo(W * lx + 9, tb + H * 0.05); k.lineTo(W * lx - W * 0.3, tb + H * 0.085); k.lineTo(W * lx - W * 0.33, tb + H * 0.085); k.fill(); } }, '#3A2A34', { density: 0.32, soft: 3, mottle: 0.45, misreg: 0, seed: 561 });
        eveningCloths(c, W, H, wb);
        c.save(); c.globalCompositeOperation = 'multiply'; const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,214,170,0.4)'); g.addColorStop(0.5, 'rgba(236,178,140,0.55)'); g.addColorStop(1, 'rgba(178,140,150,0.6)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.35; c.drawImage(glow('#F0A060'), W * 0.35, -H * 0.2, W * 1.3, H * 0.75); c.restore();
        vignette(c, W, H, 0.3, 0.35); return;
      }
      // night: the jajam spread along the table, one block left on it, a bulb hung from the drying rope
      const drape = k => { k.moveTo(W * 0.25, tt + 1); k.lineTo(W + 4, tt + 1); k.lineTo(W + 4, tb + H * 0.052); for (let x = W; x >= W * 0.235; x -= 6) k.lineTo(x, tb + H * 0.05 + Math.sin(x * 0.09) * 1.4); k.lineTo(W * 0.232, tb + H * 0.04); k.closePath(); };
      Art.clothFill(c, drape, C.cream, 570, { blotch: 0.12 });
      c.save(); c.beginPath(); drape(c); c.clip();
      inkLayer(c, k => at(k, W * 0.24, tb + H * 0.04, 9, 0, m => motifs.kanguraBand(m, 'solid', W * 0.8 / 9)), C.begar, { seed: 571, mottle: 0.4, box: [W * 0.2, tb, W * 0.82, H * 0.06] });
      for (let i = 0; i < 7; i++) printMotif(c, 'jaali', W * (0.3 + i * 0.105), tb + H * 0.013, H * 0.026, C.syahi, 'rekh', { seed: 572 + i, mottle: 0.45 });
      c.restore();
      const bx = W * 0.58, by = tt - 2, bs = H * 0.022;
      inkLayer(c, k => { k.fillRect(bx - bs, by - bs * 0.55, bs * 2, bs * 0.55); k.fillRect(bx - bs * 0.25, by - bs * 1.05, bs * 0.5, bs * 0.55); k.beginPath(); k.arc(bx, by - bs * 1.1, bs * 0.38, 0, TAU); k.fill(); }, '#3A2012', { mottle: 0.3, seed: 575, box: [bx - 20, by - 30, 40, 34] });
      inkLayer(c, k => { k.fillRect(W * 0.8, tt - bs * 0.5, W * 0.12, bs * 0.5); }, '#2A1A10', { mottle: 0.3, seed: 576, box: [W * 0.78, tt - 20, W * 0.2, 24] });
      const lx = W * 0.6, ly = H * 0.38, ry = Ly.rope(lx);
      inkLayer(c, k => { k.lineWidth = 1; k.beginPath(); k.moveTo(lx, ry); k.lineTo(lx, ly - 7); k.stroke(); k.fillRect(lx - 2.2, ly - 8, 4.4, 5); }, '#1A1612', { mottle: 0.1, misreg: 0, seed: 577, box: [lx - 10, ry - 4, 20, ly - ry + 10] });
      // darkness everywhere except the pool of light under the bulb
      const s = S(), dk = Art.makeCanvas(W * s, H * s), d = dk.getContext('2d'); d.setTransform(s, 0, 0, s, 0, 0);
      d.fillStyle = '#262A42'; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'destination-out';
      const pool = (x, y, rx, ry, a) => { d.save(); d.translate(x, y); d.scale(rx, ry); const g = d.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.45, `rgba(0,0,0,${a * 0.75})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(-1, -1, 2, 2); d.restore(); };
      pool(lx, ly, H * 0.32, H * 0.3, 0.95); pool(lx, tb + H * 0.06, W * 0.55, H * 0.1, 0.9);
      c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(dk, 0, 0, W, H); dk.width = dk.height = 0;
      c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.4; c.drawImage(glow('#F2A85A'), lx - H * 0.3, ly - H * 0.25, H * 0.6, H * 0.6); c.restore();
      const q = rng(578); inkLayer(c, k => { k.beginPath(); for (let i = 0; i < 50; i++) { const x = q() * W, y = q() * (wt - 4); if (x < W * 0.45 && y < H * 0.2) continue; blob(k, x, y, 0.5 + q() * 0.8, 0.5 + q() * 0.8); } k.fill(); }, C.cream, { density: 0.75, mottle: 0.2, misreg: 0, seed: 579, box: [0, 0, W, wt] });
      inkLayer(c, k => { k.beginPath(); k.moveTo(lx - 4, ly - 3); k.bezierCurveTo(lx - 6, ly + 4, lx - 3, ly + 9, lx, ly + 9); k.bezierCurveTo(lx + 3, ly + 9, lx + 6, ly + 4, lx + 4, ly - 3); k.closePath(); k.fill(); }, '#FFF0C4', { mottle: 0.1, misreg: 0, soft: 0.6, seed: 580, box: [lx - 10, ly - 10, 20, 22] });
    },
    live(ctx, W, H, t, tm, Ly) {
      if (tm === 'night') {
        const lx = W * 0.6, ly = H * 0.38 + 3; ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.32 + 0.025 * Math.sin(t * 7.3) + 0.015 * Math.sin(t * 19); ctx.drawImage(glow('#FFD890'), lx - 26, ly - 26, 52, 52); ctx.restore();
        ctx.fillStyle = 'rgba(60,46,36,0.8)';
        for (let i = 0; i < 2; i++) { const a = t * (2.1 + i * 0.7) + i * 2, r = 14 + 6 * Math.sin(t * 1.3 + i * 4); ctx.beginPath(); ctx.ellipse(lx + Math.cos(a) * r, ly + Math.sin(a * 1.3) * r * 0.6, 1.6, 1, a, 0, TAU); ctx.fill(); }
        return;
      }
      ctx.save(); ctx.strokeStyle = 'rgba(52,38,48,0.75)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const x = ((t * 9 + i * 47) % (W * 0.9 + 60)) + W * 0.4 - 30, y = Ly.wallTop * (0.3 + i * 0.12) + Math.sin(t * 0.7 + i) * 3, f = 2 + 1.6 * Math.sin(t * 7 + i * 2);
        if (x > W + 10) continue; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.quadraticCurveTo(x - 2, y - f, x, y); ctx.quadraticCurveTo(x + 2, y - f, x + 4, y); ctx.stroke(); }
      ctx.fillStyle = '#4E6340';
      for (let i = 0; i < 2; i++) { const p = (t * 0.06 + i * 0.5) % 1, x = W * (0.12 + i * 0.25) + Math.sin(t * 1.3 + i * 2) * 14, y = H * 0.12 + p * H * 0.5;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.75; ctx.beginPath(); ctx.ellipse(x, y, 4, 1.6, Math.sin(t * 2 + i) * 1.2, 0, TAU); ctx.fill(); }
      ctx.restore();
    },
  };

  // ======================= SUN: the open drying ground at noon =======================
  const sunLayout = (W, H) => ({ cloth: { x: Math.round(W * 0.08), y: Math.round(H * 0.31), w: Math.round(W * 0.84), h: Math.round(H * 0.5) }, hz: H * 0.13 });
  function sunDraw(c, W, H) {
    const L = sunLayout(W, H), hz = L.hz, k = L.cloth;
    Art.gradFill(c, 0, 0, W, hz + 6, [[0, '#B7CDD6'], [0.7, '#DCE2D8'], [1, '#EEE7D2']], { seed: 610, cloud: 0.3, cloudCol: '#F4F1E6' });
    const q = rng(611);
    inkLayer(c, cc => { let x = -10; cc.beginPath(); cc.moveTo(-10, hz + 2); while (x < W + 10) { const w = 26 + q() * 44, h = 8 + q() * 16; cc.lineTo(x, hz - h); cc.lineTo(x + w, hz - h); x += w + (q() < 0.3 ? 14 : 0); cc.lineTo(x, hz + 2); } cc.lineTo(W + 10, hz + 2); cc.fill();
      cc.fillRect(W * 0.3, hz - 34, 16, 12); cc.beginPath(); cc.ellipse(W * 0.3 + 8, hz - 34, 8, 2.4, 0, 0, TAU); cc.fill(); }, '#D8CBB0', { mottle: 0.3, seed: 612, box: [0, hz - 50, W, 56] });
    inkLayer(c, cc => { cc.beginPath(); for (const [x, s] of [[0.12, 1], [0.78, 0.8], [0.9, 0.6]]) { for (let i = 0; i < 6; i++) blob(cc, W * x + (q() - 0.5) * 30 * s, hz - 26 * s + (q() - 0.5) * 12 * s, 9 * s + q() * 6 * s, 6 * s + q() * 4 * s); cc.rect(W * x - 1.5, hz - 22 * s, 3, 22 * s); } cc.fill(); }, '#9FA488', { mottle: 0.35, seed: 613, density: 0.85, box: [0, hz - 50, W, 56] });
    Art.gradFill(c, 0, hz, W, H - hz, [[0, '#E4D4AE'], [0.35, '#DEC89C'], [1, '#D2B888']], { seed: 614, cloud: 0.55 });
    inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 26; i++) blob(cc, q() * W, hz + q() * (H - hz), 14 + q() * 40, 3 + q() * 8); cc.fill(); }, '#BFA274', { density: 0.18, mottle: 0.6, soft: 2, seed: 615, box: [0, hz, W, H - hz] });
    // rows of other families' cloth laid out toward the horizon
    const cols = [C.begar, C.indigoM, C.harda, '#EFE6D2', C.indigoD, C.green, C.begar2];
    let n = 0;
    [[0.138, 0.007], [0.152, 0.01], [0.172, 0.015], [0.2, 0.022], [0.24, 0.032]].forEach(([fy, fh], r) => {
      const y = H * fy, h = H * fh, gap = 4 + r * 3, rr2 = rng(640 + r); let x = -rr2() * 30; const strips = [];
      while (x < W) { const w = 30 + r * 16 + rr2() * 30; strips.push([x, w, cols[(rr2() * cols.length) | 0]]); x += w + gap; }
      for (const col of new Set(strips.map(s => s[2]))) inkLayer(c, cc => { cc.beginPath(); for (const [x0, w, cl] of strips) if (cl === col) { cc.moveTo(x0 + 1, y); cc.lineTo(x0 + w - 1, y); cc.lineTo(x0 + w + 1, y + h); cc.lineTo(x0 - 1, y + h); cc.closePath(); } cc.fill(); }, col, { mottle: 0.35, seed: 650 + n++, box: [0, y - 4, W, h + 8] });
      inkLayer(c, cc => { cc.beginPath(); for (const [x0, w, cl] of strips) if (cl !== C.harda && cl !== '#EFE6D2') for (let i = 1; i < w / (3 + r * 2); i++) blob(cc, x0 + i * (3 + r * 2), y + h / 2, 0.5 + r * 0.25, 0.4 + r * 0.2); cc.fill(); }, '#F1E9D8', { density: 0.7, mottle: 0.3, misreg: 0, seed: 680 + r, box: [0, y - 4, W, h + 8] });
    });
    // a woman far off carrying a folded bundle on her head
    const fx = W * 0.7, fy = H * 0.205;
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(fx - 3, fy); cc.lineTo(fx + 3, fy); cc.lineTo(fx + 2, fy - 8); cc.lineTo(fx - 2, fy - 8); cc.fill(); }, C.begar, { mottle: 0.2, misreg: 0, seed: 690, box: [fx - 10, fy - 24, 20, 26] });
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(fx - 2.4, fy - 7); cc.lineTo(fx + 2.4, fy - 7); cc.lineTo(fx + 1.6, fy - 14); cc.lineTo(fx - 1.6, fy - 14); cc.fill(); cc.fillRect(fx - 5, fy - 18.5, 10, 3.2); }, C.indigoM, { mottle: 0.2, misreg: 0, seed: 691, box: [fx - 10, fy - 24, 20, 26] });
    // the neighbours' cloth beside and below ours, cut by the frame
    for (const [x, y, w, h, g, sd, m] of [[-W * 0.3, H * 0.34, W * 0.34, H * 0.44, C.indigoM, 700, 'dots'], [W * 0.96, H * 0.33, W * 0.3, H * 0.46, C.begar, 703, 'buti'], [W * 0.12, H * 0.86, W * 0.76, H * 0.2, C.harda, 706, 'buti']]) {
      const cv = flatCloth(w, h, g, sd, (k, ww, hh) => m === 'dots' ? dots(k, ww, hh, C.cream, 10, 14, 1.8, sd + 1) : grid(k, ww, hh, 'buti', g === C.harda ? C.syahi : C.cream, 'solid', Math.max(2, Math.round(ww / 46)), Math.max(2, Math.round(hh / 50)), 30, sd + 2));
      dropShadow(c, cc => cc.rect(x, y, w, h), 3, 0, 1, 0.25); c.drawImage(cv, x, y, w, h); cv.width = cv.height = 0;
    }
    // stones and scrub in the gaps
    inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 40; i++) { const x = q() * W, y = hz + 20 + q() * (H - hz); if (x > k.x - 8 && x < k.x + k.w + 8 && y > k.y - 8 && y < k.y + k.h + 8) continue; blob(cc, x, y, 1 + q() * 2.4, 0.8 + q() * 1.4, q() * 3); } cc.fill(); }, '#9C8A6A', { mottle: 0.3, seed: 710 });
    vignette(c, W, H, 0.14, 0.5);
  }
  const sun = {
    layout: (W, H) => ({ cloth: { ...sunLayout(W, H).cloth } }),
    back(ctx, W, H, t = 0, s = {}) {
      const key = sizeKey(W, H), k = sunLayout(W, H).cloth;
      blit(ctx, cached('sun', 'plate' + key, W, H, c => sunDraw(c, W, H)));
      const damp = 1 - clamp(s.dry ?? 0); // water soaking into the sand round the cloth; it dries with the cloth
      if (damp > 0.01) { const sp = cached('sun', 'damp' + key, k.w + 60, k.h + 60, c => inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, 18, 18, k.w + 24, k.h + 24, 14); cc.fill(); }, '#9C7E52', { density: 0.55, soft: 6, mottle: 0.55, misreg: 0, seed: 720 }));
        ctx.save(); ctx.globalAlpha = damp * 0.85; ctx.drawImage(sp, k.x - 30, k.y - 30, sp.width / S(), sp.height / S()); ctx.restore(); }
      const cl = cached('sun', 'cloud', 260, 140, c => inkLayer(c, cc => { const q = rng(721); cc.beginPath(); for (let i = 0; i < 8; i++) blob(cc, 130 + (q() - 0.5) * 140, 70 + (q() - 0.5) * 50, 40 + q() * 30, 26 + q() * 18); cc.fill(); }, '#6E6A70', { density: 0.9, soft: 8, mottle: 0.3, misreg: 0, seed: 722 }));
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.14; ctx.drawImage(cl, ((t * 7) % (W + 520)) - 360, H * 0.4, 360, 194); ctx.restore();
      ctx.save(); ctx.strokeStyle = 'rgba(255,250,235,0.18)'; ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) { const y = H * (0.135 + i * 0.022), ph = t * 1.6 + i * 1.3; ctx.beginPath(); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.06 + ph) * 1.2); ctx.stroke(); }
      ctx.restore();
    },
  };

  // ======================= CARVE: Salim-chacha's bench =======================
  function carveLayout(W, H) { const g = Math.round(Math.min(W * 0.7, H * 0.4)); return { grid: { x: Math.round((W - g) / 2), y: Math.round(H * 0.29), w: g, h: g } }; }
  function chisel(c, x, y, len, wd, a, seed) { // tool lying on the bench, tip at (x,y)
    inkLayer(c, k => at(k, x, y, 1, a, m => { m.beginPath(); m.moveTo(0, -wd / 2); m.lineTo(len * 0.38, -1.6); m.lineTo(len * 0.38, 1.6); m.lineTo(0, wd / 2); m.closePath(); m.fill(); }), '#8E8C86', { mottle: 0.25, seed, box: [x - len, y - len, len * 2, len * 2] });
    inkLayer(c, k => at(k, x, y, 1, a, m => { m.fillRect(len * 0.38, -2.4, len * 0.05, 4.8); }), '#C9973F', { mottle: 0.2, seed: seed + 1, box: [x - len, y - len, len * 2, len * 2] });
    inkLayer(c, k => at(k, x, y, 1, a, m => { m.beginPath(); Art.rrect(m, len * 0.43, -3.4, len * 0.57, 6.8, 3.2); m.fill(); }), mix(C.sheesham, '#3A2012', (seed % 3) * 0.2), { mottle: 0.3, seed: seed + 2, box: [x - len, y - len, len * 2, len * 2] });
    inkLayer(c, k => at(k, x, y, 1, a, m => { m.fillRect(1, -wd / 2 + 0.6, len * 0.36, 0.9); }), '#E2E0D8', { mottle: 0.3, density: 0.8, misreg: 0, seed: seed + 3, box: [x - len, y - len, len * 2, len * 2] });
  }
  function carveDraw(c, W, H) {
    const g = carveLayout(W, H).grid, ph = H * 0.125;
    for (let y = -ph * 0.3, i = 0; y < H; y += ph, i++) plank(c, 0, y, W, ph - 1.5, ['#7C5536', '#6F4A2E', '#835B3A'][i % 3], 730 + i, { light: true });
    const q = rng(740);
    // the tool roll: canvas with stitched pockets and a row of chisels, widest to finest
    const ty = H * 0.035, th = H * 0.15;
    Art.clothFill(c, k => Art.rrect(k, W * 0.05, ty, W * 0.9, th, 4), '#A39070', 741, { weave: 1.2 });
    inkLayer(c, k => { k.lineWidth = 1; k.setLineDash([3, 3]); k.beginPath(); for (let i = 1; i < 9; i++) { k.moveTo(W * (0.05 + i * 0.1), ty + th * 0.45); k.lineTo(W * (0.05 + i * 0.1), ty + th - 3); } k.moveTo(W * 0.05, ty + th * 0.45); k.lineTo(W * 0.95, ty + th * 0.45); k.stroke(); k.setLineDash([]); }, '#6A5A40', { mottle: 0.3, density: 0.8, misreg: 0, seed: 742 });
    for (let i = 0; i < 9; i++) chisel(c, W * (0.1 + i * 0.1), ty + th * 0.92, th * 1.05, 9 - i * 0.85, -Math.PI / 2 + (q() - 0.5) * 0.06, 750 + i * 5);
    inkLayer(c, k => k.fillRect(W * 0.05, ty + th * 0.62, W * 0.9, th * 0.38), '#9A8664', { density: 0.92, mottle: 0.35, seed: 799 });
    // shavings and dust round the work
    inkLayer(c, k => { k.lineWidth = 1.4; k.beginPath(); for (let i = 0; i < 46; i++) { const x = g.x - 30 + q() * (g.w + 60), y = g.y + g.h * 0.9 + q() * H * 0.2, r = 2 + q() * 4, a = q() * 6; k.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); k.arc(x, y, r, a, a + 3.6); } k.stroke(); }, C.sawdust, { mottle: 0.3, density: 0.8, seed: 800 });
    inkLayer(c, k => { k.beginPath(); for (let i = 0; i < 160; i++) blob(k, g.x - 40 + q() * (g.w + 80), g.y - 20 + q() * (g.h + H * 0.25), 0.6 + q() * 1.4, 0.5 + q()); k.fill(); }, '#D9B98A', { density: 0.7, mottle: 0.3, misreg: 0, seed: 801 });
    // the blank sheesham block: planed top face (the engine's grid sits on it), sawn front, soft shadow
    const fh = g.w * 0.13;
    dropShadow(c, k => Art.rrect(k, g.x, g.y, g.w, g.h + fh, 4), 14, 6, 10, 0.55);
    c.save(); c.beginPath(); Art.rrect(c, g.x, g.y + g.h - 6, g.w, fh + 6, 4); c.clip(); Art.woodGrain(c, g.x, g.y + g.h - 6, g.w, fh + 6, 802, '#5A3420');
    const fg = c.createLinearGradient(0, g.y + g.h, 0, g.y + g.h + fh); fg.addColorStop(0, 'rgba(0,0,0,0.1)'); fg.addColorStop(1, 'rgba(0,0,0,0.4)'); c.fillStyle = fg; c.fillRect(g.x, g.y + g.h, g.w, fh); c.restore();
    c.save(); c.beginPath(); Art.rrect(c, g.x, g.y, g.w, g.h, 3); c.clip(); Art.woodGrain(c, g.x, g.y, g.w, g.h, 803, '#B4835A');
    Art.patternFill(c, Art.tiles.cloud(), 804, 0.12, 'source-over', 1.4);
    const sh = c.createLinearGradient(g.x, g.y, g.x + g.w, g.y + g.h); sh.addColorStop(0, 'rgba(255,232,190,0.22)'); sh.addColorStop(0.6, 'rgba(255,232,190,0)'); sh.addColorStop(1, 'rgba(40,20,8,0.12)'); c.fillStyle = sh; c.fillRect(g.x, g.y, g.w, g.h);
    c.strokeStyle = 'rgba(255,236,200,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(g.x, g.y + 1); c.lineTo(g.x + g.w, g.y + 1); c.stroke(); c.restore();
    // a hammer, a steel rule and a pencil by the block; finished blocks and the oil pot further off
    const by = g.y + g.h + fh + H * 0.04;
    inkLayer(c, k => at(k, W * 0.2, by + H * 0.08, 1, -0.5, m => { m.beginPath(); Art.rrect(m, -4, -3, W * 0.3, 6, 3); m.fill(); }), '#8A5A34', { mottle: 0.35, seed: 805 });
    inkLayer(c, k => at(k, W * 0.2, by + H * 0.08, 1, -0.5, m => { m.beginPath(); Art.rrect(m, -9, -11, 13, 22, 2); m.fill(); }), '#4A4844', { mottle: 0.3, seed: 806 });
    inkLayer(c, k => at(k, g.x - W * 0.04, g.y + g.h * 0.1, 1, Math.PI / 2 - 0.04, m => { m.fillRect(0, -4, g.h * 0.9, 8); }), '#A8A8A2', { mottle: 0.25, seed: 807 });
    inkLayer(c, k => at(k, g.x - W * 0.04, g.y + g.h * 0.1, 1, Math.PI / 2 - 0.04, m => { m.beginPath(); for (let i = 0; i < g.h * 0.9; i += 5) m.rect(i, -4, 0.8, i % 25 ? 2.5 : 4.5); m.fill(); }), '#3A3A36', { mottle: 0.2, density: 0.8, misreg: 0, seed: 808 });
    inkLayer(c, k => at(k, g.x + g.w + W * 0.05, g.y + g.h * 0.25, 1, 1.75, m => { m.fillRect(0, -2.2, g.h * 0.45, 4.4); }), '#C98B3E', { mottle: 0.3, seed: 809 });
    Sc.blockFace(c, 'gainda', 'rekh', W * 0.66, by + H * 0.1, Math.min(W * 0.2, H * 0.11), 0.08, { seed: 1 });
    Sc.blockFace(c, 'bel', 'solid', W * 0.86, by + H * 0.06, Math.min(W * 0.17, H * 0.09), -0.12, { seed: 2 });
    const px = W * 0.86, py = by + H * 0.19, pr = W * 0.06;
    dropShadow(c, k => k.arc(px, py, pr, 0, TAU), 6, 3, 4, 0.45);
    inkLayer(c, k => { k.beginPath(); k.arc(px, py, pr, 0, TAU); k.fill(); }, '#9E5638', { mottle: 0.35, seed: 810 });
    inkLayer(c, k => { k.beginPath(); k.arc(px, py, pr * 0.66, 0, TAU); k.fill(); }, '#5E3A12', { mottle: 0.3, seed: 811 });
    inkLayer(c, k => { k.lineWidth = 1.6; k.beginPath(); k.arc(px - pr * 0.2, py - pr * 0.25, pr * 0.3, 3.4, 5.2); k.stroke(); }, '#E8C47A', { mottle: 0.3, density: 0.7, seed: 812 });
    c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.3; c.drawImage(glow('#FFD8A0'), -W * 0.5, -H * 0.25, W * 1.5, H * 0.9); c.restore();
    vignette(c, W, H, 0.38, 0.42);
  }
  /** Salim-chacha's hand pushing a chisel, sprite: tip at (6,35), tool and forearm along +x. */
  const handSpr = () => cached('carve', 'hand', 230, 70, c => {
    inkLayer(c, k => { k.beginPath(); k.moveTo(6, 33); k.lineTo(52, 31.5); k.lineTo(52, 38.5); k.lineTo(6, 37); k.closePath(); k.fill(); }, '#8E8C86', { mottle: 0.2, seed: 820 });
    inkLayer(c, k => k.fillRect(8, 33.4, 42, 1.1), '#E6E4DC', { mottle: 0.2, misreg: 0, seed: 821 });
    inkLayer(c, k => { k.beginPath(); Art.rrect(k, 54, 29, 70, 12, 5); k.fill(); }, C.sheesham, { mottle: 0.3, seed: 822 });
    inkLayer(c, k => { k.beginPath(); k.moveTo(150, 22); k.lineTo(228, 18); k.lineTo(228, 56); k.lineTo(150, 50); k.closePath(); k.fill(); }, '#EEE8DC', { mottle: 0.25, seed: 823 });
    inkLayer(c, k => { k.beginPath(); k.moveTo(152, 24); k.bezierCurveTo(130, 22, 100, 20, 84, 22); k.bezierCurveTo(62, 18, 46, 24, 46, 35); k.bezierCurveTo(46, 46, 62, 52, 84, 48); k.bezierCurveTo(100, 50, 130, 50, 152, 49); k.closePath(); k.fill(); }, '#9A5E3C', { mottle: 0.3, seed: 824 });
    inkLayer(c, k => { k.lineWidth = 0.9; k.beginPath(); for (const x of [56, 63, 70, 77]) { k.moveTo(x, 24); k.quadraticCurveTo(x - 2, 35, x + 1, 46); } k.moveTo(84, 22); k.quadraticCurveTo(92, 33, 86, 48); k.stroke(); }, '#5E3420', { mottle: 0.2, density: 0.8, misreg: 0, seed: 825 });
    inkLayer(c, k => { k.lineWidth = 1.2; k.beginPath(); k.moveTo(150, 22); k.lineTo(150, 50); k.moveTo(160, 21.5); k.lineTo(160, 52); k.stroke(); }, '#C9C0AE', { mottle: 0.2, misreg: 0, seed: 826 });
  });
  const chipSpr = i => cached('carve', 'chip' + i, 14, 14, c => inkLayer(c, k => { k.beginPath(); if (i % 2) { k.lineWidth = 2; k.arc(7, 7, 3.6, 0.3, 4); k.stroke(); } else { k.moveTo(2, 9); k.lineTo(11, 4); k.lineTo(9, 11); k.closePath(); k.fill(); } }, i < 2 ? '#D8AC7C' : '#B88456', { mottle: 0.2, misreg: 0, seed: 830 + i }));
  const carve = {
    layout: (W, H) => ({ grid: { ...carveLayout(W, H).grid } }),
    back(ctx, W, H) { blit(ctx, cached('carve', 'plate' + sizeKey(W, H), W, H, c => carveDraw(c, W, H))); },
    front(ctx, W, H, t = 0, s = {}) {
      const p = clamp(s.carving ?? 0), phase = s.phase || 'carving'; if (p <= 0 || phase === 'draw') return; // chips stay once 'done'; the hand only while 'carving'
      const g = carveLayout(W, H).grid, cell = g.w / 9, tip = u => { const f = clamp(u) * 80.999, i = f | 0, row = (i / 9) | 0, col = row % 2 ? 8 - (i % 9) : i % 9; return [g.x + (col + 0.5) * cell, g.y + (row + 0.5) * cell]; };
      const N = 70;
      for (let i = 0; i < N; i++) { const pi = (i + 0.5) / N * 0.96; if (p < pi) break;
        const [sx, sy] = tip(pi), age = (p - pi) * 3, a = clamp(age / 0.4), ang = hash(i, 1) * TAU, d = cell * (0.4 + hash(i, 2) * 1.8), e = 1 - (1 - a) * (1 - a);
        const x = sx + Math.cos(ang) * d * e, y = sy + Math.sin(ang) * d * e - Math.sin(a * Math.PI) * cell * 0.5, k = 0.6 + hash(i, 3) * 0.6 + Math.sin(a * Math.PI) * 0.4;
        ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#2A1408'; ctx.beginPath(); ctx.ellipse(sx + Math.cos(ang) * d * e + 2, sy + Math.sin(ang) * d * e + 2, 2.4 * k, 1.6 * k, 0, 0, TAU); ctx.fill(); ctx.restore();
        sprite(ctx, chipSpr(i % 4), x, y, hash(i, 4) * TAU + a * 4, k); }
      const vis = phase === 'carving' ? clamp(p / 0.04) * clamp((1 - p) / 0.05) : 0; if (vis <= 0) return;
      const ph = (t * 3.1) % 1, push = ph < 0.18 ? ph / 0.18 : 1 - (ph - 0.18) / 0.82, [x, y] = tip(p), a = 0.85, sc = (W * 0.62) / 230;
      const dx = -Math.cos(a) * push * 4, dy = -Math.sin(a) * push * 4, spr = handSpr();
      ctx.save(); ctx.globalAlpha = vis * 0.3; ctx.globalCompositeOperation = 'multiply'; ctx.translate(x + dx + 8, y + dy + 12); ctx.rotate(a); ctx.scale(sc, sc); ctx.drawImage(spr, -6, -35, 230, 70); ctx.restore();
      ctx.save(); ctx.globalAlpha = vis; ctx.translate(x + dx, y + dy); ctx.rotate(a); ctx.scale(sc, sc); ctx.drawImage(spr, -6, -35, 230, 70); ctx.restore();
    },
  };

  // ======================= WEDDING: the jajam under the lights =======================
  const tids = new WeakMap(); let tidN = 0;
  const tid = cv => { if (!cv) return 0; let i = tids.get(cv); if (!i) tids.set(cv, i = ++tidN); return i; };
  const plain = kind => { const h = kind === 'odhni' ? 128 : 171; return cached('wedding', 'plain' + kind, 256, h, c => Art.clothWeave(c, 256, h, { odhni: '#B4402E', jajam: C.cream, safa: C.begar }[kind], 900 + kind.length * 7)); };
  const pp = Art._pp || {}, tail = c => { c.moveTo(-28, 40); c.bezierCurveTo(-38, 50, -42, 64, -40, 80); c.lineTo(-33, 78); c.bezierCurveTo(-34, 64, -31, 52, -24, 44); c.closePath(); };
  const wedY = H => ({ wall: H * 0.17, floor: H * 0.54, far: H * 0.6 });
  function strands(W, H) { const out = [];
    [[-0.05, 0.045, 1.05, 0.1, 0.05], [-0.05, 0.125, 1.05, 0.075, 0.055], [0.02, 0.168, 0.98, 0.168, 0.03]].forEach(([a, ya, b, yb, sag], si) => {
      const n = Math.round((b - a) * W / 14); for (let i = 0; i <= n; i++) { const u = i / n; out.push([W * (a + (b - a) * u), H * (ya + (yb - ya) * u + sag * 4 * u * (1 - u)), si]); } });
    return out; }
  /** A seated guest: half-length portrait over crossed legs; a safa canvas, if given, is printed onto the turban. */
  function seated(who, h, flip, safaTex, lap, seed) {
    const k = h / 120, w = Math.ceil(134 * k), hh = Math.ceil(138 * k);
    return cached('wedding', `g${who}${Math.round(h)}${flip ? 'f' : ''}${seed}_${tid(safaTex)}`, w, hh, c => {
      c.translate(w / 2, 0); if (flip) c.scale(-1, 1);
      inkLayer(c, cc => { cc.save(); cc.scale(k, k); cc.beginPath(); cc.moveTo(-58, 129); cc.bezierCurveTo(-62, 117, -48, 110, -36, 113); cc.bezierCurveTo(-20, 117, 8, 117, 24, 111); cc.bezierCurveTo(42, 105, 66, 112, 62, 126); cc.bezierCurveTo(58, 135, -52, 137, -58, 129); cc.restore(); cc.fill(); }, mix(lap, C.syahi, 0.1), { mottle: 0.45, seed: seed + 3 });
      Art.portrait(c, who, 0, 0, h, { seed });
      if (!safaTex || !pp.safa) return;
      c.save(); c.scale(k, k); c.beginPath(); pp.safa(c); tail(c); c.restore(); c.save(); c.clip();
      const sw = safaTex.width, sh = safaTex.height; c.drawImage(safaTex, sw * 0.2, sh * 0.1, sw * 0.6, sh * 0.8, -44 * k, 0, 70 * k, 84 * k);
      c.scale(k, k); c.globalAlpha = 0.45; c.strokeStyle = '#2A140C'; c.lineWidth = 1.4; c.beginPath();
      for (const [y0, y1] of [[29, 38], [21, 29], [13, 20], [6, 12]]) { c.moveTo(22, y0); c.bezierCurveTo(10, y0 - 4, -12, y1 - 6, -34, y1 + 4); } c.stroke();
      c.globalAlpha = 1; c.globalCompositeOperation = 'multiply'; const g = c.createLinearGradient(-34, 0, 22, 0); g.addColorStop(0, 'rgba(90,50,40,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(120,70,50,0.35)'); c.fillStyle = g; c.fillRect(-45, 0, 70, 84); c.restore();
    });
  }
  const GUESTS = [ // [who, x, row (0 back, 1 front, 2 children), flip, lap colour, wears the safa]
    ['guest2', 0.08, 0, false, '#C9B48A', 1], ['guestW', 0.3, 0, false, C.begar, 0], ['guest', 0.71, 0, true, '#EDE4D3', 1], ['guest', 0.93, 0, true, '#EDE4D3', 1],
    ['sunita', 0.1, 1, false, C.begar2, 0], ['dadosa', 0.28, 1, false, C.cream, 1], ['salim', 0.73, 1, true, '#F4EFE4', 0], ['guest2', 0.92, 1, true, '#C9B48A', 1],
    ['bablu', 0.2, 2, false, '#86A06A', 0], ['tinku', 0.81, 2, true, C.green, 0]];
  function weddingDraw(c, W, H, T) {
    const Y = wedY(H), q = rng(910), lt = strands(W, H);
    Art.gradFill(c, 0, 0, W, Y.wall + 12, [[0, '#0C1124'], [0.7, '#182041'], [1, '#26294A']], { seed: 911, cloud: 0.35, cloudCol: '#20284A' });
    inkLayer(c, k => { k.beginPath(); for (let i = 0; i < 40; i++) blob(k, q() * W, q() * Y.wall * 0.9, 0.5 + q() * 0.7, 0.5 + q() * 0.7); k.fill(); }, C.cream, { density: 0.6, mottle: 0.2, misreg: 0, seed: 912, box: [0, 0, W, Y.wall] });
    // the house wall, warm in the light, its parapet, the open door glowing behind where Kesar stands
    inkLayer(c, k => { k.fillRect(0, Y.wall, W, Y.floor - Y.wall + 2); at(k, -6, Y.wall - 8, 16, 0, m => motifs.kanguraBand(m, 'solid', W / 16 + 1)); }, '#B48A5E', { mottle: 0.2, soft: 0, seed: 913 });
    Art.stains(c, 0, Y.floor - H * 0.12, W, H * 0.12, C.indigoD, 914, { band: 0.3, density: 0.25, washes: 5, drips: 6, dots: 20, size: 16 });
    const dx = W * 0.35, dw = W * 0.3, dt = H * 0.285, arch = (k, g) => { k.moveTo(dx - g, Y.floor); k.lineTo(dx - g, dt + dw * 0.3); k.bezierCurveTo(dx - g, dt - g, dx + dw * 0.3, dt - dw * 0.1 - g, dx + dw / 2, dt - dw * 0.2 - g); k.bezierCurveTo(dx + dw * 0.7, dt - dw * 0.1 - g, dx + dw + g, dt - g, dx + dw + g, dt + dw * 0.3); k.lineTo(dx + dw + g, Y.floor); k.closePath(); };
    inkLayer(c, k => { k.beginPath(); arch(k, 6); k.fill(); }, C.begar, { mottle: 0.45, seed: 915 });
    inkLayer(c, k => { k.beginPath(); arch(k, 0); k.fill(); }, '#E3AE62', { mottle: 0.3, seed: 916 });
    inkLayer(c, k => { k.beginPath(); arch(k, 0); k.save(); k.clip(); k.fillRect(dx, Y.floor - H * 0.09, dw, H * 0.09); k.restore(); }, '#B07A3E', { density: 0.6, mottle: 0.5, soft: 3, seed: 917 });
    const tr = dt - dw * 0.02;
    inkLayer(c, k => { k.beginPath(); for (let i = 0; i <= 9; i++) { const x = dx + 2 + i * (dw - 4) / 9, y = tr + Math.sin(i / 9 * Math.PI) * 3; Art.leafPath(k, x, y, Math.PI / 2 + (i % 2 ? 0.15 : -0.15), 15, 3.6, 0.1, false); } k.fill(); }, C.green, { mottle: 0.35, seed: 918 });
    // marigold festoons on the parapet, strands hanging at each join
    const bead = (k, x, y, r) => { k.moveTo(x + r, y); k.arc(x, y, r, 0, TAU); };
    for (const [col, sd, odd] of [[C.marigold, 919, 0], ['#D9B24C', 920, 1]]) inkLayer(c, k => { k.beginPath(); let n = 0;
      for (let s = 0; s < 4; s++) { const x0 = W * s / 4, x1 = W * (s + 1) / 4; for (let x = x0; x < x1; x += 5, n++) if (n % 2 === odd) { const u = (x - x0) / (x1 - x0); bead(k, x, Y.wall + 4 + Math.sin(u * Math.PI) * H * 0.028, 2.9); } }
      for (let s = 0; s <= 4; s++) for (let y = Y.wall + 6; y < Y.wall + H * 0.13; y += 5, n++) if (n % 2 === odd) bead(k, W * s / 4 + (s === 0 ? 4 : s === 4 ? -4 : 0), y, 2.7);
      k.fill(); }, col, { mottle: 0.35, seed: sd });
    inkLayer(c, k => k.fillRect(0, Y.floor, W, Y.far - Y.floor + 4), '#5A4030', { mottle: 0.4, soft: 0, seed: 921 });
    // the string lights: thin wires and dim bulbs (they glow live)
    inkLayer(c, k => { k.lineWidth = 0.8; k.beginPath(); let last = -1; for (const [x, y, si] of lt) { if (si !== last) { k.moveTo(x, y); last = si; } else k.lineTo(x, y); } k.stroke(); }, '#141016', { mottle: 0.1, misreg: 0, seed: 922 });
    inkLayer(c, k => { k.beginPath(); for (const [x, y] of lt) blob(k, x, y + 2, 1.8, 2.2); k.fill(); }, '#F2D58E', { mottle: 0.1, misreg: 0, seed: 923 });
    // the jajam on the ground, in perspective, and the guests seated along its far edge
    persp(c, T.jajam, [Y.far, W * 0.08, W * 0.92, H * 1.0, -W * 0.22, W * 1.22]);
    c.save(); c.globalCompositeOperation = 'multiply'; const jg = c.createLinearGradient(0, Y.far, 0, H); jg.addColorStop(0, 'rgba(120,80,60,0.6)'); jg.addColorStop(0.35, 'rgba(210,170,130,0.35)'); jg.addColorStop(1, 'rgba(140,100,80,0.45)'); c.fillStyle = jg; c.fillRect(0, Y.far, W, H - Y.far); c.restore();
    const hF = H * 0.15;
    for (const [who, fx, row, flip, lap, sf] of GUESTS) { const h = hF * [0.8, 1, 0.82][row], y = Y.far + H * [-0.045, -0.005, 0.045][row] - h * 1.1, spr = seated(who, h, flip, sf ? T.safa : null, lap, 940 + ((fx * 100) | 0));
      c.drawImage(spr, W * fx - spr.width / S() / 2, y, spr.width / S(), spr.height / S()); }
    for (const [x, y] of [[W * 0.13, H * 0.9], [W * 0.87, H * 0.92]]) lamp(c, x, y, 7, 950);
    c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.3; c.drawImage(glow('#F0A050'), dx - dw * 0.6, dt - H * 0.05, dw * 2.2, H * 0.4); c.drawImage(glow('#E8A060'), -W * 0.2, -H * 0.05, W * 1.4, H * 0.3); c.restore();
    vignette(c, W, H, 0.42, 0.45);
  }
  let KC = null;
  /** Kesar, standing, turning slowly in the odhni. turn 0..1 (one full turn), fl 0..1 how far the cloth swings out. */
  function kesar(ctx, cx, foot, hK, turn, fl, tex) {
    const s = S(), wpx = Math.ceil(hK * 0.84 * s), hpx = Math.ceil(hK * 1.02 * s), u = hK / 100;
    if (!KC || KC.width !== wpx || KC.height !== hpx) KC = Art.makeCanvas(wpx, hpx);
    const c = KC.getContext('2d'), ang = TAU * turn, cs = Math.cos(ang), dir = Math.sin(ang) >= 0 ? 1 : -1, wf = 0.4 + 0.6 * Math.abs(cs), front = cs >= 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, wpx, hpx);
    c.setTransform(s * u * wf, 0, 0, s * u, wpx / 2, s * u);
    const F = (col, fn) => { c.fillStyle = col; c.beginPath(); fn(); c.fill(); }, fR = fl * (1 + 0.6 * dir), fL = fl * (1 - 0.6 * dir), hR = 30 + 8 * fR, hL = 30 + 8 * fL;
    const hem = () => { for (let i = 0; i <= 16; i++) { const v = i / 16, x = hR - (hR + hL) * v; c.lineTo(x, 97 + 1.3 * Math.sin(v * 14 + ang * 2) - 2 * fl * Math.sin(v * Math.PI)); } };
    F('#A3352A', () => { c.moveTo(-10, 44); c.lineTo(10, 44); c.bezierCurveTo(16, 62, hR - 6, 80, hR, 96); hem(); c.bezierCurveTo(-hL + 6, 80, -16, 62, -10, 44); });
    c.save(); c.clip(); c.fillStyle = '#C9973F'; c.fillRect(-45, 91.5, 90, 3); c.fillRect(-45, 88, 90, 0.8); c.strokeStyle = 'rgba(60,10,8,0.35)'; c.lineWidth = 0.8; c.beginPath(); for (let i = -4; i <= 4; i++) { c.moveTo(i * 2.2, 45); c.lineTo(i * (i < 0 ? hL : hR) / 4.4, 98); } c.stroke(); c.restore();
    if (front) {
      F('#D6892C', () => { c.moveTo(-11.5, 23); c.lineTo(11.5, 23); c.lineTo(10, 46); c.lineTo(-10, 46); c.closePath(); });
      F(C.skinK, () => { c.rect(-3.2, 16, 6.4, 9); c.moveTo(6.2, 13); c.ellipse(0, 13, 6.2, 7.6, 0, 0, TAU); c.moveTo(0.6, 51.5); c.ellipse(-2.2, 51.5, 2.8, 2, 0.3, 0, TAU); c.moveTo(5, 51.8); c.ellipse(2.2, 51.8, 2.8, 2, -0.3, 0, TAU); });
      c.fillStyle = 'rgba(122,48,24,0.7)'; c.beginPath(); for (const [x, y] of [[-3, 51.2], [-1.6, 52.4], [1.6, 51.4], [3, 52.5]]) { c.moveTo(x + 0.35, y); c.arc(x, y, 0.35, 0, TAU); } c.fill();
      c.save(); c.beginPath(); c.ellipse(0, 13, 6.2, 7.6, 0, 0, TAU); c.clip(); c.fillStyle = 'rgba(46,20,12,0.42)'; c.fillRect(-7, 4, 14, 8.2); c.restore();
      c.strokeStyle = 'rgba(40,20,16,0.8)'; c.lineWidth = 0.55; c.beginPath(); c.moveTo(-3.8, 11.4); c.quadraticCurveTo(-2.4, 12.3, -1, 11.4); c.moveTo(1, 11.4); c.quadraticCurveTo(2.4, 12.3, 3.8, 11.4); c.stroke();
      F('#7A2A22', () => c.ellipse(0, 17.4, 1.5, 0.75, 0, 0, TAU));
      c.strokeStyle = '#D8B45A'; c.lineWidth = 0.4; c.beginPath(); c.arc(1.9, 15.6, 1.05, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 24, 5.4, 0.15, Math.PI - 0.15); c.stroke();
      F('#D8B45A', () => { c.arc(0, 8.4, 1, 0, TAU); for (let i = -2; i <= 2; i++) { c.moveTo(i * 2 + 0.7, 29 - Math.abs(i) * 0.6); c.arc(i * 2, 29 - Math.abs(i) * 0.6, 0.7, 0, TAU); } });
    }
    Art.patternFill(c, Art.tiles.mottle(), 991, 0.3, 'destination-out'); Art.patternFill(c, Art.tiles.grain(), 992, 0.12, 'source-atop');
    c.setTransform(s * u * wf, 0, 0, s * u, wpx / 2, s * u);
    const eR = [24 + 7 * fR, 84 - 5 * fR], eL = [-(24 + 7 * fL), 84 - 5 * fL];
    c.beginPath(); c.moveTo(0, 1.4); c.bezierCurveTo(7.4, 1.2, 11, 6, 11.6, 14); c.bezierCurveTo(12, 19, 16, 21, 18.5, 24); c.bezierCurveTo(21, 40, 22, 60, eR[0], eR[1]);
    if (front) { c.lineTo(eR[0] - 9, eR[1] + 2); c.bezierCurveTo(12, 66, 9.5, 50, 7, 40); c.lineTo(5.6, 28); c.bezierCurveTo(7.4, 19, 6.8, 11, 3.6, 8.6); c.quadraticCurveTo(0, 7.4, -3.6, 8.6); c.bezierCurveTo(-6.8, 11, -7.4, 19, -5.6, 28); c.lineTo(-7, 40); c.bezierCurveTo(-9.5, 50, -12, 66, eL[0] + 9, eL[1] + 2); }
    else for (let i = 0; i <= 12; i++) { const v = i / 12; c.lineTo(eR[0] + (eL[0] - eR[0]) * v, eR[1] + (eL[1] - eR[1]) * v + 2.5 * Math.sin(v * Math.PI) + Math.sin(v * 11 + ang) * 0.8); }
    c.lineTo(eL[0], eL[1]); c.bezierCurveTo(-22, 60, -21, 40, -18.5, 24); c.bezierCurveTo(-16, 21, -12, 19, -11.6, 14); c.bezierCurveTo(-11, 6, -7.4, 1.2, 0, 1.4); c.closePath();
    c.save(); c.clip(); c.rotate(Math.PI / 2); const th = 34 + 6 * fl; c.drawImage(tex, -1, -th, 92, th * 2); c.restore();
    c.save(); c.clip(); c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(70,40,30,0.5)';
    for (const x of front ? [-15, -9, 9, 15] : [-14, -5, 5, 14]) { c.beginPath(); c.moveTo(x * 0.6, 16); c.quadraticCurveTo(x * 1.2, 50, x * 1.45 + (x > 0 ? fR : fL) * 6 * Math.sign(x), 86); c.lineTo(x * 1.45 + 2.2, 86); c.quadraticCurveTo(x * 1.2 + 1.5, 50, x * 0.6 + 1, 16); c.fill(); }
    c.restore(); c.strokeStyle = 'rgba(40,16,10,0.55)'; c.lineWidth = 0.7; c.stroke();
    const kw = wpx / s, kh = hpx / s, top = foot - 99 * u;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(70,40,30,0.4)'; ctx.beginPath(); ctx.ellipse(cx, foot, (hR + hL) * 0.55 * u * wf, 3.5 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.drawImage(KC, cx - kw / 2, top, kw, kh);
  }
  /** The wedding night. o.odhni / o.jajam / o.safa: canvases of the player's own cloths (or null); o.spin: seconds × 0.6.
   *  Kesar turns once every ~6.7 s (spin / 4 turns; she turns for 60% of each cycle, then stands still, facing us). */
  function wedding(ctx, W, H, t = 0, o = {}) {
    const T = { odhni: o.odhni || plain('odhni'), jajam: o.jajam || plain('jajam'), safa: o.safa || plain('safa') }, Y = wedY(H);
    blit(ctx, cached('wedding', `plate${sizeKey(W, H)}_${tid(o.jajam)}_${tid(o.safa)}`, W, H, c => weddingDraw(c, W, H, T)));
    const lt = strands(W, H), gl = glow('#FFD890'); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lt.length; i++) { const [x, y] = lt[i]; ctx.globalAlpha = 0.3 + 0.08 * Math.sin(t * 1.7 + i * 1.3); ctx.drawImage(gl, x - 9, y - 7, 18, 18); }
    ctx.restore();
    const sp = Math.max(0, +o.spin || 0), cyc = (sp / 4) % 1, tp = Math.min(1, cyc / 0.6), turn = tp * tp * (3 - 2 * tp);
    kesar(ctx, W * 0.5, Y.far + H * 0.19, H * 0.37, turn, cyc < 0.6 ? Math.sin(Math.PI * tp) : 0, T.odhni);
    for (const [x, y, i] of [[W * 0.13, H * 0.9 - 4, 0], [W * 0.87, H * 0.92 - 4, 1]]) diyaFlame(ctx, x, y, 13, t, i);
    ctx.save(); ctx.fillStyle = C.marigold;
    for (let i = 0; i < 7; i++) { const p = (t * 0.03 + hash(i, 2)) % 1, x = W * (0.08 + 0.84 * hash(i, 1)) + Math.sin(t * 0.9 + i * 2) * 10, y = Y.wall + p * (H - Y.wall);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85; ctx.beginPath(); ctx.ellipse(x, y, 2.6, 1.3, t * 1.4 + i, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  Sc.wedding = wedding;

  Sc.sun = sun; Sc.carve = carve;
  Sc._s = { persp, flatCloth, dots, grid, diyaFlame, lamp, flameSpr };
  /** Build cached plates ahead of time. Names: any scene with back(), 'courtyard' (morning), 'courtyard:evening',
   *  'courtyard:night', 'wedding'. */
  Sc.prewarm = (names, W, H) => {
    const c = Art.makeCanvas(1, 1).getContext('2d');
    for (const n of names) { const [nm, tm] = String(n).split(/[:\-]/), s = Sc[nm]; if (!s) continue;
      if (nm === 'courtyard') s(c, W, H, 0, { time: tm || 'morning' }); else if (nm === 'wedding') s(c, W, H, 0, {});
      else if (s.back) { s.back(c, W, H, 0, {}); if (s.front) s.front(c, W, H, 0, {}); } }
  };
})(typeof self !== 'undefined' ? self : this);
