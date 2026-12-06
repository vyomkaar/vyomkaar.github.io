/* Chhaap · the story's running order and the flow between scenes: dialogs, day cards, order slips, the
 * workshop, the process scenes each order needs, the compare screen, the carving, the wedding. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx;
  const T = () => window.CH_SCRIPT;
  const UI = () => CH.UI;

  const o = n => ({ t: 'order', n });
  const STORY = window.CH_STORY = [
    { t: 'dialog', id: 'opening', time: 'morning' },
    { t: 'day', d: 1 }, o(1), o(2), o(3), { t: 'dialog', id: 'end1', time: 'evening' },
    { t: 'day', d: 2 }, o(4), o(5), o(6), { t: 'dialog', id: 'end2', place: 'bhatti' },
    { t: 'day', d: 3 }, o(7), o(8), o(9), { t: 'dialog', id: 'end3', time: 'night' },
    { t: 'day', d: 4 }, { t: 'dialog', id: 'morning4', time: 'morning' }, o(10), o(11),
    { t: 'dialog', id: 'afternoon4', time: 'evening' }, { t: 'carve' }, o(12),
    { t: 'finale' }, { t: 'dialog', id: 'coda', place: 'bhatti' }, { t: 'endcard' },
  ];
  const MUSIC = { opening: 'title', end1: 'day1', end2: 'coda', end3: 'night', morning4: 'day4', afternoon4: 'carve', coda: 'coda' };

  /** The wedding night: everything printed in these four days, worn. */
  const Finale = {
    enter() { this.t0 = App.t; sfx('music', 'wedding'); sfx('ambience', 'wedding'); },
    draw(ctx, GW, H) {
      const S = CH.scenes(), m = Flow.made, pic = n => (m[n] ? m[n].compose(256, { final: true }) : null);
      if (!this.pics) this.pics = { odhni: pic(12), jajam: pic(11), safa: pic(4) };
      const o = Object.assign({ spin: CH.save.settings.reduced ? 0 : (App.t - this.t0) * 0.6 }, this.pics);
      if (!(S && S.wedding && CH.tryDraw(() => S.wedding(ctx, GW, H, App.t, o)))) CH.Backdrop.draw(ctx, GW, H);
    },
    exit() { this.pics = null; },
  };

  const Flow = CH.Flow = {
    idx: 0, cur: null, mode: 'story', made: {},
    home() {
      if (CH.save.data.finished && CH.Meta) { CH.Meta.hub(); return; }
      App.setScene(CH.Backdrop, { dim: 0, time: 'morning' }); sfx('music', 'title'); sfx('ambience', 'courtyard'); UI().title();
    },
    go(i) {
      this.idx = U.clamp(i, 0, STORY.length - 1); this.mode = 'story';
      CH.save.data.reached = Math.max(CH.save.data.reached, this.idx); CH.save.data.pos = this.idx; CH.save.write();
      const st = STORY[this.idx];
      if (st.t === 'dialog') {
        App.setScene(CH.Backdrop, { dim: 0.15, time: st.time, place: st.place }); sfx('ambience', st.place || (st.time === 'night' ? 'night' : 'courtyard'));
        if (MUSIC[st.id]) sfx('music', MUSIC[st.id]);
        UI().dialog(T().dialog[st.id], () => this.next());
      } else if (st.t === 'day') { App.setScene(CH.Backdrop, { dim: 0.35, time: 'morning' }); UI().day(st.d, () => this.next()); }
      else if (st.t === 'order') this.startOrder(st.n, true);
      else if (st.t === 'carve') { UI().clear(); App.setScene(CH.Carve, { done: () => this.next() }); }
      else if (st.t === 'finale') { UI().clear(); App.setScene(Finale); UI().dialog(T().dialog.finale, () => this.next()); }
      else if (st.t === 'endcard') { CH.save.data.finished = true; CH.save.write(); App.setScene(CH.Backdrop, { dim: 0.45, time: 'morning' }); UI().endcard(); }
    },
    next() {
      if (this.mode === 'story' && this.idx < STORY.length - 1) { this.go(this.idx + 1); return; }
      if (this.mode === 'replay') { UI().orders(); App.setScene(CH.Backdrop, { dim: 0.3 }); return; }
      this.home();
    },
    /** From the order list: inside the story the story carries on from there; after it, back to the list. */
    goOrder(n) {
      if (CH.save.data.finished) { this.mode = 'replay'; this.startOrder(n, true); return; }
      this.idx = STORY.findIndex(s => s.t === 'order' && s.n === n); this.mode = 'story'; this.startOrder(n, true);
    },
    /** An order ready to print. Order 12 prints with the block you carved. */
    orderFor(n) {
      const base = window.CH_ORDERS[n]; if (!base.carve) return base;
      const name = CH.Carve ? CH.Carve.ensure() : 'buta';
      return Object.assign({}, base, { blocks: base.blocks.map(b => (b.id === 'mine' ? Object.assign({}, b, { motif: name }) : b)) });
    },
    startOrder(n, withSlip, custom) {
      const order = custom || (typeof n === 'object' ? n : this.orderFor(n)); this.order = order;
      if (custom) this.mode = custom.daily ? 'daily' : 'studio';
      this.cur = { order, cloth: null, stats: null, procs: order.process.slice(), pi: 0 };
      const go = () => { UI().clear(); App.setScene(CH.Workshop, { order }); };
      if (withSlip) { App.setScene(CH.Backdrop, { dim: 0.3 }); UI().slip(order, go); } else go();
    },
    /** A spoiled cloth can't be cleaned. It goes on the pile (and becomes the waste cloth for blotting), the
     *  order starts again on a fresh length, and the count of cloths stays on the order. */
    pile: [], pileDay: null,
    spoil(cloth) {
      const day = this.order && (this.order.daily ? 'daily' : this.order.day);
      if (this.pileDay !== day) { this.pile = []; this.pileDay = day; }
      cloth.chalk = null; cloth.dropCache(); this.pile.push(cloth); if (this.pile.length > 8) this.pile.shift();
      sfx('unroll');
    },
    freshCloth(cloth) {
      const o = this.order; if (!o || o.rescue) return false;
      const n = ((this.cur && this.cur.stats) || CH.Workshop.stats || {}).cloths || 1, stats = CH.Workshop.freshStats(n + 1);
      this.spoil(cloth || CH.Workshop.cloth);
      this.cur = { order: o, cloth: null, stats: null, procs: o.process.slice(), pi: 0 };
      App.setScene(CH.Workshop, { order: o, stats });
      if (CH.Teach) CH.Teach.event('fresh', CH.Workshop);
      return true;
    },
    /** Leaving an order with prints on the cloth spoils that cloth too. */
    leaveOrder() { const ws = CH.Workshop; if (App.scene === ws && ws.mine().length && !this.order.rescue) this.spoil(ws.cloth); },
    restartOrder() { if (this.order) this.freshCloth(); },

    // ----- the processes after printing, as a list with a pointer
    peek() { const c = this.cur; return c ? c.procs[c.pi] : null; },
    skip() { if (this.cur) this.cur.pi++; },
    insert(p) { const c = this.cur; if (c) c.procs.splice(c.pi, 0, p); },
    /** Free printing (and anything else that wasn't planned): whatever paste is on the cloth decides what follows. */
    prepare(cloth) {
      const c = this.cur, mine = cloth.prints.filter(p => !p.pre && (p.round || 1) === (CH.Workshop.round || 1)), rest = c.procs.slice(c.pi);
      if (mine.some(p => p.paste === 'dabu') && !rest.includes('vat')) c.procs.splice(c.pi, 0, 'sawdust', 'vat', 'wash');
      if (mine.some(p => p.paste === 'begar' || p.paste === 'iron') && !c.procs.includes('boil')) c.procs.push('boil');
    },
    continue() {
      const c = this.cur, ws = CH.Workshop;
      if (App.scene === ws) { c.cloth = ws.cloth; c.stats = ws.stats; c.cloth.chalk = null; c.cloth.dropCache(); }
      const prev = c.procs[c.pi - 1], p = c.procs[c.pi++];
      if (prev === 'vat' && p !== 'vat') c.cloth.dryT = 0; // out of the vat: wet until the sun has had it
      if (p === 'print2') { App.setScene(ws, { order: c.order, round: 2, cloth: c.cloth, stats: c.stats }); ws.hint(T().hints.round2); return; }
      if (p === 'sawdust') { this.continue(); return; } // sawdust goes on at the table, while the dabu is wet
      if (p && CH.Process[p]) { App.setScene(CH.Process[p], c); return; }
      this.finish();
    },
    afterProcess() { this.continue(); },
    finish() {
      const c = this.cur, o = c.order, res = CH.Score.evaluate(o, c.cloth, c.stats), key = o.key;
      c.cloth.dryT = null; c.cloth.dropCache(); this.made[o.n] = c.cloth;
      if (!res.free) {
        const prev = CH.save.data.seals[key] || [false, false, false];
        CH.save.data.seals[key] = prev.map((v, i) => v || res.seals[i]); CH.save.data.best[key] = Math.max(CH.save.data.best[key] || 0, res.count);
      }
      if (CH.Meta) CH.Meta.record(o, c.cloth, res);
      if (CH.Line) CH.Line.keep(o, c.cloth, res);
      CH.save.write();
      App.setScene(CH.Compare, { cur: c });
      const again = () => this.startOrder(o, false), next = () => this.next();
      if (res.free) UI().compareFree(o, again, next); else UI().compare(res, again, next, o, c.cloth, c.stats);
    },
  };
})();
