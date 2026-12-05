/* Chhaap — the cloth line. The best cloth you made for each story order is kept (as its prints, not as
 * pixels), hung on the line in the courtyard, and laid out full size when you tap it in the courtyard menu. */
(function () {
  'use strict';
  const { U, App } = CH, T = () => window.CH_SCRIPT, D = () => CH.save.data;
  const KEEP = ['motif', 'part', 'paste', 'x', 'y', 'rot', 'size', 'alpha', 'mottle', 'speckle', 'halo', 'ghost', 'pale', 'seed', 'clog', 'smear', 'bleed', 'sawdust', 'cracked', 'dipsBefore', 'round', 'pre', 'spot'];
  const r3 = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;

  CH.Line = {
    imgs: new Map(),
    /** Keep this cloth if it is the best yet for its order. */
    keep(order, cloth, res) {
      if (!order || order.daily || !order.n || (order.free && !order.carve)) return;
      const d = D(); d.line = d.line || {}; const old = d.line[order.n];
      const count = res && !res.free ? res.count : 3;
      if (old && old.count > count) return;
      const prints = cloth.prints.map(p => { const o = {}; for (const k of KEEP) if (p[k] != null && p[k] !== false) o[k] = typeof p[k] === 'object' ? JSON.parse(JSON.stringify(p[k])) : r3(p[k]); return o; });
      d.line[order.n] = { n: order.n, count, prints, boil: cloth.boil || 0, dips: (cloth.dips || []).slice(), tone: cloth.tone || null, v: Date.now() % 1e9 };
      this.imgs.delete(order.n);
    },
    /** A finished cloth rebuilt from what was kept. */
    cloth(n) {
      const e = D().line && D().line[n], o = window.CH_ORDERS[n]; if (!e || !o) return null;
      const c = new CH.Cloth(o);
      for (const p of e.prints) c.add(Object.assign({}, p)).time = -99;
      c.boil = e.boil; c.dips = e.dips.slice(); c.oxid = 1; c.washDone = true; c.tone = e.tone; c.chalk = null; c.dropCache && c.dropCache();
      return c;
    },
    /** The cloths to hang, newest order first, as images for the courtyard (up to four). */
    hang() {
      const d = D().line || {}, ns = Object.keys(d).map(Number).sort((a, b) => b - a).slice(0, 4);
      return ns.map(n => {
        const key = n + ':' + d[n].v; let im = this.imgs.get(n);
        if (!im || im.key !== key) { const c = this.cloth(n); if (!c) return null; const w = 160; im = { key, cv: c.compose(w, { final: true }), aspect: c.aspect }; this.imgs.set(n, im); }
        return im;
      }).filter(Boolean);
    },
    /** The row of kept cloths in the courtyard menu; a tap lays one out full size. */
    shelf() {
      const UI = CH.UI, d = D().line || {}, ns = Object.keys(d).map(Number).sort((a, b) => a - b), L = T().line;
      const box = UI.el('div', 'shelf');
      box.appendChild(UI.el('div', 'shelfhead', L.title + (CH.Flow.pile && CH.Flow.pile.length ? '  ·  ' + L.pile.replace('{n}', CH.Flow.pile.length) : '')));
      const row = UI.el('div', 'shelfrow');
      if (!ns.length) row.appendChild(UI.el('span', 'shelfnone', L.none));
      for (const n of ns) {
        const c = this.cloth(n); if (!c) continue; const th = UI.clothThumb(c, 40), b = UI.el('button', 'shelfitem'); b.appendChild(th);
        b.title = window.CH_ORDERS[n].title; b.onclick = () => this.view(n); row.appendChild(b);
      }
      box.appendChild(row); return box;
    },
    view(n) {
      const UI = CH.UI, c = this.cloth(n), o = window.CH_ORDERS[n], e = D().line[n]; if (!c) return;
      UI.clear(); UI.panel.className = 'slipwrap';
      const s = UI.el('div', 'slip order lineview'); s.appendChild(UI.el('div', 'kicker', 'Order ' + n)); s.appendChild(UI.el('h2', null, o.title));
      const fw = Math.min(300, App.GW - 70), th = UI.clothThumb(c, c.aspect < 0.75 ? fw * 0.72 : fw); th.classList.add('big'); s.appendChild(th);
      if (!o.free) s.appendChild(UI.el('div', 'seals-need', [0, 1, 2].map(i => (i < e.count ? '◆' : '◇')).join(' ')));
      s.appendChild(UI.button(T().ui.back, 'ghost', () => CH.Meta.hub())); UI.panel.appendChild(s); CH.sfx('ui', 'paper');
    },
  };
})();
