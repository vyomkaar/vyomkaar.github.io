/* CHHAAP · motifs-more.js — the rest of the block chest and three more portraits.
 * Load after scenes-process.js. Registers into ChhaapArt.motifs (same MOTIF CONVENTION as art.js: one path of
 * closed sub-paths, solids clockwise, holes anticlockwise, ONE ctx.fill(), nonzero; no strokes, no composite ops).
 *  · Single blocks (patti, buta, phool) fit within radius 0.5 and are printed at 0.86 × block size.
 *  · TILE blocks (bel, kono, leher, kangura, chaupad, jaali) fill the unit square [-0.5,0.5]² and are printed at
 *    exactly 1.0 × block size and 1.0 spacing. Every line that leaves an edge comes back in through the opposite
 *    edge at the same height and angle, and anything touching an edge overshoots it by E, so two neighbours
 *    overlap by a hair instead of leaving an anti-aliased seam. Art.tileMotifs lists them.
 *  · bel and leher run along x with their spine on y = 0 at both ends; +y is the cloth's inner side.
 *    Borders go clockwise (rot 0 top, π/2 right, π bottom, 3π/2 left), so the creeper grows round the cloth.
 *  · kono at rot 0 is the top-left corner: the bel leaves it through the middle of its right edge (y = 0) and
 *    the left edge's bel comes into it through the middle of its bottom edge (x = 0). */
(function (root) {
  'use strict';
  const Art = root.ChhaapArt; if (!Art) return;
  const { C, TAU, poly, disc, polar, ribbon, bez, leafPath, mix } = Art, M = Art.motifs;
  const E = 0.006, Q = 0.5 + E, PI = Math.PI;

  // ---------- small path builders (all fill-only, winding handled by poly)
  const rect = (c, x0, y0, x1, y1, hole) => poly(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], hole);
  const along = (fn, a, b, n) => { const p = []; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; p.push([x, fn(x)]); } return p; };
  /** Lens / teardrop along angle ang from (x,y): length L, half-width w; k > 1 pushes the fat end toward the base. */
  function lens(c, x, y, ang, L, w, hole, k = 1) {
    const ca = Math.cos(ang), sa = Math.sin(ang), A = [], B = [];
    for (let i = 0; i <= 14; i++) { const s = i / 14, ww = w * Math.pow(Math.sin(PI * Math.pow(s, k)), 0.85), lx = s * L;
      A.push([x + lx * ca + ww * sa, y + lx * sa - ww * ca]); B.push([x + lx * ca - ww * sa, y + lx * sa + ww * ca]); }
    poly(c, A.concat(B.reverse()), hole);
  }
  /** Serrated neem leaflet from (x,y) along ang: length L, half-width w, bend, n teeth leaning toward the tip. */
  function neemLeaf(c, x, y, ang, L, w, bend = 0.08, n = 6) {
    const ca = Math.cos(ang), sa = Math.sin(ang), P = (s, off) => { const lx = s * L, ly = bend * Math.sin(PI * s) * L + off; return [x + lx * ca - ly * sa, y + lx * sa + ly * ca]; };
    const wd = s => w * Math.pow(Math.sin(PI * Math.min(1, s * 1.06)), 0.7) * (1 - 0.25 * s), A = [P(0, 0)], B = [];
    for (let j = 0; j < n; j++) { const s0 = (j + 0.15) / n, s1 = (j + 0.85) / n; A.push(P(s0, -wd(s0) * 0.72), P(s1, -wd(s1))); B.push(P(s0, wd(s0) * 0.72), P(s1, wd(s1))); }
    A.push(P(1, 0)); poly(c, A.concat(B.reverse()));
  }
  /** Quarter disc at tile corner (cx,cy) = (±0.5,±0.5), radius r, the part inside the tile (plus the overshoot). */
  function quarter(c, cx, cy, r) {
    const sx = -Math.sign(cx), sy = -Math.sign(cy), p = [[cx - sx * E, cy - sy * E]];
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; p.push([cx + sx * Math.cos(a) * r, cy + sy * Math.sin(a) * r]); }
    p.push([cx - sx * E, cy + sy * r]); poly(c, p);
  }

  // ---------- single blocks
  /** Patti: one leaf, lower-left stem to upper-right tip, with a carved midrib and five pairs of veins. */
  M.patti = function (c) { c.beginPath();
    const b = [-0.25, 0.25], L = 0.8, a = -PI / 4, ca = Math.cos(a), sa = Math.sin(a), W = 0.19;
    const P = (s, off) => { const lx = s * L, ly = 0.06 * Math.sin(PI * s) + off; return [b[0] + lx * ca - ly * sa, b[1] + lx * sa + ly * ca]; };
    const w = s => W * Math.pow(Math.sin(PI * Math.pow(s, 0.8)), 0.9) * (1 - 0.12 * s), A = [], B = [];
    for (let i = 0; i <= 40; i++) { const s = i / 40; A.push(P(s, -w(s))); B.push(P(s, w(s))); }
    poly(c, A.concat(B.reverse()));
    ribbon(c, bez(P(0, 0), [-0.29, 0.3], [-0.31, 0.33], [-0.345, 0.335], 8), 0.022, 0.015);
    const mid = []; for (let i = 0; i <= 20; i++) mid.push(P(0.05 + i / 20 * 0.84, 0)); ribbon(c, mid, 0.015, 0.004, true);
    for (let k = 0; k < 5; k++) for (const sg of [-1, 1]) { const s0 = 0.14 + k * 0.145, s1 = s0 + 0.13, v = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8, s = s0 + (s1 - s0) * u; v.push(P(s, sg * (0.032 + (w(s) * 0.74 - 0.032) * Math.pow(u, 0.8)))); }
      ribbon(c, v, 0.011, 0.003, true); }
    c.fill(); };
  /** Buta: the big sprig. A flower seen from the side (three petals, two curling under) on a calyx, four broad leaves, a mound. */
  M.buta = function (c) { c.beginPath();
    const cp = []; for (let i = 0; i <= 24; i++) { const s = i / 24, ww = 0.088 * Math.pow(Math.sin(PI * Math.min(1, s * 1.02)), 0.7) * (1 - 0.2 * s); cp.push([ww, -0.135 - s * 0.335]); }
    poly(c, cp.concat(cp.slice().reverse().map(([x, y]) => [-x, y])));
    ribbon(c, along(y => 0.006 * Math.sin(y * 30), -0.16, -0.4, 12).map(([y, x]) => [x, y]), 0.013, 0.004, true);
    for (const s of [-1, 1]) { leafPath(c, s * 0.035, -0.13, -PI / 2 + s * 0.78, 0.29, 0.085, s * 0.22);
      leafPath(c, s * 0.06, -0.105, -PI / 2 + s * 1.42, 0.2, 0.058, s * 0.3, false); }
    poly(c, [[-0.105, -0.118], [-0.06, -0.1], [0, -0.112], [0.06, -0.1], [0.105, -0.118], [0.075, -0.04], [0.03, -0.005], [-0.03, -0.005], [-0.075, -0.04]]);
    ribbon(c, bez([0, -0.01], [0.06, 0.1], [-0.05, 0.25], [0, 0.39], 20), 0.026, 0.034);
    leafPath(c, 0.01, 0.1, -0.25, 0.32, 0.092, 0.14); leafPath(c, -0.01, 0.13, PI + 0.25, 0.32, 0.092, -0.14);
    leafPath(c, 0.0, 0.27, 0.12, 0.27, 0.078, -0.12); leafPath(c, 0.0, 0.29, PI - 0.12, 0.27, 0.078, 0.12);
    const mound = []; for (let i = 0; i <= 20; i++) { const u = i / 20 * 2 - 1; mound.push([u * 0.21, 0.428 - 0.07 * (1 - u * u)]); } mound.push([0.21, 0.432], [-0.21, 0.432]); poly(c, mound);
    for (const x of [-0.085, 0.085]) poly(c, [[x, 0.385], [x + 0.016, 0.405], [x, 0.42], [x - 0.016, 0.405]], true);
    c.fill(); };
  /** Phool: six heart-tipped petals, each with a carved drop; slim sepals between; a seeded centre. */
  M.phool = function (c) { c.beginPath();
    const n = 6, r0 = 0.15, A = 0.31, ph = -PI / 2;
    polar(c, t => { let u = ((t - ph) / (TAU / n)) % 1; u = ((u + 1.5) % 1) - 0.5; const v = u / 0.41;
      return Math.abs(v) >= 1 ? r0 : r0 + A * Math.sqrt(1 - v * v) - 0.045 * Math.exp(-(v / 0.16) * (v / 0.16)); }, false, 720);
    for (let k = 0; k < n; k++) { const a = ph + k * TAU / n, b = a + PI / n;
      lens(c, Math.cos(a) * 0.19, Math.sin(a) * 0.19, a, 0.17, 0.034, true, 1.25); lens(c, Math.cos(b) * 0.205, Math.sin(b) * 0.205, b, 0.2, 0.021, false); }
    disc(c, 0, 0, 0.12, true); disc(c, 0, 0, 0.088); disc(c, 0, 0, 0.018, true);
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6; disc(c, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0.015, true); }
    c.fill(); };

  // ---------- tile blocks
  /** The creeper's spine: zero height and zero slope at x = ±0.5 (a flat, seamless join), S-curve between. */
  const belY = x => 0.075 * (Math.sin(TAU * x) + 0.5 * Math.sin(2 * TAU * x));
  /** Neem-patti ki bel: serrated neem leaves leaning the way the creeper grows, small leaflets, a nimboli cluster. */
  M.bel = function (c) { c.beginPath();
    ribbon(c, along(belY, -Q, Q, 50), 0.024);
    neemLeaf(c, -0.32, belY(-0.32), -0.85, 0.37, 0.078, -0.07); neemLeaf(c, 0.12, belY(0.12), 0.85, 0.37, 0.078, 0.07);
    neemLeaf(c, 0.3, belY(0.3), -1.15, 0.2, 0.046, -0.05, 4); neemLeaf(c, -0.15, belY(-0.15), 1.15, 0.2, 0.046, 0.05, 4);
    for (const [x, y, r] of [[-0.44, 0.105, 0.03], [-0.385, 0.15, 0.027], [-0.45, 0.19, 0.024]]) { ribbon(c, [[-0.42, 0.01], [(x - 0.42) / 2, (y + 0.01) / 2 - 0.01], [x, y]], 0.008); c.moveTo(x + r * 0.8, y); c.ellipse(x, y, r * 0.8, r, 0, 0, TAU); c.closePath(); }
    c.fill(); };
  /** Kono: the corner medallion where two bels meet. An eight-petal rosette; the stems leave it through the
   *  middle of the right and bottom edges; a fan of neem leaves points into the cloth's corner; one leaf inward. */
  M.kono = function (c) { c.beginPath();
    polar(c, t => 0.142 + 0.072 * Math.pow(Math.abs(Math.cos(4 * t)), 0.6), false, 480);
    for (let k = 0; k < 8; k++) { const a = k * PI / 4; disc(c, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.017, true); }
    disc(c, 0, 0, 0.102, true); disc(c, 0, 0, 0.074); disc(c, 0, 0, 0.028, true);
    for (let k = 0; k < 8; k++) { const a = k * PI / 4; disc(c, Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0.008); }
    ribbon(c, [[0.2, 0], [0.3, 0], [Q, 0]], 0.024); ribbon(c, [[0, 0.2], [0, 0.3], [0, Q]], 0.024);
    for (const sw of [false, true]) { const f = (x, y) => sw ? [y, x] : [x, y], aa = a => sw ? PI / 2 - a : a;
      neemLeaf(c, ...f(0.3, 0), aa(-1.05), 0.26, 0.06, sw ? 0.06 : -0.06, 5); neemLeaf(c, ...f(0.36, 0), aa(0.95), 0.15, 0.042, sw ? -0.05 : 0.05, 4); }
    const o = -3 * PI / 4, r = 0.2;
    neemLeaf(c, Math.cos(o) * r, Math.sin(o) * r, o, 0.29, 0.07, 0, 6);
    for (const d of [-0.62, 0.62]) neemLeaf(c, Math.cos(o + d * 0.35) * r, Math.sin(o + d * 0.35) * r, o + d, 0.22, 0.052, d > 0 ? 0.06 : -0.06, 5);
    neemLeaf(c, Math.cos(PI / 4) * r, Math.sin(PI / 4) * r, PI / 4, 0.24, 0.062, 0, 5);
    for (const [x, y] of [[0.35, 0.165], [0.165, 0.35]]) { c.moveTo(x + 0.025, y); c.ellipse(x, y, 0.025, 0.025, 0, 0, TAU); c.closePath(); }
    c.fill(); };
  /** Leher: a running wave whose crest curls forward into a loop, a second swell below, a ripple line, spray. */
  M.leher = function (c) { c.beginPath();
    const bx = 0.3, hy = 0.4, k = 0.35, wv = [], d = 0.016;
    for (let i = 0; i <= 160; i++) { const th = -PI - d + (TAU + 2 * d) * i / 160, x = th / TAU - bx * Math.sin(th), y = -hy * (1 + Math.cos(th)) / 2; wv.push([x - k * y, y]); }
    ribbon(c, wv, 0.042);
    ribbon(c, along(x => 0.135 + 0.045 * Math.sin(TAU * x), -Q, Q, 40), 0.02);
    ribbon(c, along(x => 0.31 + 0.03 * Math.sin(2 * TAU * x), -Q, Q, 50), 0.022);
    for (const [x, y, r] of [[0.31, -0.3, 0.03], [0.4, -0.22, 0.024], [0.42, -0.37, 0.02]]) disc(c, x, y, r);
    c.fill(); };
  /** Kangura tile: two stepped merlons with a window each, on a coping band pierced by diamonds, a plinth line. */
  M.kangura = function (c) { c.beginPath();
    const st = [[0.21, 0.2], [0.21, 0.06], [0.155, 0.06], [0.155, -0.08], [0.1, -0.08], [0.1, -0.22], [0.05, -0.22], [0.05, -0.32], [0, -0.44]];
    for (const mx of [-0.25, 0.25]) { poly(c, st.map(([x, y]) => [mx + x, y]).concat(st.slice().reverse().map(([x, y]) => [mx - x, y]))); disc(c, mx, -0.005, 0.036, true); }
    rect(c, -Q, 0.185, Q, 0.345); rect(c, -Q, 0.4, Q, 0.46);
    for (const x of [-0.375, -0.125, 0.125, 0.375]) poly(c, [[x, 0.235], [x + 0.042, 0.265], [x, 0.295], [x - 0.042, 0.265]], true);
    c.fill(); };
  /** Chaupad: checks. Alternate squares carry the cross of the chaupad board (carved out, its home square left
   *  standing); the open squares carry a small diamond. Joins in x and y. */
  M.chaupad = function (c) { c.beginPath();
    const g = 0.02, aw = 0.046, al = 0.16;
    for (const [cx, cy] of [[-0.25, -0.25], [0.25, 0.25]]) {
      rect(c, cx - 0.25 + g, cy - 0.25 + g, cx + 0.25 - g, cy + 0.25 - g);
      poly(c, [[-aw, -al], [aw, -al], [aw, -aw], [al, -aw], [al, aw], [aw, aw], [aw, al], [-aw, al], [-aw, aw], [-al, aw], [-al, -aw], [-aw, -aw]].map(([x, y]) => [cx + x, cy + y]), true);
      rect(c, cx - 0.026, cy - 0.026, cx + 0.026, cy + 0.026); }
    for (const [cx, cy] of [[0.25, -0.25], [-0.25, 0.25]]) poly(c, [[cx, cy - 0.075], [cx + 0.075, cy], [cx, cy + 0.075], [cx - 0.075, cy]]);
    c.fill(); };
  /** Jaali (rebuilt for 1.0 spacing): the lattice band is centred on |x|+|y| = 0.5 and clipped to the tile, so the
   *  diagonals run straight on through every join; quarter bosses at the corners close into full ones. */
  M.jaali = function (c, part = 'rekh') { const dia = s => [[-s, 0], [0, -s], [s, 0], [0, s]]; c.beginPath();
    if (part !== 'datta') { const o = 0.52 - Q, b = 0.48;
      poly(c, [[o, -Q], [Q, -o], [Q, o], [o, Q], [-o, Q], [-Q, o], [-Q, -o], [-o, -Q]]); poly(c, dia(b), true);
      poly(c, dia(0.4)); poly(c, dia(0.36), true); }
    for (let k = 0; k < 4; k++) leafPath(c, Math.cos(k * PI / 2) * 0.02, Math.sin(k * PI / 2) * 0.02, k * PI / 2, 0.19, 0.075, 0, false);
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) quarter(c, x, y, 0.07);
    c.fill(); };

  Art.tileMotifs = new Set(['bel', 'kono', 'leher', 'kangura', 'chaupad', 'jaali']);
  const Sc = root.ChhaapScenes;
  if (Sc && Sc.motifs) for (const m of ['buta', 'patti', 'phool', 'bel', 'kono', 'leher', 'kangura', 'chaupad']) if (!Sc.motifs.includes(m)) Sc.motifs.push(m);

  // ---------- portraits: Salim-chacha (kharadi, ~65), Bablu (9) and Tinku (11). Same idiom as art.js.
  const pp = Art._pp; if (!pp) return;
  const { people, headPath, faceShade, lips, eyeInk, eyeWhite, torso } = pp;
  /** A child's head: rounder crown, shorter nose, softer chin (same eye, lip and nostril anchors as headPath). */
  function childHead(c) { c.moveTo(-10, 84); c.bezierCurveTo(-11, 72, -16, 64, -20, 57); c.bezierCurveTo(-28, 45, -25, 16, -4, 13.5);
    c.bezierCurveTo(9, 11, 18, 20, 19.4, 31); c.lineTo(19.8, 36); c.bezierCurveTo(20.8, 40, 23.4, 43.6, 24.2, 46.4);
    c.bezierCurveTo(24.6, 48.8, 22.6, 50, 21, 50.2); c.bezierCurveTo(22.2, 52, 22.4, 53, 21, 54.2);
    c.bezierCurveTo(22, 55.6, 21.4, 57.2, 19.8, 57.6); c.bezierCurveTo(19.6, 60.6, 17.6, 63.4, 13.6, 64.2);
    c.bezierCurveTo(10, 65, 9, 68, 9, 72); c.lineTo(10, 84); c.closePath();
  }
  function childShade(c) {
    c.save(); c.beginPath(); childHead(c); c.clip(); c.beginPath(); c.moveTo(18.6, 61.5); c.bezierCurveTo(11, 67.5, 1, 66, -8, 60); c.lineTo(-22, 60); c.lineTo(-22, 90); c.lineTo(22, 90); c.closePath(); c.fill(); c.restore();
    c.lineWidth = 0.9; c.beginPath(); childHead(c); c.stroke();
  }
  const ear = c => { c.moveTo(-1, 41); c.ellipse(-5, 41, 4, 6, 0.2, 0, TAU); };
  /** Wraps a layer so it draws in a child's head space (scaled k about the crown, set down by dy, tilted a). */
  const kid = (k, dx, dy, a, fn) => (c, o) => { c.save(); c.translate(dx, dy); if (a) c.rotate(a); c.scale(k, k); fn(c, o); c.restore(); };
  const kidTorso = (y0, w) => c => { c.beginPath(); c.moveTo(-46, 121); c.lineTo(-46, 110); c.bezierCurveTo(-42, y0 + 8, -24, y0 + 3, -7, y0); c.lineTo(10, y0); c.bezierCurveTo(30, y0 + 4, w, y0 + 12, 46, 112); c.lineTo(46, 121); c.closePath(); c.fill(); };
  /** One boy: skin, kurta colour, head transform, hair path builder, and a few ink details. */
  function boy(skin, kurta, k, dx, dy, a, hair, extra) {
    const H = fn => kid(k, dx, dy, a, fn), y0 = 84 * k + dy;
    return { skin, layers: [[kurta, kidTorso(y0 - 1, 40)],
      ['skin', H(c => { c.beginPath(); childHead(c); c.fill(); c.beginPath(); ear(c); c.fill(); })],
      ['shade', H(c => { childShade(c); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-4, 37.5); c.quadraticCurveTo(-1, 41, -4, 45); c.stroke(); })],
      ['lip', H(lips)], [C.cream, H(c => { c.beginPath(); pp.eyeP(c, 0.95); c.fill(); })],
      [C.syahi, H(c => { c.beginPath(); hair(c); c.fill(); eyeInk(c, 0.95); c.lineWidth = 1.3; c.beginPath(); c.moveTo(7.2, 33.6); c.quadraticCurveTo(12, 31.6, 17, 33.4); c.stroke(); })],
      [mix(kurta, C.syahi, 0.45), c => { c.lineWidth = 1.1; c.beginPath(); c.moveTo(dx + 6, y0 + 1); c.quadraticCurveTo(dx + 9, y0 + 12, dx + 8, 121); c.stroke(); c.beginPath(); for (const y of [y0 + 8, y0 + 15, y0 + 22]) { c.moveTo(dx + 10.6, y); c.arc(dx + 9.4, y, 1.2, 0, TAU); } c.fill(); if (extra) extra(c); }]] };
  }
  // Bablu: lighter green kurta (two dips over harda), a fringe, chin a touch raised.
  people.bablu = boy('#A0623E', '#86A06A', 0.86, 3, 16, -0.05, c => { c.moveTo(19.6, 29.5); c.bezierCurveTo(17, 12, 2, 8, -11, 11);
    c.bezierCurveTo(-25, 15, -29, 36, -20, 52); c.bezierCurveTo(-17, 55, -14, 55, -12, 53); c.bezierCurveTo(-13, 46, -12, 38, -9, 34.5);
    c.bezierCurveTo(-2, 27, 8, 26, 12, 28.5); c.bezierCurveTo(14, 26, 16, 29.5, 17.2, 27.8); c.bezierCurveTo(17.6, 30, 18.6, 31, 19.6, 29.5); c.closePath(); });
  // Tinku: deeper green (three dips), hair combed with a side parting, a little taller.
  people.tinku = boy('#94593A', C.green, 0.9, 2, 11, 0, c => { c.moveTo(19, 27); c.bezierCurveTo(17, 11, 2, 7, -11, 10.5);
    c.bezierCurveTo(-26, 15, -29, 37, -20, 53); c.bezierCurveTo(-17, 56, -14, 56, -12, 54); c.bezierCurveTo(-13, 46, -12, 38, -9, 34.5);
    c.bezierCurveTo(-3, 28, 6, 24.5, 19, 27); c.closePath(); }, null);
  // Wedding guests: 'guest' (a man in a safa; the wedding scene prints the player's safa over it), 'guest2' (older,
  // grey moustache) and 'guestW' (a woman in a green dotted odhni). Plain, dignified, no fixed identity.
  const safaTail = c => { c.moveTo(-28, 40); c.bezierCurveTo(-38, 50, -42, 64, -40, 80); c.lineTo(-33, 78); c.bezierCurveTo(-34, 64, -31, 52, -24, 44); c.closePath(); };
  const man = (skin, kurta, mo) => ({ skin, layers: [[kurta, c => { c.beginPath(); torso(c, 45); c.fill(); }],
    ['skin', c => { c.beginPath(); headPath(c); c.fill(); c.beginPath(); ear(c); c.fill(); }], ['shade', faceShade], ['lip', lips], eyeWhite(0.7),
    [mo, c => { c.beginPath(); c.moveTo(12.8, 49.2); c.bezierCurveTo(17, 47, 21, 47.6, 23.2, 50.4); c.bezierCurveTo(20, 51.6, 16, 51.4, 12.4, 50.8); c.closePath(); c.fill(); }],
    [C.begar, c => { c.beginPath(); pp.safa(c); safaTail(c); c.fill(); }],
    [C.syahi, c => { eyeInk(c, 0.7); c.lineWidth = 1.1; c.beginPath(); c.moveTo(7, 33); c.quadraticCurveTo(12, 31, 17.5, 33); c.stroke();
      c.save(); c.beginPath(); pp.safa(c); c.clip(); c.lineWidth = 1; c.beginPath(); for (const [y0, y1] of [[29, 38], [21, 29], [13, 20], [6, 12]]) { c.moveTo(22, y0); c.bezierCurveTo(10, y0 - 4, -12, y1 - 6, -34, y1 + 4); } c.stroke(); c.restore();
      c.lineWidth = 1; c.beginPath(); c.moveTo(-2, 84); c.lineTo(4, 96); c.lineTo(10, 84); c.stroke(); }]] });
  people.guest = man('#9C5C38', '#EDE4D3', C.syahi);
  people.guest2 = man('#8A5032', '#C9B48A', '#B8B2A6');
  people.guestW = { skin: '#A46A44', layers: people.sunita.layers.map(([col, fn]) => [col === C.indigoD ? '#4F6A48' : col === C.begar2 ? C.begar : col, fn]) };
  // Salim-chacha: white kurta, an old grey sadri with a chisel in its pocket, reading glasses, a trimmed grey beard,
  // a curl or two of sheesham shaving still on his shoulder.
  const beard = c => { c.moveTo(-2, 44.5); c.bezierCurveTo(3, 48.5, 9, 52, 13, 55); c.bezierCurveTo(15.5, 57, 17, 58.2, 19.4, 58.2);
    c.bezierCurveTo(21.6, 60, 21.4, 64.5, 19, 67.8); c.bezierCurveTo(16.5, 71, 12.5, 73.4, 8.6, 74); c.bezierCurveTo(4, 74.4, -1, 71, -5, 66);
    c.bezierCurveTo(-8, 61, -8.5, 53, -6.5, 48.5); c.closePath(); };
  const sadri = c => { c.moveTo(-50, 121); c.lineTo(-50, 105); c.bezierCurveTo(-44, 91, -30, 86, -16, 84.5); c.bezierCurveTo(-8, 96, -3, 108, -1, 121); c.closePath();
    c.moveTo(14, 121); c.bezierCurveTo(16, 104, 19, 93, 24, 85.5); c.bezierCurveTo(38, 89, 47, 96, 50, 107); c.lineTo(50, 121); c.closePath(); };
  people.salim = { skin: '#9A5E3C', layers: [['#F4EFE4', c => { c.beginPath(); torso(c, 44); c.fill(); }],
    ['#5B5A4E', c => { c.beginPath(); sadri(c); c.fill(); }],
    ['skin', c => { c.beginPath(); headPath(c); c.fill(); c.beginPath(); ear(c); c.fill(); }],
    ['shade', c => { faceShade(c); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-4, 37.5); c.quadraticCurveTo(-1, 41, -4, 45); c.moveTo(16, 43); c.quadraticCurveTo(14.6, 46, 16.6, 48.4); c.stroke(); }],
    ['lip', lips], eyeWhite(0.55),
    ['#A39F95', c => { c.beginPath(); beard(c); c.fill(); c.beginPath(); c.moveTo(12.6, 49.4); c.bezierCurveTo(16, 47.6, 20, 48, 22.6, 50.4); c.bezierCurveTo(20, 51.8, 16, 51.6, 12.4, 51); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-6, 18); c.bezierCurveTo(-18, 20, -25, 34, -21, 52); c.bezierCurveTo(-18, 56, -14, 56, -11, 53); c.bezierCurveTo(-12, 46, -11, 38, -8, 34); c.bezierCurveTo(-9, 28, -8, 22, -6, 18); c.closePath(); c.fill(); }],
    ['#D9D5CB', c => { c.lineWidth = 0.7; c.beginPath(); for (let i = 0; i < 7; i++) { const x = -3 + i * 3.2; c.moveTo(x, 50 + i * 1.6); c.quadraticCurveTo(x + 2, 58 + i, x + 1, 66 + i * 0.6); } for (let i = 0; i < 4; i++) { c.moveTo(-18 + i * 2.4, 26 + i * 3); c.quadraticCurveTo(-20 + i * 2, 38, -17 + i * 1.6, 50); } c.stroke(); }],
    [C.syahi, c => { eyeInk(c, 0.55); c.lineWidth = 1; c.beginPath(); c.moveTo(7, 32.8); c.quadraticCurveTo(12, 31, 17.4, 32.8); c.stroke();
      c.lineWidth = 0.75; c.beginPath(); c.ellipse(13.2, 37.4, 5.6, 4.3, 0, 0, TAU); c.moveTo(7.6, 36.6); c.lineTo(-2, 37.6); c.stroke();
      c.lineWidth = 1; c.beginPath(); c.moveTo(-2, 84.5); c.lineTo(2.5, 99); c.moveTo(9.5, 84.5); c.lineTo(5, 99); c.stroke();
      c.beginPath(); c.moveTo(-16, 84.5); c.bezierCurveTo(-8, 96, -3, 108, -1, 121); c.moveTo(24, 85.5); c.bezierCurveTo(19, 93, 16, 104, 14, 121); c.lineWidth = 0.8; c.stroke(); }],
    ['#3A3A32', c => { c.beginPath(); c.rect(28, 100, 13, 2.4); c.fill(); }],
    [C.sheesham, c => { c.beginPath(); c.moveTo(31, 100.5); c.lineTo(31.6, 88); c.quadraticCurveTo(33.2, 85.6, 34.8, 88); c.lineTo(35.4, 100.5); c.closePath(); c.fill(); }],
    ['#C9973F', c => { c.beginPath(); c.rect(31.3, 97.6, 3.9, 1.8); c.fill(); }],
    [C.sawdust, c => { c.lineWidth = 1.1; c.beginPath(); c.arc(-31, 90.5, 2.4, 0.4, 4.4); c.moveTo(-23.6, 87); c.arc(-25, 87.5, 1.6, -0.6, 3.2); c.moveTo(-40, 99); c.arc(-41.5, 98.6, 1.8, 0.2, 3.6); c.stroke(); }],
  ] };
})(typeof self !== 'undefined' ? self : this);
