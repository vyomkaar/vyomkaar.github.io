/* CHHAAP · scenes-process.js — the process scenes (bhatti, indigo vat, washing) for window.ChhaapScenes.
 * Load after scenes.js. Each scene = { layout(W,H), back(ctx,W,H,t,s), front(ctx,W,H,t,s) }: the engine
 * draws the cloth between back() and front(). front() repaints everything below the liquid line from the
 * cached back layer (minus the liquid, which it lays on semi-opaque), so the dipped part of the cloth
 * is hidden or seen through the bath. Static art is cached; only fire, bubbles, steam, ripples and water
 * are drawn live. Never uses ctx.filter. */
(function (root) {
  'use strict';
  const Art = root.ChhaapArt, Sc = root.ChhaapScenes;
  const { C, TAU, rng, rgba, clamp, inkLayer, at, motifs } = Art;
  const { cached, blit, sizeKey, blob, vignette, rr, plank, dropShadow, neem, sprite, S } = Sc._h;
  const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

  /** Cached copy of `back` below line y0, with the ellipse (cx,cy,rx,ry) cut out: front() repaints it. */
  function lowerLayer(group, key, back, W, H, y0, E) {
    return cached(group, 'lower' + key, W, H - y0, c => {
      c.translate(0, -y0); c.beginPath(); c.rect(0, y0, W, H - y0); c.ellipse(E.cx, E.cy, E.rx, E.ry, 0, 0, TAU); c.clip('evenodd'); blit(c, back);
    });
  }
  /** The semi-opaque bath over the dipped cloth: lower half of the liquid ellipse, mottled, with a sheen. */
  function bathLayer(group, key, W, y0, E, col, alpha, sheen, seed) {
    return cached(group, 'bath' + key, W, E.ry + 2, c => {
      c.translate(0, -y0); c.beginPath(); c.ellipse(E.cx, E.cy, E.rx, E.ry, 0, 0, Math.PI); c.closePath(); c.clip();
      c.globalAlpha = alpha; c.fillStyle = col; c.fillRect(0, y0, W, E.ry + 2); c.globalAlpha = 1;
      Art.patternFill(c, Art.tiles.cloud(), seed, 0.25, 'source-over', 1.4);
      inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 6; i++) blob(cc, E.cx + (hash(i, seed) - 0.5) * E.rx * 1.5, E.cy + E.ry * (0.18 + 0.12 * i), E.rx * (0.2 + 0.25 * hash(i, 2)), 1.4, 0); cc.fill(); }, sheen, { density: 0.3, mottle: 0.5, soft: 0.8, misreg: 0, seed: seed + 1 });
    });
  }
  /** Bubbles that rise, swell and pop on an elliptical surface (half: 'back' | 'front'). */
  function bubbles(ctx, E, t, n, half, rim, hi) {
    for (let i = 0; i < n; i++) {
      const per = 0.7 + hash(i, 1) * 0.9, ph = t / per + hash(i, 2), cyc = Math.floor(ph), p = ph - cyc;
      const a = hash(i, cyc + 3) * TAU, d = Math.sqrt(hash(i, cyc + 5)) * 0.9, x = E.cx + Math.cos(a) * E.rx * d, y = E.cy + Math.sin(a) * E.ry * d;
      if ((half === 'back') !== (y < E.cy)) continue;
      const r = (1.2 + hash(i, 7) * 3.2) * Math.sin(Math.min(1, p * 1.2) * Math.PI * 0.5) * (p > 0.9 ? (1 - p) * 10 : 1);
      if (r < 0.3) continue;
      ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = hi; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.18, r * 0.35, r * 0.18, 0, 0, TAU); ctx.fill();
    }
  }
  /** Steam puff sprites (three variants), block-printed cream blobs with soft edges. */
  function puff(k) {
    return cached('fx', 'puff' + k, 90, 64, c => inkLayer(c, cc => { const q = rng(80 + k); cc.beginPath(); for (let i = 0; i < 7; i++) blob(cc, 45 + (q() - 0.5) * 44, 32 + (q() - 0.5) * 20, 12 + q() * 12, 9 + q() * 8); cc.fill(); }, C.cream, { density: 0.7, mottle: 0.5, soft: 3, misreg: 0, seed: 81 + k }));
  }
  function steam(ctx, x0, y0, spread, rise, t, amt, n = 10) {
    if (amt <= 0.01) return;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const p = (t * (0.11 + hash(i, 4) * 0.06) + hash(i, 5)) % 1, sc = 0.45 + p * 1.5;
      const x = x0 + (hash(i, 6) - 0.5) * spread + Math.sin(t * 0.8 + i * 1.7) * 10 * p, y = y0 - p * rise;
      ctx.globalAlpha = amt * Math.sin(p * Math.PI) * 0.42; sprite(ctx, puff(i % 3), x, y, (hash(i, 8) - 0.5) * 0.6, sc);
    }
    ctx.restore();
  }
  /** Soft radial glow sprite (warm light), drawn with 'screen'. */
  function glow(col) {
    return cached('fx', 'glow' + col, 200, 200, c => { const g = c.createRadialGradient(100, 100, 0, 100, 100, 100); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(0.35, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, 200, 200); });
  }

  // ======================= BHATTI: dawn at the fire, the copper tamba =======================
  function bhattiLayout(W, H) {
    const cx = W / 2, rimY = Math.round(H * 0.6), rx = W * 0.43, ry = rx * 0.19;
    return { mouth: { x: cx - rx * 0.9, y: rimY, w: rx * 1.8, h: H * 0.12 }, stir: { cx, cy: rimY - H * 0.07, r: W * 0.22 }, _: { cx, rimY, rx, ry, liq: { cx, cy: rimY, rx: rx * 0.9, ry: ry * 0.8 }, fireY: H * 0.955, fw: W * 0.3 } };
  }
  function bhattiDraw(c, W, H, dawn) {
    const Ly = bhattiLayout(W, H), { cx, rimY, rx, ry, liq } = Ly._, wallTop = H * 0.41, wallBot = rimY + H * 0.03;
    // sky (night ↔ dawn), stars, moon
    Art.gradFill(c, 0, 0, W, wallTop + 10, dawn ? [[0, '#2B3A60'], [0.45, '#7E5460'], [0.78, '#D08458'], [1, '#EDB876']] : [[0, '#121A30'], [0.55, '#1D2A4A'], [0.9, '#34395A'], [1, '#4A4060']], { seed: dawn ? 31 : 32, cloud: 0.45, cloudCol: dawn ? '#F0B27C' : '#2E3A60' });
    const q = rng(5);
    inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 60; i++) blob(cc, q() * W, q() * wallTop * 0.75, 0.6 + q() * 0.9, 0.6 + q() * 0.9); cc.fill(); }, C.cream, { density: dawn ? 0.18 : 0.8, mottle: 0.15, seed: 301, misreg: 0, box: [0, 0, W, wallTop] });
    const mx = W * 0.8, my = H * 0.12;
    inkLayer(c, cc => { cc.beginPath(); cc.arc(mx, my, 14, 0, TAU); cc.fill(); Art.cut(cc, k => { k.beginPath(); k.arc(mx + 7, my - 5, 12.5, 0, TAU); k.fill(); }); }, C.cream, { seed: 299, density: dawn ? 0.35 : 0.9, mottle: 0.3, box: [mx - 20, my - 20, 40, 40] });
    // distant roofs, a water tank and a neem against the sky
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(0, wallTop + 20); const r = rng(9); let x = 0; while (x < W) { const w = 40 + r() * 70, h = wallTop - 18 - r() * 40; cc.lineTo(x, h); cc.lineTo(x + w, h); x += w; } cc.lineTo(W, wallTop + 20); cc.fill();
      cc.fillRect(W * 0.66, wallTop - 74, W * 0.08, 22); cc.beginPath(); cc.ellipse(W * 0.7, wallTop - 74, W * 0.04, 4, 0, 0, TAU); cc.fill();
      cc.beginPath(); for (let i = 0; i < 14; i++) blob(cc, W * 0.1 + (r() - 0.5) * 70, wallTop - 70 + (r() - 0.5) * 40, 14 + r() * 14, 10 + r() * 10); cc.fill(); cc.fillRect(W * 0.1 - 3, wallTop - 60, 6, 50); }, dawn ? '#3A2C3C' : '#161B2E', { mottle: 0.3, seed: 302, soft: 0.6, box: [0, wallTop - 120, W, 150] });
    // the courtyard wall, mud plaster with soot and dye
    inkLayer(c, cc => { cc.fillRect(0, wallTop, W, wallBot - wallTop); at(cc, -6, wallTop - 7, 14, 0, k => motifs.kanguraBand(k, 'solid', W / 14 + 1)); }, dawn ? '#7A5A56' : '#2C2638', { mottle: 0.3, seed: 303, soft: 0, box: [0, wallTop - 16, W, wallBot - wallTop + 16] });
    Art.stains(c, 0, wallTop + 20, W, wallBot - wallTop - 20, dawn ? '#3B2B33' : '#16121E', 304, { density: 0.35, washes: 5, drips: 8, dots: 30, size: 22 });
    // ground (fire-lit, same in both versions)
    if (dawn) return;
    const gY = H * 0.955, sh = H * 0.1, top = rimY + ry * 0.15, colY = rimY + H * 0.088, fw = Ly._.fw, at2 = gY - H * 0.14;
    c.fillStyle = '#2A1C16'; c.fillRect(0, rimY - 4, W, H - rimY + 4);
    inkLayer(c, cc => cc.fillRect(0, rimY - 4, W, H - rimY + 4), '#2E201A', { mottle: 0.35, seed: 305, soft: 0, box: [0, rimY - 8, W, H - rimY + 8] });
    // the bhatti: a mud-plastered hearth, lime-washed at the foot and round its fire mouth
    const bw = W * 0.47, body = cc => { cc.moveTo(cx - bw, gY); cc.lineTo(cx - bw * 0.97, colY + 10); cc.quadraticCurveTo(cx - bw * 0.95, colY - 6, cx - bw * 0.8, colY - 8); cc.lineTo(cx + bw * 0.8, colY - 8); cc.quadraticCurveTo(cx + bw * 0.95, colY - 6, cx + bw * 0.97, colY + 10); cc.lineTo(cx + bw, gY); cc.closePath(); };
    const bb = [0, colY - 14, W, gY - colY + 20];
    inkLayer(c, cc => { cc.beginPath(); body(cc); cc.fill(); }, '#7C4B30', { mottle: 0.4, seed: 306, box: bb });
    inkLayer(c, cc => { const r = rng(7); cc.beginPath(); for (let i = 0; i < 22; i++) blob(cc, cx + (r() - 0.5) * bw * 1.8, colY + 8 + r() * (gY - colY - 12), 8 + r() * 20, 4 + r() * 7); cc.fill(); }, '#96633F', { density: 0.45, mottle: 0.55, seed: 307, box: bb });
    inkLayer(c, cc => { cc.lineWidth = 1.4; cc.beginPath(); for (let j = 0; j < 5; j++) { const y = colY + 18 + j * (gY - colY - 20) / 5; for (let x = cx - bw + 8 + (j % 2) * 14; x < cx + bw - 10; x += 28) { cc.moveTo(x, y); cc.lineTo(x + 22, y); } } cc.stroke(); }, '#5A3420', { mottle: 0.55, seed: 308, density: 0.5, box: bb });
    inkLayer(c, cc => { cc.fillRect(cx - bw * 1.01, gY - 9, bw * 2.02, 9); }, '#CFC2A6', { mottle: 0.5, seed: 309, density: 0.85, box: [0, gY - 12, W, 14] });
    const arch = (cc, g) => { cc.moveTo(cx - fw / 2 - g, gY); cc.lineTo(cx - fw / 2 - g, at2 + H * 0.05); cc.quadraticCurveTo(cx - fw / 2 - g, at2 - g * 1.2, cx, at2 - g * 1.4); cc.quadraticCurveTo(cx + fw / 2 + g, at2 - g * 1.2, cx + fw / 2 + g, at2 + H * 0.05); cc.lineTo(cx + fw / 2 + g, gY); cc.closePath(); };
    const ab = [cx - fw, at2 - H * 0.08, fw * 2, gY - at2 + H * 0.1];
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, at2 - H * 0.03, fw * 0.62, H * 0.075, 0, 0, TAU); cc.fill(); }, '#24140E', { density: 0.28, mottle: 0.65, soft: 2.5, seed: 310, box: ab });
    inkLayer(c, cc => { cc.beginPath(); arch(cc, 7); cc.fill(); }, '#D2C4A6', { mottle: 0.45, seed: 311, density: 0.9, box: ab });
    inkLayer(c, cc => { cc.beginPath(); arch(cc, 0); cc.fill(); }, '#140A06', { seed: 312, mottle: 0.25, box: ab });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, gY - 6, fw * 0.46, 9, 0, 0, TAU); cc.fill(); }, '#8E2E14', { seed: 313, mottle: 0.5, density: 0.9, box: ab });
    // two logs feeding the fire, ends on the ground
    inkLayer(c, cc => { for (const [x0, a] of [[-1, 0.12], [1, -0.1]]) { cc.save(); cc.translate(cx + x0 * fw * 0.42, gY - 4); cc.rotate(a); cc.fillRect(x0 < 0 ? -fw * 0.75 : -fw * 0.05, -6, fw * 0.8, 12); cc.restore(); } }, '#4A2E1C', { mottle: 0.35, seed: 314, box: [cx - fw * 1.4, gY - 30, fw * 2.8, 40] });
    inkLayer(c, cc => { cc.beginPath(); blob(cc, cx - fw * 0.8, gY - 12, 4.5, 6.5); blob(cc, cx + fw * 0.8, gY - 10, 4.5, 6.5); cc.fill(); }, '#C9965E', { mottle: 0.3, seed: 315, box: [cx - fw * 1.4, gY - 30, fw * 2.8, 40] });
    // the tamba: hammered copper above a mud collar
    const cop = cc => { cc.beginPath(); cc.moveTo(cx - rx, rimY); cc.bezierCurveTo(cx - rx * 1.1, top + sh * 0.3, cx - rx * 1.07, colY - sh * 0.15, cx - rx * 0.98, colY + 6); cc.lineTo(cx + rx * 0.98, colY + 6); cc.bezierCurveTo(cx + rx * 1.07, colY - sh * 0.15, cx + rx * 1.1, top + sh * 0.3, cx + rx, rimY); cc.ellipse(cx, rimY, rx, ry, 0, 0, Math.PI); cc.closePath(); };
    const cb = [cx - rx * 1.14, rimY - ry - 6, rx * 2.28, colY - rimY + ry + 26], X = u => cx + Math.sin(u * Math.PI) * rx * 1.06;
    const facets = (seed, col, dens, pick, dx, dy, k) => inkLayer(c, cc => {
      cc.save(); cop(cc); cc.clip(); const r = rng(seed); cc.beginPath();
      for (let j = 0; j < 7; j++) for (let i = 0; i < 28; i++) {
        const u = (i + (j % 2) * 0.5 + (r() - 0.5) * 0.4) / 27 - 0.5, w = Math.max(0.15, Math.cos(u * Math.PI)), v = r(); if (!pick(u, v)) continue;
        const y = top + 4 + (j + (r() - 0.5) * 0.3) * (colY - top) / 7 + (1 - w) * 4; blob(cc, X(u) + dx, y + dy, (3.6 + r() * 2) * w * k, (2.3 + r() * 0.9) * k, u * 0.6);
      }
      cc.fill(); cc.restore();
    }, col, { seed: seed + 1, density: dens, mottle: 0.25, box: cb });
    inkLayer(c, cc => { cop(cc); cc.fill(); }, '#B6663A', { mottle: 0.2, seed: 316, box: cb });
    inkLayer(c, cc => { cc.save(); cop(cc); cc.clip(); cc.beginPath(); cc.ellipse(cx + rx * 0.95, colY - sh * 0.4, rx * 0.32, sh, 0, 0, TAU); cc.ellipse(cx - rx * 1.02, colY - sh * 0.4, rx * 0.14, sh, 0, 0, TAU); cc.fill(); cc.restore(); }, '#6A2E16', { mottle: 0.3, seed: 317, density: 0.65, box: cb });
    // hammered dents: each catches shadow on its lower lip and light on its upper lip, densest in the lit band
    facets(320, '#8A4322', 0.3, (u, v) => v < 0.75, 0.8, 1.3, 0.9);
    facets(320, '#D9864E', 0.6, (u, v) => u < 0.2 && v < 0.85, -0.5, -0.9, 0.85);
    facets(320, '#F2B47C', 0.85, (u, v) => v < 0.9 - Math.abs(u + 0.2) * 3.2, -0.7, -1.1, 0.7);
    facets(320, '#F7CC98', 0.75, (u, v) => v < 0.75 - Math.abs(u + 0.22) * 7, -0.9, -1.3, 0.45);
    inkLayer(c, cc => { cc.save(); cop(cc); cc.clip(); cc.beginPath(); cc.ellipse(cx - rx * 0.24, top + sh * 0.55, rx * 0.16, sh * 0.5, 0, 0, TAU); cc.fill(); cc.restore(); }, '#F6B07A', { mottle: 0.6, seed: 327, density: 0.22, soft: 3, box: cb });
    inkLayer(c, cc => { cc.save(); cop(cc); cc.clip(); cc.beginPath(); cc.ellipse(cx - rx * 0.1, colY + 4, rx * 0.8, sh * 0.22, 0, 0, TAU); cc.fill(); cc.restore(); }, '#F08A3C', { mottle: 0.45, seed: 327, density: 0.45, box: cb });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, colY + 4, rx * 1.04, H * 0.014, 0, 0, TAU); cc.fill(); }, '#8A5636', { mottle: 0.45, seed: 328, box: [cx - rx * 1.1, colY - 12, rx * 2.2, 28] });
    inkLayer(c, cc => { cc.lineWidth = 2; cc.beginPath(); cc.ellipse(cx, colY + 3, rx * 1.03, H * 0.012, 0, Math.PI * 1.08, Math.PI * 1.92); cc.stroke(); }, '#B88A5E', { mottle: 0.45, seed: 329, density: 0.8, box: [cx - rx * 1.1, colY - 12, rx * 2.2, 28] });
    // mouth: inner back wall, the dye bath, the rolled rim
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, rimY, rx, ry, 0, 0, TAU); cc.fill(); }, '#5A2814', { seed: 330, mottle: 0.3, box: cb });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(liq.cx, liq.cy + 2, liq.rx, liq.ry, 0, 0, TAU); cc.fill(); }, '#43150F', { seed: 331, mottle: 0.25, box: cb });
    inkLayer(c, cc => { const r = rng(12); cc.beginPath(); for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.85; blob(cc, liq.cx + Math.cos(a) * liq.rx * d, liq.cy + 2 + Math.sin(a) * liq.ry * d, 3 + r() * 9, 1 + r() * 2); } cc.fill(); }, '#7A2A1C', { seed: 332, density: 0.6, mottle: 0.4, box: cb });
    inkLayer(c, cc => { cc.lineWidth = 8; cc.beginPath(); cc.ellipse(cx, rimY, rx, ry, 0, 0, TAU); cc.stroke(); }, '#BE7444', { seed: 333, mottle: 0.25, box: cb });
    inkLayer(c, cc => { cc.lineWidth = 2.5; cc.beginPath(); cc.ellipse(cx, rimY + 3.5, rx + 1, ry, 0, Math.PI * 0.08, Math.PI * 0.92); cc.stroke(); }, '#6A2E16', { seed: 334, mottle: 0.3, density: 0.7, box: cb });
    inkLayer(c, cc => { cc.lineWidth = 2; cc.beginPath(); cc.ellipse(cx, rimY - 2, rx - 1, ry - 1.5, 0, Math.PI * 1.08, Math.PI * 1.9); cc.stroke(); cc.beginPath(); cc.ellipse(cx, rimY + 1.5, rx, ry, 0, Math.PI * 0.55, Math.PI * 0.85); cc.stroke(); }, '#FBD9AE', { seed: 335, mottle: 0.35, density: 0.9, box: cb });
    Art.weaveOverlay(c, 31, 0.5);
  }
  function bhattiLayers(W, H) {
    const k = sizeKey(W, H), Ly = bhattiLayout(W, H), y0 = Ly._.rimY;
    const night = cached('bhatti', 'night' + k, W, H, c => { bhattiDraw(c, W, H, false); vignette(c, W, H, 0.35); });
    const dawn = cached('bhatti', 'dawn' + k, W, y0, c => { blit(c, night); bhattiDraw(c, W, H, true); vignette(c, W, H, 0.3); bhattiOverVessel(c, W, H, night, y0); });
    const lower = lowerLayer('bhatti', k, night, W, H, y0, Ly._.liq);
    const bath = bathLayer('bhatti', k, W, y0, Ly._.liq, '#4A1810', 0.88, '#B0503A', 330);
    return { night, dawn, lower, bath, Ly, y0 };
  }
  /** In the dawn plate the vessel's back half must match the night plate exactly: copy it back over. */
  function bhattiOverVessel(c, W, H, night, y0) {
    const { cx, rimY, rx, ry } = bhattiLayout(W, H)._;
    c.save(); c.beginPath(); c.ellipse(cx, rimY, rx + 6, ry + 6, 0, 0, TAU); c.rect(0, rimY - 3, W, H); c.clip(); blit(c, night); c.restore();
  }
  function flame(k) { // unit flame tongue sprites: begar, marigold, pale core
    const col = ['#B4402A', C.marigold, '#F6D98A'][k];
    return cached('fx', 'flame' + k, 40, 100, c => inkLayer(c, cc => at(cc, 20, 96, 1, -Math.PI / 2, m => { m.beginPath(); Art.petal(m, 0, 0, 92, 15); m.fill(); }), col, { mottle: 0.25, soft: 0.8, misreg: 0, seed: 340 + k }));
  }
  const bhatti = {
    layout: (W, H) => { const L = bhattiLayout(W, H); return { mouth: L.mouth, stir: L.stir }; },
    back(ctx, W, H, t = 0, s = {}) {
      const P = bhattiLayers(W, H), d = clamp(s.dawn ?? 0), { liq } = P.Ly._;
      blit(ctx, P.night);
      if (d > 0.005) { ctx.save(); ctx.globalAlpha = d; blit(ctx, P.dawn); ctx.restore(); }
      bubbles(ctx, liq, t, Math.round(4 + 18 * clamp(s.boil ?? 0)), 'back', 'rgba(190,96,64,0.75)', 'rgba(255,214,170,0.5)');
    },
    front(ctx, W, H, t = 0, s = {}) {
      const P = bhattiLayers(W, H), { cx, rimY, rx, ry, liq, fireY, fw } = P.Ly._, fire = clamp(s.fire ?? 1), boil = clamp(s.boil ?? 0);
      blit(ctx, P.lower, 0, P.y0); blit(ctx, P.bath, 0, P.y0);
      ctx.strokeStyle = 'rgba(255,190,140,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - liq.rx * 0.98, rimY + 0.5); ctx.lineTo(cx + liq.rx * 0.98, rimY + 0.5); ctx.stroke();
      bubbles(ctx, liq, t, Math.round(4 + 22 * boil), 'front', 'rgba(200,104,70,0.8)', 'rgba(255,220,180,0.55)');
      // the fire in the bhatti's mouth
      const at2 = fireY - H * 0.14; ctx.save(); ctx.beginPath(); ctx.moveTo(cx - fw / 2, fireY); ctx.lineTo(cx - fw / 2, at2 + H * 0.05); ctx.quadraticCurveTo(cx - fw / 2, at2, cx, at2); ctx.quadraticCurveTo(cx + fw / 2, at2, cx + fw / 2, at2 + H * 0.05); ctx.lineTo(cx + fw / 2, fireY); ctx.clip();
      for (let L = 0; L < 3; L++) for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6 - 0.5, fl = 0.75 + 0.25 * Math.sin(t * (7 + i) + i * 2.1) + 0.12 * Math.sin(t * 13.7 + i);
        const h = (0.055 + 0.05 * (1 - Math.abs(u) * 1.6)) * H * fire * fl * [1, 0.72, 0.42][L], spr = flame(L);
        ctx.save(); ctx.translate(cx + u * fw * 0.95, fireY - 2); ctx.transform(1, 0, Math.sin(t * 3 + i) * 0.12, 1, 0, 0); ctx.scale(fw / 6 / 30 * [1, 0.8, 0.6][L], h / 92); ctx.drawImage(spr, -20, -96, 40, 100); ctx.restore();
      }
      ctx.fillStyle = '#F6D98A'; for (let i = 0; i < 8; i++) { const p = (t * 0.6 + hash(i, 9)) % 1; ctx.globalAlpha = fire * (1 - p); ctx.fillRect(cx + (hash(i, 10) - 0.5) * fw * 0.8 + Math.sin(t * 4 + i) * 6, fireY - p * H * 0.12, 1.6, 1.6); }
      ctx.restore();
      // warm light from the fire onto everything
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = fire * (0.26 + 0.04 * Math.sin(t * 9) + 0.03 * Math.sin(t * 23));
      ctx.drawImage(glow('#E3872D'), cx - W * 0.42, fireY - H * 0.25, W * 0.84, H * 0.32); ctx.restore();
      // the stirring stick (danda)
      if (s.stirAngle != null) {
        const a = s.stirAngle, sx = cx + Math.cos(a) * liq.rx * 0.45, sy = rimY + Math.sin(a) * liq.ry * 0.45, ex = sx + W * 0.34, ey = sy - H * 0.34;
        ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#4A2E1C'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,200,150,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx - 1.5, sy - 2); ctx.lineTo(ex - 1.5, ey - 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,190,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(sx, sy, 9, 3, 0, 0, TAU); ctx.stroke(); ctx.restore();
      }
      steam(ctx, cx, rimY - 4, rx * 1.5, H * 0.38, t, clamp(s.steam ?? 0), 12);
    },
  };

  // ======================= VAT: noon at the sunken indigo vat (neel ka hauz) =======================
  function vatLayout(W, H) {
    const cx = W / 2, cy = Math.round(H * 0.735), rx = W * 0.44, ry = H * 0.062;
    return { bar: { x: W * 0.12, y: Math.round(H * 0.24), w: W * 0.76 }, surface: cy, vat: { x: cx - rx, y: cy - ry, w: rx * 2, h: H * 0.13 },
      _: { cx, cy, rx, ry, liq: { cx, cy, rx: rx * 0.86, ry: ry * 0.76 }, wallTop: H * 0.1, plinth: H * 0.535, floor: H * 0.6 } };
  }
  /** Bamboo pole between two points: base, node rings, a lit edge. */
  function bamboo(c, x0, y0, x1, y1, wd, seed) {
    const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), box = [Math.min(x0, x1) - wd * 2, Math.min(y0, y1) - wd * 2, Math.abs(x1 - x0) + wd * 4, Math.abs(y1 - y0) + wd * 4];
    const go = (col, o, fn) => inkLayer(c, cc => at(cc, x0, y0, 1, a, fn), col, { seed: seed++, box, ...o });
    go('#B39556', { mottle: 0.3 }, k => k.fillRect(0, -wd / 2, L, wd));
    go('#7C6236', { mottle: 0.3, density: 0.8 }, k => { k.fillRect(0, wd * 0.18, L, wd * 0.32); for (let s = 18 + (seed % 7) * 3; s < L - 6; s += 34 + (s % 11)) k.fillRect(s, -wd / 2 - 0.6, 2.2, wd + 1.2); });
    go('#E6D29A', { mottle: 0.45, density: 0.75 }, k => k.fillRect(2, -wd * 0.36, L - 4, wd * 0.16));
  }
  function lashing(c, x, y, seed) {
    inkLayer(c, cc => { cc.lineWidth = 1.6; cc.beginPath(); for (let i = -2; i <= 2; i++) { cc.moveTo(x - 7, y + i * 2.4 - 5); cc.lineTo(x + 7, y + i * 2.4 + 5); cc.moveTo(x - 7, y + i * 2.4 + 5); cc.lineTo(x + 7, y + i * 2.4 - 5); } cc.moveTo(x + 4, y + 6); cc.quadraticCurveTo(x + 8, y + 16, x + 5, y + 22); cc.stroke(); }, '#6E5636', { seed, mottle: 0.35, box: [x - 12, y - 14, 24, 40] });
  }
  /** The coppery "flower" (neel ka phool) that floats on a living vat: bronze foam with a violet edge. */
  function froth(c, x, y, rx, ry, seed) {
    const box = [x - rx * 1.3, y - ry * 1.6, rx * 2.6, ry * 3.2], q = rng(seed);
    const pts = []; for (let i = 0; i < 26; i++) { const a = q() * TAU, d = Math.sqrt(q()); pts.push([x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 2 + q() * rx * 0.22]); }
    const lay = (col, k, o) => inkLayer(c, cc => { cc.beginPath(); for (const [px, py, r] of pts) blob(cc, px + o, py + o * 0.5, r * k, r * k * 0.55); cc.fill(); }, col, { seed: seed + col.length + k * 10, mottle: 0.3, box });
    lay('#4A3C6E', 1.25, 0); lay('#7A4A30', 1, 0); lay('#A86C42', 0.72, -0.6); lay('#D49A68', 0.3, -1.2);
  }
  function vatDraw(c, W, H) {
    const Ly = vatLayout(W, H), { cx, cy, rx, ry, liq, wallTop: wt, plinth: pt, floor: fl } = Ly._, B = Ly.bar;
    Art.gradFill(c, 0, 0, W, wt + 14, [[0, '#6F9BBE'], [0.7, '#A9C5D6'], [1, '#DCE2D8']], { seed: 41, cloud: 0.3, cloudCol: '#EEF0E8' });
    const sx = W * 0.84, sy = H * 0.045, sr = 17;
    inkLayer(c, cc => { cc.beginPath(); cc.arc(sx, sy, sr, 0, TAU); cc.fill(); }, '#F8EBC0', { mottle: 0.25, seed: 42, box: [sx - 30, sy - 30, 60, 60] });
    inkLayer(c, cc => at(cc, sx, sy, 1, 0, k => { k.beginPath(); Art.scallop(k, sr * 1.5, sr * 0.14, 20); Art.scallop(k, sr * 1.3, sr * 0.12, 20); k.fill('evenodd'); }), C.marigold, { mottle: 0.45, density: 0.55, seed: 43, box: [sx - 30, sy - 30, 60, 60] });
    neem(c, [[0.06 * W, wt - 8, 30], [0.2 * W, wt - 16, 26], [-0.04 * W, wt - 22, 30]], 60, 44, 16);
    // the lime-washed courtyard wall: kangura parapet, coping and its shadow, patchy re-wash
    inkLayer(c, cc => { cc.fillRect(0, wt, W, pt - wt + 4); at(cc, -6, wt - 9, 18, 0, k => motifs.kanguraBand(k, 'solid', W / 18 + 1)); }, C.lime, { mottle: 0.14, misreg: 0.4, seed: 45, soft: 0, box: [0, wt - 20, W, pt - wt + 30] });
    inkLayer(c, cc => { const q = rng(46); cc.beginPath(); for (let i = 0; i < 16; i++) blob(cc, q() * W, wt + 20 + q() * (pt - wt - 30), 20 + q() * 40, 10 + q() * 22); cc.fill(); }, '#DDD1B6', { density: 0.22, mottle: 0.6, soft: 2, seed: 47, box: [0, wt, W, pt - wt] });
    inkLayer(c, cc => { cc.fillRect(0, wt, W, 5); cc.fillRect(0, wt + 11, W, 1.5); }, '#BFA77E', { mottle: 0.4, seed: 48, box: [0, wt, W, 16] });
    inkLayer(c, cc => cc.fillRect(0, wt + 5, W, 7), '#CDBE9E', { mottle: 0.5, density: 0.55, soft: 2, seed: 49, box: [0, wt, W, 16] });
    // a roof spout (pardala) that has run indigo down the wall for years
    const px = W * 0.3;
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(px - 2, wt + 12); cc.lineTo(px + 1, pt); for (let y = pt; y > wt + 12; y -= 6) cc.lineTo(px + 7 + Math.sin(y * 0.09) * 3 + (pt - y) * 0.02, y); cc.closePath(); cc.fill(); for (let i = 0; i < 6; i++) { const dx = px - 6 + i * 4.5, L = 30 + ((i * 37) % 60); cc.fillRect(dx, wt + 30 + i * 6, 1.6, L); } }, C.indigoM, { density: 0.42, mottle: 0.6, soft: 1.2, seed: 50, box: [px - 30, wt, 60, pt - wt] });
    inkLayer(c, cc => { cc.fillRect(px - 5, wt + 1, 14, 9); }, '#9C8A68', { mottle: 0.3, seed: 51, box: [px - 10, wt - 4, 24, 18] });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(px + 2, wt + 10, 3.5, 1.6, 0, 0, TAU); cc.fill(); }, '#2A2E40', { mottle: 0.2, seed: 52, box: [px - 10, wt - 4, 24, 18] });
    // a small window with indigo-painted shutters and an arched lime frame
    const wx = W * 0.6, wy = H * 0.17, ww = W * 0.2, wh = H * 0.12, wbx = [wx - 14, wy - 20, ww + 28, wh + 34];
    inkLayer(c, cc => { cc.beginPath(); cc.moveTo(wx - 8, wy + wh + 6); cc.lineTo(wx - 8, wy); cc.quadraticCurveTo(wx + ww / 2, wy - 22, wx + ww + 8, wy); cc.lineTo(wx + ww + 8, wy + wh + 6); cc.closePath(); cc.fill(); }, '#D4C6A6', { mottle: 0.35, seed: 53, box: wbx });
    inkLayer(c, cc => cc.fillRect(wx, wy, ww, wh), '#3A5A84', { mottle: 0.35, seed: 54, box: wbx });
    inkLayer(c, cc => { cc.fillRect(wx + ww / 2 - 1, wy, 2, wh); for (const s of [0, 1]) for (const j of [0, 1]) { const x = wx + 6 + s * ww / 2, y = wy + 6 + j * wh / 2; cc.fillRect(x, y, ww / 2 - 12, 1.4); cc.fillRect(x, y, 1.4, wh / 2 - 12); } }, '#22344F', { mottle: 0.3, seed: 55, density: 0.8, box: wbx });
    inkLayer(c, cc => { for (const s of [0, 1]) for (const j of [0, 1]) { const x = wx + 7.4 + s * ww / 2, y = wy + 7.4 + j * wh / 2; cc.fillRect(x + ww / 2 - 14, y, 1.2, wh / 2 - 13); cc.fillRect(x, y + wh / 2 - 14, ww / 2 - 13, 1.2); } cc.beginPath(); for (const y of [0.3, 0.7]) { blob(cc, wx + ww / 2 - 5, wy + wh * y, 1.6, 1.6); blob(cc, wx + ww / 2 + 5, wy + wh * y, 1.6, 1.6); } cc.fill(); }, '#7E9CB8', { mottle: 0.35, seed: 56, density: 0.75, box: wbx });
    inkLayer(c, cc => cc.fillRect(wx - 12, wy + wh + 3, ww + 24, 5), '#BBA985', { mottle: 0.4, seed: 57, box: wbx });
    // tide band of dye at the foot of the wall, old splashes higher up
    Art.stains(c, 0, pt - H * 0.13, W, H * 0.13, C.indigoM, 58, { band: 0.3, density: 0.42, washes: 8, drips: 14, dots: 50, size: 22, splashDrips: 0.5 });
    Art.stains(c, 0, pt - H * 0.06, W, H * 0.06, C.indigoD, 59, { band: 0.35, density: 0.35, washes: 4, drips: 6, dots: 30, size: 12 });
    Art.stains(c, W * 0.05, wt + H * 0.12, W * 0.45, H * 0.12, C.indigoP, 60, { density: 0.22, washes: 3, drips: 4, dots: 20, size: 16 });
    // the plinth (otla): clay pots and folded indigo cloth
    inkLayer(c, cc => cc.fillRect(0, pt, W, fl - pt), '#CDBE9C', { mottle: 0.4, seed: 61, soft: 0, box: [0, pt - 4, W, fl - pt + 8] });
    inkLayer(c, cc => cc.fillRect(0, pt, W, 3), '#F0E8D4', { mottle: 0.4, seed: 62, box: [0, pt - 4, W, 10] });
    inkLayer(c, cc => cc.fillRect(0, fl - 5, W, 6), '#8F8063', { mottle: 0.45, density: 0.7, soft: 1.5, seed: 63, box: [0, fl - 8, W, 14] });
    Art.stains(c, 0, pt + 4, W, fl - pt - 6, C.indigoM, 64, { density: 0.3, washes: 5, drips: 6, dots: 20, size: 10 });
    const pots = [[W * 0.07, 15], [W * 0.17, 19], [W * 0.92, 14]], pb = [0, pt - 50, W, 56];
    inkLayer(c, cc => { cc.beginPath(); for (const [x, r] of pots) { blob(cc, x, pt - r * 0.95, r, r * 0.95); cc.rect(x - r * 0.42, pt - r * 2.05, r * 0.84, r * 0.3); } cc.fill(); }, '#9E5638', { mottle: 0.35, seed: 65, box: pb });
    inkLayer(c, cc => { cc.beginPath(); for (const [x, r] of pots) blob(cc, x - r * 0.35, pt - r * 1.25, r * 0.32, r * 0.42, -0.4); cc.fill(); cc.beginPath(); for (const [x, r] of pots) cc.rect(x - r * 0.95, pt - r * 1.32, r * 1.9, 1.6); cc.fill(); }, '#D99A6C', { mottle: 0.4, seed: 66, density: 0.7, box: pb });
    inkLayer(c, cc => { cc.beginPath(); for (const [x, r] of pots) blob(cc, x, pt - r * 2.05, r * 0.42, r * 0.12); cc.fill(); }, '#3A2418', { mottle: 0.3, seed: 67, box: pb });
    const fx0 = W * 0.66, fold = [[C.indigoD, 0], [C.indigoM, 1], [C.indigoD, 2], [C.indigoP, 3]];
    for (const [col, i] of fold) {
      const x = fx0 + (i % 2) * 3 - 1, y = pt - 9 - i * 8, w = W * 0.2, shape = k => Art.rrect(k, x, y, w, 8, 3);
      Art.clothFill(c, shape, col, 70 + i, { weave: 0.7, blotch: 0.12 });
      inkLayer(c, cc => { cc.beginPath(); for (let j = 0; j < 8; j++) blob(cc, x + 6 + j * (w - 12) / 7, y + 4, 1.3, 1.3); cc.fill(); }, C.cream, { mottle: 0.3, seed: 75 + i, density: 0.7, box: [x - 4, y - 4, w + 8, 16] });
      inkLayer(c, cc => cc.fillRect(x, y + 7, w, 1.2), 'rgba(10,16,30,0.6)', { mottle: 0.2, seed: 80 + i, box: [x - 4, y - 4, w + 8, 16] });
    }
    // floor: lime-plastered, flagged, blued by years of dye; a second vat cut by the frame
    inkLayer(c, cc => cc.fillRect(0, fl, W, H - fl), '#C9BFA6', { mottle: 0.35, seed: 85, soft: 0, box: [0, fl - 4, W, H - fl + 4] });
    inkLayer(c, cc => { const q = rng(86); cc.lineWidth = 1.2; cc.beginPath(); for (let j = 0; j < 6; j++) { const y = fl + (H - fl) * Math.pow((j + 1) / 6, 1.3); cc.moveTo(0, y); cc.lineTo(W, y + (q() - 0.5) * 4); } for (let i = 0; i < 18; i++) { const y = fl + q() * (H - fl), x = q() * W; cc.moveTo(x, y); cc.lineTo(x + (x - W / 2) * 0.12, y + 14 + q() * 20); } cc.stroke(); }, '#A89C80', { mottle: 0.5, density: 0.6, seed: 87, box: [0, fl, W, H - fl] });
    Art.stains(c, 0, fl, W, H - fl, C.indigoM, 88, { density: 0.3, washes: 9, drips: 0, dots: 50, size: 30 });
    const v2 = [W * 0.02, H * 0.975, W * 0.28, H * 0.045], vb = [0, v2[1] - v2[3] - 8, v2[2] * 1.3, H - v2[1] + v2[3] + 8];
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(v2[0], v2[1], v2[2], v2[3], 0, 0, TAU); cc.fill(); }, '#E3D9C2', { mottle: 0.35, seed: 89, box: vb });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(v2[0], v2[1] + 1, v2[2] * 0.86, v2[3] * 0.76, 0, 0, TAU); cc.fill(); }, '#1A2848', { mottle: 0.25, seed: 90, box: vb });
    froth(c, v2[0] + v2[2] * 0.4, v2[1] - v2[3] * 0.15, v2[2] * 0.22, v2[3] * 0.35, 91);
    // bamboo frame with a crossbar the cloth hangs from (posts planted behind the vat)
    const pl = B.x - 10, pr = B.x + B.w + 10, pyb = cy - ry * 0.55;
    inkLayer(c, cc => { cc.fillRect(pl + 8, B.y + 4, 6, pyb - B.y); cc.fillRect(pr + 8, B.y + 4, 6, pyb - B.y); cc.fillRect(B.x - 18, B.y + 9, B.w + 40, 5); }, '#9B8C6C', { density: 0.4, mottle: 0.5, soft: 2, seed: 92, box: [0, B.y - 10, W, pyb - B.y + 20] });
    bamboo(c, pl, pyb, pl, B.y - 16, 9, 93); bamboo(c, pr, pyb, pr, B.y - 16, 9, 96);
    bamboo(c, B.x - 26, B.y, B.x + B.w + 26, B.y, 8, 99);
    lashing(c, pl, B.y, 102); lashing(c, pr, B.y, 103);
    // the vat: raised lime rim, inner wall, deep indigo, coppery flower
    const vb1 = [cx - rx - 8, cy - ry - 10, rx * 2 + 16, ry * 2 + 30];
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, cy + 6, rx, ry, 0, 0, TAU); cc.fill(); }, '#9F937A', { mottle: 0.35, seed: 104, box: vb1 });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, cy, rx, ry, 0, 0, TAU); cc.fill(); }, '#E6DCC4', { mottle: 0.3, seed: 105, box: vb1 });
    inkLayer(c, cc => { const q = rng(106); cc.save(); cc.beginPath(); cc.ellipse(cx, cy + 6, rx, ry, 0, 0, TAU); cc.clip(); cc.beginPath(); for (let i = 0; i < 26; i++) { const a = q() * TAU; blob(cc, cx + Math.cos(a) * rx * 0.95, cy + Math.sin(a) * ry * 0.95 + 3, 5 + q() * 16, 2 + q() * 4, 0); } for (let i = 0; i < 9; i++) { const a = q() * Math.PI, x = cx + Math.cos(a) * rx * 0.9; cc.rect(x, cy + Math.sin(a) * ry, 1.6, 6 + q() * 8); } cc.fill(); cc.restore(); }, C.indigoM, { density: 0.5, mottle: 0.5, seed: 107, box: vb1 });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(cx, cy, rx * 0.9, ry * 0.84, 0, 0, TAU); cc.fill(); }, '#18223A', { mottle: 0.25, seed: 108, box: vb1 });
    inkLayer(c, cc => { cc.beginPath(); cc.ellipse(liq.cx, liq.cy + 1, liq.rx, liq.ry, 0, 0, TAU); cc.fill(); }, '#1F3258', { mottle: 0.2, seed: 109, box: vb1 });
    inkLayer(c, cc => { cc.save(); cc.beginPath(); cc.ellipse(liq.cx, liq.cy + 1, liq.rx, liq.ry, 0, 0, TAU); cc.clip(); cc.beginPath(); cc.ellipse(cx + rx * 0.2, cy - ry * 0.35, rx * 0.6, ry * 0.25, 0, 0, TAU); cc.fill(); cc.restore(); }, '#3A5C8E', { mottle: 0.5, density: 0.45, soft: 2, seed: 110, box: vb1 });
    froth(c, cx - liq.rx * 0.66, cy - liq.ry * 0.3, liq.rx * 0.22, liq.ry * 0.42, 111);
    froth(c, cx + liq.rx * 0.7, cy - liq.ry * 0.1, liq.rx * 0.16, liq.ry * 0.36, 115);
    inkLayer(c, cc => { cc.lineWidth = 1.6; cc.beginPath(); cc.ellipse(cx, cy - 1, rx - 1, ry - 1, 0, Math.PI * 1.1, Math.PI * 1.9); cc.stroke(); }, '#FBF6E8', { mottle: 0.45, density: 0.8, seed: 119, box: vb1 });
    Art.weaveOverlay(c, 47, 0.35);
  }
  function vatLayers(W, H) {
    const k = sizeKey(W, H), Ly = vatLayout(W, H), y0 = Ly.surface;
    const plate = cached('vat', 'plate' + k, W, H, c => { vatDraw(c, W, H); vignette(c, W, H, 0.22); });
    const lower = lowerLayer('vat', k, plate, W, H, y0, Ly._.liq);
    const bath = bathLayer('vat', k, W, y0, Ly._.liq, '#14223F', 0.84, '#5C7DAE', 430);
    const foam = cached('vat', 'foam', 40, 22, c => froth(c, 20, 11, 12, 5, 431));
    return { plate, lower, bath, foam, Ly, y0 };
  }
  /** Ripple rings around the cloth; half = 'back' draws the far arcs (behind the cloth), 'front' the near ones. */
  function ripples(ctx, E, t, amt, half) {
    if (amt <= 0.01) return;
    const n = 3 + Math.round(amt * 3), a0 = half === 'back' ? Math.PI : 0;
    ctx.save(); ctx.beginPath(); ctx.ellipse(E.cx, E.cy, E.rx, E.ry, 0, 0, TAU); ctx.clip(); ctx.lineWidth = 1.3;
    for (let i = 0; i < n; i++) {
      const p = (t * 0.45 + i / n) % 1, r = 0.25 + p * 0.85;
      ctx.strokeStyle = `rgba(150,180,225,${(amt * (1 - p) * 0.55).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(E.cx, E.cy, E.rx * r, E.ry * r * 0.8, 0, a0, a0 + Math.PI); ctx.stroke();
    }
    ctx.restore();
  }
  const vat = {
    layout: (W, H) => { const L = vatLayout(W, H); return { bar: L.bar, surface: L.surface, vat: L.vat }; },
    back(ctx, W, H, t = 0, s = {}) {
      const P = vatLayers(W, H); blit(ctx, P.plate);
      ripples(ctx, P.Ly._.liq, t, clamp(s.ripple ?? 0), 'back');
    },
    front(ctx, W, H, t = 0, s = {}) {
      const P = vatLayers(W, H), { cx, cy, liq } = P.Ly._, depth = clamp(s.depth ?? 0.5), rip = clamp(s.ripple ?? 0);
      blit(ctx, P.lower, 0, P.y0);
      ctx.save(); ctx.globalAlpha = 0.88 + 0.12 * depth; blit(ctx, P.bath, 0, P.y0); ctx.restore();
      ctx.strokeStyle = 'rgba(170,200,235,0.3)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - liq.rx * 0.97, cy + 0.5); ctx.lineTo(cx + liq.rx * 0.97, cy + 0.5); ctx.stroke();
      ripples(ctx, liq, t, rip, 'front');
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, liq.rx, liq.ry, 0, 0, Math.PI); ctx.clip();
      for (let i = 0; i < 4; i++) { const u = (i / 3 - 0.5) * 1.55, x = cx + u * liq.rx + Math.sin(t * 0.7 + i) * 4 * (1 + rip), y = cy + liq.ry * (0.35 + 0.3 * hash(i, 3)) + Math.sin(t * 1.3 + i * 2) * 1.2 * (0.3 + rip); sprite(ctx, P.foam, x, y, 0, 0.55 + 0.35 * hash(i, 4)); }
      ctx.globalAlpha = 0.18 + 0.12 * rip; ctx.strokeStyle = '#9FC0E6'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const y = cy + liq.ry * (0.25 + i * 0.18), x = cx + Math.sin(t * 0.5 + i * 1.7) * liq.rx * 0.3; ctx.beginPath(); ctx.moveTo(x - liq.rx * 0.25, y); ctx.lineTo(x + liq.rx * 0.25, y); ctx.stroke(); }
      ctx.restore();
    },
  };

  // ======================= WASH: the stone slab by the tank, bright day =======================
  function washLayout(W, H) {
    return { slab: { x: W * 0.1, y: Math.round(H * 0.3), w: W * 0.8, h: Math.round(H * 0.4) }, _: { tank: [W * 0.04, H * 0.04, W * 0.8, H * 0.17], ch: [W * 0.94, H * 0.12, W * 0.05, H * 0.88] } };
  }
  function washDraw(c, W, H) {
    const Ly = washLayout(W, H), k = Ly.slab, [tx, ty, tw, th] = Ly._.tank, [nx, ny, nw, nh] = Ly._.ch;
    // sandstone flags, laid in courses
    c.fillStyle = '#C8B38C'; c.fillRect(0, 0, W, H);
    const q = rng(120), flags = [[], [], []];
    for (let y = -10, j = 0; y < H; y += 52 + (j % 3) * 8, j++) for (let x = -(j % 2) * 40 - 10; x < W; ) { const w = 60 + q() * 60; flags[Math.floor(q() * 3)].push([x + 1.5, y + 1.5, w - 3, 52 + (j % 3) * 8 - 3]); x += w; }
    ['#D2BE97', '#BFA67E', '#CBB18A'].forEach((col, i) => inkLayer(c, cc => { for (const f of flags[i]) cc.fillRect(...f); }, col, { mottle: 0.45, seed: 121 + i, soft: 0.3 }));
    Art.patternFill(c, Art.tiles.cloud(), 124, 0.16, 'source-over', 1.6);
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, k.x - 22, k.y - 18, k.w + 44, k.h + 44, 30); blob(cc, nx + nw / 2, H * 0.6, nw * 2.2, H * 0.42); cc.fill(); }, '#A8946E', { density: 0.35, mottle: 0.75, soft: 4, seed: 125 });
    Art.stains(c, 0, k.y - 20, W, k.h + 120, C.indigoM, 126, { density: 0.26, washes: 9, drips: 0, dots: 60, size: 34 });
    // the parapet edge at the top, its face blued, and the tank (hauz) of tanker water
    inkLayer(c, cc => cc.fillRect(0, 0, W, H * 0.025), '#E6DCC6', { mottle: 0.3, seed: 127, box: [0, 0, W, H * 0.04] });
    Art.stains(c, 0, H * 0.012, W, H * 0.016, C.indigoD, 128, { density: 0.35, washes: 5, drips: 6, dots: 10, size: 10 });
    const tb = [tx - 10, ty - 10, tw + 20, th + 20];
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, tx + 5, ty + 7, tw, th, 6); cc.fill(); }, '#7C6A4C', { density: 0.45, soft: 3, mottle: 0.5, seed: 129, box: tb });
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, tx, ty, tw, th, 6); cc.fill(); }, '#DED3BA', { mottle: 0.3, seed: 130, box: tb });
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, tx + 9, ty + 9, tw - 18, th - 18, 3); cc.fill(); }, '#3F6F87', { mottle: 0.25, seed: 131, box: tb });
    inkLayer(c, cc => { cc.fillRect(tx + 9, ty + 9, tw - 18, 6); cc.fillRect(tx + 9, ty + 9, 5, th - 18); }, '#27485E', { mottle: 0.3, seed: 132, density: 0.8, box: tb });
    inkLayer(c, cc => { const r = rng(133); cc.lineWidth = 1.2; cc.beginPath(); for (let i = 0; i < 9; i++) { const x = tx + 20 + r() * (tw - 40), y = ty + 20 + r() * (th - 40); cc.moveTo(x - 10, y); cc.quadraticCurveTo(x, y - 3, x + 12, y); } cc.stroke(); }, '#86B1C4', { mottle: 0.4, density: 0.7, seed: 134, box: tb });
    Art.stains(c, tx, ty, tw, 12, C.indigoM, 135, { density: 0.35, washes: 4, drips: 0, dots: 8, size: 8 });
    // black hose from the tanker, curling over the tank wall
    const hose = [[W * 0.98, -6], [W * 0.9, H * 0.02], [W * 0.78, H * 0.035], [W * 0.66, ty + 2], [W * 0.6, ty + 22]];
    inkLayer(c, cc => { cc.lineWidth = 7; cc.beginPath(); cc.moveTo(...hose[0]); for (let i = 1; i < hose.length - 1; i++) cc.quadraticCurveTo(hose[i][0], hose[i][1], (hose[i][0] + hose[i + 1][0]) / 2, (hose[i][1] + hose[i + 1][1]) / 2); cc.lineTo(...hose[4]); cc.stroke(); }, '#1E1D1C', { mottle: 0.15, seed: 136, box: [W * 0.5, -10, W * 0.52, ty + 40] });
    inkLayer(c, cc => { cc.lineWidth = 1.6; cc.beginPath(); cc.moveTo(W * 0.97, -4); cc.quadraticCurveTo(W * 0.9, H * 0.017, W * 0.84, H * 0.026); cc.quadraticCurveTo(W * 0.72, H * 0.035, W * 0.66, ty - 1); cc.stroke(); }, '#6A6864', { mottle: 0.3, density: 0.7, seed: 137, box: [W * 0.5, -10, W * 0.52, ty + 40] });
    // the channel (nali) down the right, lime-lined, running blue
    const nb = [nx - 8, ny - 8, nw + 16, nh + 16];
    inkLayer(c, cc => cc.fillRect(nx - 4, ny, nw + 8, nh), '#DCD0B4', { mottle: 0.35, seed: 138, box: nb });
    inkLayer(c, cc => cc.fillRect(nx + 2, ny, nw - 4, nh), '#3E6880', { mottle: 0.3, seed: 139, box: nb });
    inkLayer(c, cc => cc.fillRect(nx + 2, ny, 3, nh), '#26455C', { mottle: 0.3, seed: 140, density: 0.8, box: nb });
    Art.stains(c, nx - 4, ny + 20, nw + 8, nh - 20, C.indigoD, 141, { density: 0.35, washes: 6, drips: 0, dots: 20, size: 8 });
    // the washing stone: thick, chamfered, worn smooth in the middle
    const sx = k.x - 8, sy = k.y - 8, sw = k.w + 16, sh = k.h + 16, sb = [sx - 16, sy - 16, sw + 40, sh + 40];
    dropShadow(c, cc => Art.rrect(cc, sx, sy, sw, sh + 6, 5), 10, 4, 6, 0.45);
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, sx, sy, sw, sh + 6, 5); cc.fill(); }, '#6E675C', { mottle: 0.3, seed: 142, box: sb });
    inkLayer(c, cc => { cc.beginPath(); Art.rrect(cc, sx, sy, sw, sh, 5); cc.fill(); }, '#A49C8C', { mottle: 0.3, seed: 143, box: sb });
    inkLayer(c, cc => { const r = rng(144); cc.beginPath(); for (let i = 0; i < 40; i++) blob(cc, sx + r() * sw, sy + r() * sh, 6 + r() * 22, 3 + r() * 8, r() * 0.4); cc.fill(); }, '#B7AF9E', { density: 0.4, mottle: 0.6, seed: 145, box: sb });
    inkLayer(c, cc => { const r = rng(146); cc.lineWidth = 0.9; cc.beginPath(); for (let i = 0; i < 60; i++) { const x = sx + 4 + r() * (sw - 8), y = sy + 4 + r() * (sh - 8); cc.moveTo(x, y); cc.lineTo(x + 3 + r() * 5, y + (r() - 0.5) * 2); } cc.stroke(); }, '#857D6E', { density: 0.5, mottle: 0.5, seed: 147, box: sb });
    inkLayer(c, cc => { cc.fillRect(sx + 4, sy + 1, sw - 8, 2); cc.fillRect(sx + 1, sy + 4, 2, sh - 8); }, '#D8D1C0', { mottle: 0.4, seed: 148, density: 0.8, box: sb });
    Art.stains(c, sx, sy, sw, sh, C.indigoM, 149, { density: 0.3, washes: 6, drips: 0, dots: 20, size: 24 });
    inkLayer(c, cc => { cc.beginPath(); blob(cc, sx + sw + 4, sy + sh * 0.7, 10, 40); blob(cc, sx + sw * 0.6, sy + sh + 10, 50, 7); cc.fill(); }, '#566C74', { density: 0.45, mottle: 0.5, soft: 2, seed: 150, box: sb });
    // a brass balti, a lota and the thapi (wooden beater) set down on the flags
    const bx = W * 0.2, by = H * 0.82, br = W * 0.075, pb = [bx - br * 1.6, by - br * 1.6, br * 3.2, br * 3.2];
    dropShadow(c, cc => cc.arc(bx, by, br, 0, TAU), 6, 3, 4, 0.4);
    inkLayer(c, cc => { cc.beginPath(); cc.arc(bx, by, br, 0, TAU); cc.fill(); }, '#B98E34', { mottle: 0.3, seed: 151, box: pb });
    inkLayer(c, cc => { cc.beginPath(); cc.arc(bx, by, br * 0.84, 0, TAU); cc.fill(); }, '#3E6A80', { mottle: 0.3, seed: 152, box: pb });
    inkLayer(c, cc => { cc.lineWidth = br * 0.16; cc.beginPath(); cc.arc(bx, by, br * 0.76, Math.PI * 0.85, Math.PI * 1.75); cc.stroke(); }, '#2C4C5E', { mottle: 0.3, density: 0.7, seed: 153, box: pb });
    inkLayer(c, cc => { cc.lineWidth = 2; cc.beginPath(); cc.arc(bx, by, br * 0.93, Math.PI * 1.05, Math.PI * 1.55); cc.stroke(); cc.lineWidth = 2.4; cc.beginPath(); cc.moveTo(bx - br, by + 2); cc.quadraticCurveTo(bx - br * 0.2, by + br * 1.5, bx + br * 0.9, by + br * 0.5); cc.stroke(); }, '#F1D58A', { mottle: 0.35, seed: 154, density: 0.85, box: pb });
    const lx = W * 0.34, ly = H * 0.875, lr = W * 0.034, lb = [lx - lr * 2, ly - lr * 2, lr * 4, lr * 4];
    dropShadow(c, cc => cc.arc(lx, ly, lr, 0, TAU), 4, 2, 3, 0.4);
    inkLayer(c, cc => { cc.beginPath(); cc.arc(lx, ly, lr, 0, TAU); cc.fill(); }, '#C09538', { mottle: 0.3, seed: 155, box: lb });
    inkLayer(c, cc => { cc.beginPath(); cc.arc(lx, ly, lr * 0.55, 0, TAU); cc.fill(); }, '#6E4E1C', { mottle: 0.3, seed: 156, box: lb });
    inkLayer(c, cc => { cc.lineWidth = 1.4; cc.beginPath(); cc.arc(lx, ly, lr * 0.78, Math.PI, Math.PI * 1.6); cc.stroke(); }, '#F6DE9C', { mottle: 0.3, seed: 157, box: lb });
    const thx = W * 0.66, thy = H * 0.84, tha = -0.35;
    dropShadow(c, cc => at(cc, thx, thy, 1, tha, m => { Art.rrect(m, -W * 0.12, -W * 0.032, W * 0.22, W * 0.064, 5); m.rect(W * 0.1, -W * 0.011, W * 0.14, W * 0.022); }), 5, 3, 4, 0.4);
    inkLayer(c, cc => at(cc, thx, thy, 1, tha, m => { m.beginPath(); Art.rrect(m, -W * 0.12, -W * 0.032, W * 0.22, W * 0.064, 5); m.rect(W * 0.1, -W * 0.011, W * 0.14, W * 0.022); m.fill(); }), '#8A5A34', { mottle: 0.35, seed: 159, box: [thx - W * 0.2, thy - W * 0.15, W * 0.45, W * 0.3] });
    inkLayer(c, cc => at(cc, thx, thy, 1, tha, m => { m.lineWidth = 1; m.beginPath(); for (let i = 0; i < 4; i++) { m.moveTo(-W * 0.11, -W * 0.02 + i * W * 0.013); m.lineTo(W * 0.09, -W * 0.018 + i * W * 0.013); } m.stroke(); m.fillRect(-W * 0.115, -W * 0.028, W * 0.2, 1.6); }), '#5E3A1E', { mottle: 0.4, density: 0.7, seed: 160, box: [thx - W * 0.2, thy - W * 0.15, W * 0.45, W * 0.3] });
    vignette(c, W, H, 0.18);
  }
  function washLayers(W, H) {
    const k = sizeKey(W, H), Ly = washLayout(W, H);
    const plate = cached('wash', 'plate' + k, W, H, c => washDraw(c, W, H));
    // neem dapple: leaf-shadow clusters, printed soft, laid on with multiply
    const dapple = cached('wash', 'dapple' + k, W * 0.75, H * 0.5, c => { const q = rng(170); inkLayer(c, cc => { cc.beginPath(); for (let i = 0; i < 34; i++) { const a = q() * TAU, d = Math.pow(q(), 0.6) * W * 0.42; blob(cc, W * 0.18 + Math.cos(a) * d, H * 0.12 + Math.sin(a) * d * 0.8, 18 + q() * 26, 12 + q() * 18, q() * 3); } cc.fill(); Art.cut(cc, k2 => { k2.beginPath(); for (let i = 0; i < 90; i++) blob(k2, q() * W * 0.75, q() * H * 0.5, 2 + q() * 6, 1.5 + q() * 4, q() * 3); k2.fill(); }); }, '#56604F', { density: 0.85, mottle: 0.45, soft: 3, misreg: 0, seed: 171 }); });
    const glint = cached('fx', 'glint', 14, 14, c => { c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(7, 0); c.lineTo(8, 6); c.lineTo(14, 7); c.lineTo(8, 8); c.lineTo(7, 14); c.lineTo(6, 8); c.lineTo(0, 7); c.lineTo(6, 6); c.closePath(); c.fill(); });
    return { plate, dapple, glint, Ly };
  }
  const wash = {
    layout: (W, H) => ({ slab: washLayout(W, H).slab }),
    back(ctx, W, H) { blit(ctx, washLayers(W, H).plate); },
    front(ctx, W, H, t = 0, s = {}) {
      const P = washLayers(W, H), k = P.Ly.slab, w = clamp(s.water ?? 0), [nx, ny, nw, nh] = P.Ly._.ch, [tx, ty, tw, th] = P.Ly._.tank;
      ctx.save();
      // water in the channel, always running; and the pour into the tank
      ctx.beginPath(); ctx.rect(nx + 2, ny, nw - 4, nh); ctx.clip(); ctx.strokeStyle = 'rgba(190,220,236,0.55)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 16; i++) { const y = ny + ((t * 70 * (0.8 + hash(i, 2) * 0.4) + i * nh / 16) % nh), x = nx + 5 + hash(i, 1) * (nw - 10); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 5 + hash(i, 3) * 10); ctx.stroke(); }
      ctx.restore(); ctx.save(); ctx.strokeStyle = 'rgba(210,232,240,0.6)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) { const p = (t * 0.8 + i / 3) % 1; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.ellipse(W * 0.6, ty + 24, 4 + p * 22, 2 + p * 9, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
      if (w > 0.01) {
        // a sheet of water over the cloth, sliding toward the channel, spilling off the slab's edges
        ctx.save(); ctx.beginPath(); ctx.rect(k.x - 10, k.y - 10, k.w + 20, k.h + 20); ctx.clip();
        ctx.globalAlpha = 0.14 * w; ctx.fillStyle = '#9FC4DA'; ctx.fillRect(k.x - 10, k.y - 10, k.w + 20, k.h + 20);
        ctx.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          const y = k.y + hash(i, 2) * k.h, L = 24 + hash(i, 3) * 60, x = k.x - L + ((t * (40 + hash(i, 4) * 40) + hash(i, 5) * k.w) % (k.w + L * 2));
          ctx.globalAlpha = w * (0.25 + 0.25 * hash(i, 6)); ctx.strokeStyle = '#EAF4F8'; ctx.lineWidth = 1.2 + hash(i, 7) * 1.6;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + L / 2, y + Math.sin(t * 2 + i) * 3, x + L, y); ctx.stroke();
        }
        for (let i = 0; i < 10; i++) { const tw2 = Math.sin(t * 5 + i * 2.3); if (tw2 < 0.3) continue; ctx.globalAlpha = w * (tw2 - 0.3); sprite(ctx, P.glint, k.x + hash(i, 8) * k.w, k.y + hash(i, 9) * k.h, 0, 0.5 + 0.4 * tw2); }
        ctx.restore(); ctx.save(); ctx.strokeStyle = '#D6EAF2'; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const y0 = k.y + ((t * 40 + i * k.h / 9) % k.h), x0 = k.x + k.w + 8.5;
          ctx.globalAlpha = w * 0.55; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + 6 + hash(i, 11) * 8); ctx.stroke();
        }
        for (let i = 0; i < 6; i++) { const x0 = k.x + 20 + i * (k.w - 40) / 5, p = (t * 1.3 + hash(i, 12)) % 1, y0 = k.y + k.h + 10; ctx.globalAlpha = w * 0.5 * (1 - p); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + p * 10, y0 + 4 + p * 14); ctx.stroke(); }
        ctx.restore();
      }
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.24; blit(ctx, P.dapple, -W * 0.08 + Math.sin(t * 0.6) * 3, -H * 0.04 + Math.sin(t * 0.43) * 2); ctx.restore();
    },
  };

  root.ChhaapScenes.bhatti = bhatti;
  root.ChhaapScenes.vat = vat;
  root.ChhaapScenes.wash = wash;
  /** Optional: build the cached plates for the named scenes ahead of time (e.g. behind a title card). */
  root.ChhaapScenes.prewarm = (names, W, H) => {
    const c = Art.makeCanvas(1, 1).getContext('2d');
    for (const n of names) { const s = root.ChhaapScenes[n]; if (n === 'courtyard') s(c, W, H, 0); else if (s && s.back) { s.back(c, W, H, 0, {}); s.front(c, W, H, 0, {}); } }
  };
  root.ChhaapScenes._p = { lowerLayer, bathLayer, bubbles, steam, glow, puff, hash };
})(typeof self !== 'undefined' ? self : this);
