/* Chhaap · the twelve orders (data only). Cloth units: 1000 wide, height = 1000 / aspect.
 * Each slot is one print the target expects: { x, y, rot, motif, part, paste, size, round?, dipsBefore? }.
 * Tile blocks (tile: true) join edge to edge at exactly their size; the engine magnets them to neighbours. */
(function () {
  'use strict';
  const Q = Math.PI / 2;
  /** Grid of print positions: cols × rows, centred, with margins as a fraction of the cloth. */
  function grid(aspect, cols, rows, mx, my) {
    const W = 1000, H = 1000 / aspect, out = [];
    const x0 = W * mx, x1 = W * (1 - mx), y0 = H * my, y1 = H * (1 - my);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      out.push({ x: cols === 1 ? W / 2 : x0 + (x1 - x0) * c / (cols - 1), y: rows === 1 ? H / 2 : y0 + (y1 - y0) * r / (rows - 1) });
    }
    return out;
  }
  const slots = (pts, o) => pts.map(p => Object.assign({ x: p.x, y: p.y, rot: p.rot || 0 }, o));
  const blk = (id, motif, part, size, tray, name, more) => Object.assign({ id, motif, part, size, tray, name }, more);
  /** A border of corner blocks and bel tiles of side s around a W×H cloth (rot: 0 top, π/2 right, π bottom, 3π/2 left). */
  function border(W, H, s, motif, paste) {
    const h = s / 2, out = [], put = (x, y, rot, m) => out.push({ x, y, rot, motif: m, part: 'solid', paste, size: s });
    put(h, h, 0, 'kono'); put(W - h, h, Q, 'kono'); put(W - h, H - h, 2 * Q, 'kono'); put(h, H - h, 3 * Q, 'kono');
    for (let x = h + s; x < W - h - 1; x += s) { put(x, h, 0, motif); put(x, H - h, 2 * Q, motif); }
    for (let y = h + s; y < H - h - 1; y += s) { put(W - h, y, Q, motif); put(h, y, 3 * Q, motif); }
    return out;
  }
  /** cols × rows of tiles of side s, edge to edge, centred on (cx, cy). */
  function tiles(cx, cy, cols, rows, s) {
    const out = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: cx + (c - (cols - 1) / 2) * s, y: cy + (r - (rows - 1) / 2) * s });
    return out;
  }

  const O = {};
  O[1] = (() => {
    const pts = grid(1, 2, 3, 0.3, 0.2), size = 230;
    return { n: 1, day: 1, key: 'o1', title: 'Practice rumal', cloth: { aspect: 1, ground: 'harda' }, trays: ['syahi'],
      blocks: [blk('buti', 'buti', 'solid', size, 0, 'Buti')],
      slots: slots(pts, { motif: 'buti', part: 'solid', paste: 'syahi', size }), par: 6, process: [], assist: true, tutorial: true };
  })();
  O[2] = (() => {
    const s = 200;
    return { n: 2, day: 1, key: 'o2', title: 'Napkins for the feast', cloth: { aspect: 1, ground: 'harda' }, trays: ['syahi'],
      blocks: [blk('jaali', 'jaali', 'solid', s, 0, 'Jaali', { tile: true })],
      slots: slots(tiles(500, 500, 3, 4, s), { motif: 'jaali', part: 'solid', paste: 'syahi', size: s }), par: 12, process: [], joins: true };
  })();
  O[3] = (() => {
    const s = 225, pts = [], pallu = [];
    [420, 750, 1080].forEach((y, r) => { const xs = r % 2 ? [300, 500, 700] : [200, 400, 600, 800]; for (const x of xs) pts.push({ x, y, rot: r % 2 ? 2 * Q : 0 }); });
    for (const x of [125, 375, 625, 875]) { pallu.push({ x, y: 125, rot: 0 }); pallu.push({ x, y: 1375, rot: 2 * Q }); } // the pallu: a band of waves at each end, facing in
    return { n: 3, day: 1, key: 'o3', title: 'Bua’s dupatta', cloth: { aspect: 2 / 3, ground: 'harda' }, trays: ['syahi'],
      blocks: [blk('keri', 'keri', 'solid', s, 0, 'Keri'), blk('leher', 'leher', 'solid', 250, 0, 'Leher', { tile: true })],
      slots: slots(pts, { motif: 'keri', part: 'solid', paste: 'syahi', size: s }).concat(slots(pallu, { motif: 'leher', part: 'solid', paste: 'syahi', size: 250 })), par: 19, process: [], rotate: true };
  })();
  O[4] = (() => {
    const pts = grid(2 / 3, 2, 3, 0.28, 0.19), size = 250;
    return { n: 4, day: 2, key: 'o4', title: 'Safas for the groom’s family', cloth: { aspect: 2 / 3, ground: 'harda' }, trays: ['syahi', 'begar'],
      blocks: [blk('gainda-rekh', 'gainda', 'rekh', size, 0, 'Gainda rekh'), blk('gainda-datta', 'gainda', 'datta', size, 1, 'Gainda datta')],
      slots: slots(pts, { motif: 'gainda', part: 'rekh', paste: 'syahi', size }).concat(slots(pts, { motif: 'gainda', part: 'datta', paste: 'begar', size })),
      par: 12, process: ['boil'], target: { boil: 1 }, rule: 'datta-after-rekh' };
  })();
  O[5] = (() => {
    const s = 200, butis = [[350, 350], [650, 350], [500, 500], [350, 650], [650, 650]].map(([x, y]) => ({ x, y }));
    return { n: 5, day: 2, key: 'o5', title: 'Angochhas for the uncles', cloth: { aspect: 1, ground: 'harda' }, trays: ['syahi', 'begar'],
      blocks: [blk('kono', 'kono', 'solid', s, 0, 'Kono', { tile: true }), blk('bel', 'bel', 'solid', s, 0, 'Neem bel', { tile: true }), blk('buti', 'buti', 'solid', 180, 1, 'Buti')],
      slots: border(1000, 1000, s, 'bel', 'syahi').concat(slots(butis, { motif: 'buti', part: 'solid', paste: 'begar', size: 180 })),
      par: 21, process: ['boil'], target: { boil: 1 }, rotate: true, rule: 'corners-first' };
  })();
  O[6] = (() => {
    const k = [[300, 300], [700, 300], [300, 700], [700, 700]].map(([x, y]) => ({ x, y })), b = [[500, 500], [500, 300], [300, 500], [700, 500], [500, 700]].map(([x, y]) => ({ x, y }));
    return { n: 6, day: 2, key: 'o6', title: 'Gift cloth for the in-laws', cloth: { aspect: 1, ground: 'harda' }, trays: ['syahi', 'begar', 'iron'],
      blocks: [blk('kamal-rekh', 'kamal', 'rekh', 300, 0, 'Kamal rekh'), blk('kamal-datta', 'kamal', 'datta', 300, 1, 'Kamal datta'), blk('buti', 'buti', 'solid', 150, 2, 'Buti')],
      slots: slots(k, { motif: 'kamal', part: 'rekh', paste: 'syahi', size: 300 }).concat(slots(k, { motif: 'kamal', part: 'datta', paste: 'begar', size: 300 }), slots(b, { motif: 'buti', part: 'solid', paste: 'iron', size: 150 })),
      par: 13, process: ['boil'], target: { boil: 1 }, rule: 'datta-after-rekh' };
  })();
  O[7] = (() => {
    const pts = grid(2 / 3, 2, 3, 0.3, 0.27), size = 240, edge = [];
    for (const x of [125, 375, 625, 875]) { edge.push({ x, y: 125, rot: 0 }); edge.push({ x, y: 1375, rot: 2 * Q }); } // a kangura border across each end
    return { n: 7, day: 3, key: 'o7', title: 'Quilt cover', cloth: { aspect: 2 / 3, ground: 'cream' }, trays: ['dabu'],
      blocks: [blk('kamal', 'kamal', 'solid', size, 0, 'Kamal'), blk('kangura', 'kangura', 'solid', 250, 0, 'Kangura', { tile: true })],
      slots: slots(pts, { motif: 'kamal', part: 'solid', paste: 'dabu', size }).concat(slots(edge, { motif: 'kangura', part: 'solid', paste: 'dabu', size: 250 })), par: 14, process: ['sawdust', 'vat', 'wash'], target: { dips: [1, 1] }, dipPar: 2, rotate: true };
  })();
  O[8] = (() => {
    const pts = grid(2 / 3, 2, 4, 0.3, 0.14), size = 200;
    return { n: 8, day: 3, key: 'o8', title: 'Kurtas for the cousins', cloth: { aspect: 2 / 3, ground: 'harda', halves: ['Bablu', 'Tinku'] }, trays: ['dabu'],
      blocks: [blk('patti', 'patti', 'solid', size, 0, 'Patti')],
      slots: slots(pts, { motif: 'patti', part: 'solid', paste: 'dabu', size }), par: 8, process: ['sawdust', 'vat', 'wash'], target: { dips: [1, 1, 0.5] }, dipPar: 3 };
  })();
  O[9] = (() => {
    const butas = [[300, 300], [700, 300], [300, 700], [700, 700]].map(([x, y]) => ({ x, y })), lh = [];
    for (const x of [125, 375, 625, 875]) { lh.push({ x, y: 125, rot: 0 }); lh.push({ x, y: 875, rot: 2 * Q }); }
    return { n: 9, day: 3, key: 'o9', title: 'The couple’s bedcover', cloth: { aspect: 1, ground: 'cream' }, trays: ['dabu'],
      blocks: [blk('buta', 'buta', 'solid', 300, 0, 'Buta', { round: 1 }), blk('leher', 'leher', 'solid', 250, 0, 'Leher', { tile: true, round: 2 }), blk('kamal', 'kamal', 'solid', 260, 0, 'Kamal', { round: 2 })],
      slots: slots(butas, { motif: 'buta', part: 'solid', paste: 'dabu', size: 300, round: 1, dipsBefore: 0 })
        .concat(slots(lh, { motif: 'leher', part: 'solid', paste: 'dabu', size: 250, round: 2, dipsBefore: 1 }), slots([{ x: 500, y: 500 }], { motif: 'kamal', part: 'solid', paste: 'dabu', size: 260, round: 2, dipsBefore: 1 })),
      par: 13, process: ['sawdust', 'vat', 'sun', 'print2', 'sawdust', 'vat', 'wash', 'bleach'], target: { dips: [1, 1, 1] }, dipPar: 3, rotate: true };
  })();
  O[10] = (() => {
    const xs = [250, 500, 750], ys = [200, 475, 750, 1025, 1300], field = [], gaps = [];
    for (const y of ys) for (const x of xs) field.push({ x, y });
    for (let r = 0; r < 4; r++) for (const x of [375, 625]) gaps.push({ x, y: (ys[r] + ys[r + 1]) / 2 });
    const pre = slots(field, { motif: 'buti', part: 'solid', paste: 'syahi', size: 170 });
    const smudges = [gaps[0], gaps[3], gaps[4], gaps[7]].map((g, i) => ({ x: g.x + [-14, 10, 8, -12][i], y: g.y + [6, -10, 12, -6][i], rot: [0.5, -0.8, 2.1, 1.2][i], motif: 'buti', part: 'solid', paste: 'syahi', size: 150, smear: [[34, 20], [-28, 30], [30, -24], [-36, -14]][i] }));
    return { n: 10, day: 4, key: 'o10', title: 'The jajam, rescued', cloth: { aspect: 2 / 3, ground: 'cream' }, trays: ['syahi', 'begar'],
      blocks: [blk('gainda', 'gainda', 'solid', 200, 0, 'Gainda'), blk('buti', 'buti', 'solid', 170, 0, 'Buti')],
      pre: pre.concat(smudges), gaps,
      slots: pre.concat(slots(gaps, { motif: 'gainda', part: 'solid', paste: 'syahi', size: 200 })), par: 8, process: [], rescue: true, overdye: true };
  })();
  O[11] = (() => {
    const W = 1000, H = 1400, s = 200, pallu = [];
    for (const x of [300, 500, 700]) { pallu.push({ x, y: 300, rot: 0 }); pallu.push({ x, y: 1100, rot: 2 * Q }); }
    return { n: 11, day: 4, key: 'o11', title: 'The jajam, finished', cloth: { aspect: W / H, ground: 'cream' }, trays: ['syahi', 'begar'],
      blocks: [blk('kono', 'kono', 'solid', s, 0, 'Kono', { tile: true }), blk('bel', 'bel', 'solid', s, 0, 'Neem bel', { tile: true }),
        blk('kangura', 'kangura', 'solid', s, 1, 'Kangura', { tile: true }), blk('jaali', 'jaali', 'solid', 150, 0, 'Jaali', { tile: true })],
      slots: border(W, H, s, 'bel', 'syahi').concat(slots(pallu, { motif: 'kangura', part: 'solid', paste: 'begar', size: s }), slots(tiles(500, 700, 4, 4, 150), { motif: 'jaali', part: 'solid', paste: 'syahi', size: 150 })),
      par: 42, process: ['boil'], target: { boil: 1 }, rotate: true, rhythm: true };
  })();
  O[12] = { n: 12, day: 4, key: 'o12', title: 'Kesar’s odhni', cloth: { aspect: 0.625, ground: 'cream', areas: true }, trays: ['syahi', 'begar'],
    blocks: [blk('mine', 'mine', 'solid', 220, 0, 'Your block'), blk('buti', 'buti', 'solid', 150, 0, 'Buti'), blk('bel', 'bel', 'solid', 125, 0, 'Neem bel', { tile: true }), blk('kangura', 'kangura', 'solid', 125, 1, 'Kangura', { tile: true })],
    slots: [], par: 0, process: [], free: true, carve: true, rotate: true };

  window.CH_ORDERS = O;
  CH.OrderKit = { grid, slots, blk, border, tiles };
})();
