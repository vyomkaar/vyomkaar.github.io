/* Chhaap · orders from the mohalla, one a day after the story: the same order for everyone on the same date,
 * from a seeded customer and pattern, with a plain-text result to copy. */
(function () {
  'use strict';
  const { U } = CH;
  const T = () => window.CH_SCRIPT;
  const EPOCH = Date.UTC(2026, 11, 1); // the first daily order

  const Daily = CH.Daily = {
    dayId(d = new Date()) { return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1; },
    order(day) {
      const K = CH.OrderKit, r = U.rng(day * 2654435761 >>> 0), pick = a => a[Math.floor(r() * a.length)], O = window.CH_ORDERS;
      const [who, need] = pick(T().daily.customers), kind = /blue/i.test(need) ? 'indigo' : pick(['black', 'black', 'red', 'indigo', 'tiles']);
      let o;
      if (kind === 'black') {
        const motif = pick(['buti', 'keri', 'gainda', 'kamal', 'buta']), aspect = pick([1, 2 / 3]), size = 210, pts = K.grid(aspect, 2, aspect === 1 ? 2 : 3, 0.28, aspect === 1 ? 0.28 : 0.19);
        o = { cloth: { aspect, ground: 'harda' }, trays: ['syahi'], blocks: [K.blk(motif, motif, 'solid', size, 0, motif)], slots: K.slots(pts, { motif, part: 'solid', paste: 'syahi', size }), par: pts.length, process: [], tipOf: 1 };
      } else if (kind === 'red') {
        const motif = pick(['gainda', 'kamal']), size = 250, pts = K.grid(1, 2, 2, 0.28, 0.28);
        o = { cloth: { aspect: 1, ground: 'harda' }, trays: ['syahi', 'begar'], blocks: [K.blk('r', motif, 'rekh', size, 0, motif + ' rekh'), K.blk('d', motif, 'datta', size, 1, motif + ' datta')],
          slots: K.slots(pts, { motif, part: 'rekh', paste: 'syahi', size }).concat(K.slots(pts, { motif, part: 'datta', paste: 'begar', size })), par: 8, process: ['boil'], target: { boil: 1 }, rule: 'datta-after-rekh', tipOf: 4 };
      } else if (kind === 'indigo') {
        const motif = pick(['kamal', 'patti', 'buta', 'buti']), size = 220, pts = K.grid(2 / 3, 2, 3, 0.28, 0.19), dips = 2 + Math.floor(r() * 2);
        o = { cloth: { aspect: 2 / 3, ground: 'cream' }, trays: ['dabu'], blocks: [K.blk(motif, motif, 'solid', size, 0, motif)], slots: K.slots(pts, { motif, part: 'solid', paste: 'dabu', size }),
          par: 6, process: ['sawdust', 'vat', 'wash', 'bleach'], target: { dips: new Array(dips).fill(1) }, dipPar: dips, tipOf: 7 };
      } else {
        const s = 200, cols = 3, rows = pick([3, 4]);
        o = { cloth: { aspect: rows === 3 ? 1 : 2 / 3, ground: 'harda' }, trays: ['syahi'], blocks: [K.blk('jaali', 'jaali', 'solid', s, 0, 'Jaali', { tile: true })],
          slots: K.slots(K.tiles(500, rows === 3 ? 500 : 750, cols, rows, s), { motif: 'jaali', part: 'solid', paste: 'syahi', size: s }), par: cols * rows, process: [], tipOf: 2 };
      }
      const tip = T().orders[o.tipOf];
      return Object.assign(o, { n: 'daily', daily: true, day, key: 'daily', kicker: T().daily.title + ' #' + day, title: need,
        text: { forWhom: 'from ' + who, note: need, tipBy: tip.tipBy, tip: tip.tip } });
    },
    text(res, day) {
      const m = b => (b ? '◆' : '◇'), [a, b, c] = res.seals;
      return T().daily.share.replace('{n}', day).replace('{m}', m(a)).replace('{c}', m(b)).replace('{t}', m(c));
    },
    shareRow(res) {
      const UI = CH.UI, day = CH.Flow.order.day, line = this.text(res, day), link = location.origin + location.pathname;
      const box = UI.el('div', 'share'), pre = UI.el('div', 'sharetext', line); box.appendChild(pre);
      const b = UI.button(T().daily.copy, 'ghost', () => {
        const done = () => { b.textContent = T().daily.copied; };
        try { navigator.clipboard.writeText(line + '\n' + link).then(done, () => this.select(pre)); } catch (e) { this.select(pre); }
      });
      box.appendChild(b); return box;
    },
    select(node) { try { const r = document.createRange(); r.selectNodeContents(node); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* nothing to select */ } },
  };
})();
