/* Chhaap · after the story: the courtyard (hub), the block chest, the colour book, Dadosa's notes and free
 * printing; and what every finished cloth records (seals, blocks used, colours discovered). */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx;
  const T = () => window.CH_SCRIPT;
  const D = () => CH.save.data;
  const base = m => (/^mine\d*$/.test(m) ? 'mine' : m);

  /** Which entries of the colour book this cloth shows. */
  function coloursOf(order, cl) {
    const mine = cl.prints.filter(p => !p.pre), has = k => mine.some(p => p.paste === k), dips = cl.dips.length, out = [];
    if (has('syahi') && cl.groundId === 'harda') out.push('black');
    if (has('begar') && cl.boil > 0) out.push('red');
    if (dips >= 1) out.push('pale');
    if (dips >= 3) out.push('deep');
    if (dips >= 1 && cl.groundId === 'harda') out.push('green');
    if (has('dabu') && dips >= 1 && cl.washDone) out.push('white');
    if (mine.some(p => p.paste === 'dabu' && (p.dipsBefore || 0) >= 1) && dips >= 2) out.push('twoblues');
    if (cl.boil > 0 && mine.some(p => p.paste === 'syahi' && mine.some(q => q.paste === 'begar' && Math.hypot(p.x - q.x, p.y - q.y) < Math.min(p.size, q.size) * 0.35))) out.push('brown');
    return out;
  }

  const Meta = CH.Meta = {
    record(order, cloth, res) {
      const d = D(); d.blocks = d.blocks || []; d.colours = d.colours || [];
      for (const p of cloth.prints) if (!p.pre && !d.blocks.includes(base(p.motif))) d.blocks.push(base(p.motif));
      if (order.carve) d.seals[order.key] = [true, true, true];
      const fresh = coloursOf(order, cloth).filter(c => !d.colours.includes(c)); d.colours.push(...fresh);
      if (order.daily) d.daily = { day: order.day, seals: res.seals.slice() };
      if (fresh.length) {
        const name = T().colours.find(c => c[0] === fresh[0])[1];
        setTimeout(() => CH.UI.toast('Colour book: ' + name, null, 4), 3600);
      }
    },
    unlockedBlocks() { const d = D(), got = new Set(d.blocks || []); if (d.finished) { got.add('phool'); got.add('chaupad'); } if (d.carve) got.add('mine'); return got; },

    // ----- screens
    screen(cls, title) {
      const UI = CH.UI; App.setScene(CH.Backdrop, { dim: 0.35, time: 'morning' }); UI.clear(); UI.panel.className = 'slipwrap';
      const s = UI.el('div', 'slip order ' + cls); if (title) s.appendChild(UI.el('h2', null, title)); UI.panel.appendChild(s); return s;
    },
    back(s, to) { s.appendChild(CH.UI.button(T().ui.back, 'ghost', to || (() => this.hub()))); },
    hub() {
      const UI = CH.UI, H = T().hub, s = this.screen('hub', H.title), d = D(), today = CH.Daily ? CH.Daily.dayId() : 0;
      sfx('music', 'title'); sfx('ambience', 'courtyard');
      const doneToday = d.daily && d.daily.day === today;
      s.appendChild(UI.button(H.daily + (doneToday ? '  ·  ' + d.daily.seals.map(x => (x ? '◆' : '◇')).join('') : ''), 'primary big', () => {
        if (doneToday) { UI.toast(T().daily.doneToday, null, 3); return; } CH.Flow.startOrder(null, true, CH.Daily.order(today));
      }));
      if (CH.Line) s.appendChild(CH.Line.shelf());
      const grid = UI.el('div', 'hubgrid');
      [[H.orders, () => UI.orders()], [H.studio, () => this.studio()], [H.chest, () => this.chest()], [H.colours, () => this.colours()], [H.notes, () => this.notes()], [H.settings, () => UI.menu(false)]]
        .forEach(([label, fn]) => grid.appendChild(UI.button(label, 'ghost', fn)));
      s.appendChild(grid);
      s.appendChild(UI.button(H.story, 'ghost quiet', () => CH.Flow.go(0)));
      s.appendChild(UI.el('p', 'foot', T().title.foot));
    },
    chest() {
      const UI = CH.UI, s = this.screen('chest', T().hub.chest), got = this.unlockedBlocks(), list = UI.el('div', 'list'), Sc = CH.scenes();
      for (const [id, name, line] of T().chest) {
        const open = got.has(id), row = UI.el('div', 'entry' + (open ? '' : ' locked')), cv = UI.el('canvas', 'face'), sz = 52;
        cv.width = Math.round(sz * App.dpr); cv.height = cv.width; cv.style.width = sz + 'px'; cv.style.height = sz + 'px';
        const c = cv.getContext('2d'); c.scale(App.dpr, App.dpr);
        const motif = id === 'mine' ? (CH.Carve ? CH.Carve.ensure() : 'buti') : id === 'bel' ? 'bel' : id;
        if (!(open && Sc && Sc.blockFace && CH.tryDraw(() => Sc.blockFace(c, motif, 'solid', sz / 2, sz / 2, sz * 0.9, 0, { seed: 2 })))) { c.fillStyle = open ? '#7a5030' : 'rgba(40,24,14,0.5)'; c.fillRect(3, 3, sz - 6, sz - 6); }
        row.appendChild(cv); const tx = UI.el('div', 'tx'); tx.appendChild(UI.el('b', null, open ? name : '—')); tx.appendChild(UI.el('span', null, open ? line : T().ui.locked)); row.appendChild(tx);
        list.appendChild(row);
      }
      s.appendChild(list); this.back(s);
    },
    colours() {
      const UI = CH.UI, s = this.screen('colours', T().hub.colours), got = new Set(D().colours || []), list = UI.el('div', 'list');
      for (const [id, name, line, hex] of T().colours) {
        const open = got.has(id), row = UI.el('div', 'entry' + (open ? '' : ' locked')), sw = UI.el('span', 'swatch');
        sw.style.background = open ? hex : 'transparent'; row.appendChild(sw);
        const tx = UI.el('div', 'tx'); tx.appendChild(UI.el('b', null, open ? name : '?')); tx.appendChild(UI.el('span', null, open ? line : 'Not found yet.')); row.appendChild(tx);
        list.appendChild(row);
      }
      s.appendChild(list); this.back(s);
    },
    notes() {
      const UI = CH.UI, s = this.screen('notes', T().hub.notes), list = UI.el('div', 'list');
      T().notes.forEach((text, i) => {
        const n = i + 1, seals = D().seals['o' + n], open = seals && seals.every(Boolean), row = UI.el('div', 'entry' + (open ? '' : ' locked'));
        row.appendChild(UI.el('span', 'num', String(n)));
        const tx = UI.el('div', 'tx'); tx.appendChild(UI.el('span', null, open ? text : T().notesLocked.replace('{n}', n))); row.appendChild(tx); list.appendChild(row);
      });
      s.appendChild(list); this.back(s);
    },
    studio() {
      const UI = CH.UI, S = T().studio, s = this.screen('studio', S.title), got = this.unlockedBlocks();
      let ground = 'harda'; const pick = [];
      s.appendChild(UI.el('div', 'kicker', S.ground)); const gr = UI.el('div', 'row chips');
      const gb = ['harda', 'cream'].map(g => { const b = UI.button(S[g], 'chip', () => { ground = g; gb.forEach((x, i) => x.classList.toggle('on', ['harda', 'cream'][i] === g)); }); gr.appendChild(b); return b; });
      gb[0].classList.add('on'); s.appendChild(gr);
      s.appendChild(UI.el('div', 'kicker', S.blocks)); const br = UI.el('div', 'row chips wrap');
      for (const [id, name] of T().chest) {
        if (!got.has(id)) continue;
        const b = UI.button(name, 'chip', () => { const i = pick.indexOf(id); if (i >= 0) pick.splice(i, 1); else if (pick.length < 4) pick.push(id); b.classList.toggle('on', pick.includes(id)); go.disabled = !pick.length; });
        br.appendChild(b);
      }
      s.appendChild(br);
      const go = UI.button(S.start, 'primary', () => CH.Flow.startOrder(null, false, this.studioOrder(ground, pick))); go.disabled = true; s.appendChild(go);
      this.back(s);
    },
    studioOrder(ground, ids) {
      const K = CH.OrderKit, mine = CH.Carve ? CH.Carve.ensure() : 'buti';
      const blocks = ids.map(id => { const tile = CH.TILE.has(id); return K.blk(id, id === 'mine' ? mine : id, 'solid', id === 'mine' ? 220 : tile ? 150 : 200, 0, T().chest.find(c => c[0] === id)[1], tile ? { tile: true } : {}); });
      return { n: 'studio', key: 'studio', kicker: T().studio.title, title: T().studio.title, text: { forWhom: '', note: '' }, day: 4,
        cloth: { aspect: 2 / 3, ground }, trays: ['syahi', 'begar', 'dabu'], blocks, slots: [], par: 0, process: [], free: true, rotate: true };
    },
  };
})();
