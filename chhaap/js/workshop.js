/* Chhaap · the workshop: the print cycle (ink → place → strike → lift) and everything on the table that
 * changes while you work: the paste thinning in its tray (spread it fresh with the scraper), the block's load
 * (blot it on the waste cloth or shake it off), wet prints, loose corners (pin them), blocks clogging (rinse
 * them), dabu stiffening, sawdust that only sticks to wet dabu.
 * Layout, top to bottom: order slip (DOM), cloth, a band at the table's edge (waste cloth, rinse bowl, sawdust),
 * the trolley (scrapers with the paste names, trays, block rack), buttons (DOM).
 * Undo is short: each new print allows two steps back, no more, and an undone print still counts as paste spent
 * (Thrift). Past that, a spoiled cloth is replaced, at a cost (CH.Flow.freshCloth). */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx, TAU = Math.PI * 2;
  const T = () => window.CH_SCRIPT;
  const PASTE_INK = { syahi: '#5A4A3A', begar: '#D9C3B0', dabu: '#4A4038', iron: '#C9C2B5' };
  const PASTE_NAME = { syahi: 'syahi', begar: 'begar', dabu: 'dabu', iron: 'kashish' };

  /** Which order first brings each thing to manage. On that order it drifts at half strength; after, in full.
   *  Daily orders and free printing have everything. */
  const INTRO = { strike: 1, blot: 1, wet: 1, tray: 2, turn: 3, pins: 3, fire: 4, clog: 5, dabu: 7, saw: 7, breathe: 7, sun: 9 };
  const lvl = CH.lvl = (order, key) => { const n = order && order.n; if (typeof n !== 'number') return 1; const i = INTRO[key] || 1; return n < i ? 0 : n === i ? 0.5 : 1; };
  const WET_S = { 1: 6, 2: 5, 3: 7, 4: 6 };           // seconds a fresh print stays wet: noon dries fastest
  const SKIN_S = 10;                                   // seconds before wet dabu skins over and sawdust won't stick
  const angDiff = (a, b) => { const d = (((a - b) % TAU) + TAU) % TAU; return Math.min(d, TAU - d); };
  CH.PASTE_NAME = PASTE_NAME;

  const W = CH.Workshop = {
    enter(arg) {
      const order = this.order = arg.order, round = this.round = arg.round || 1; this.undoLeft = 0;
      const want = order.slots.filter(s => (s.round || 1) === round && !order.pre?.includes(s)), seen = new Set(), chalk = [];
      if (!order.rescue) for (const s of want) { const k = Math.round(s.x) + ',' + Math.round(s.y); if (!seen.has(k)) { seen.add(k); chalk.push({ x: s.x, y: s.y, size: s.size, rot: order.rotate ? (s.rot || 0) : null }); } }
      this.need = want.length;
      if (arg.cloth) { this.cloth = arg.cloth; this.cloth.chalk = chalk; this.cloth.dropCache(); }
      else { this.cloth = new CH.Cloth(order, { chalk }); (order.pre || []).forEach((s, i) => { const q = this.cloth.add(this.prePrint(s, i)); q.time = -99; }); }
      // Dadosa pins the top edge; the loose corners are yours. The rescued jajam is already pinned all round.
      this.cloth.pins = lvl(order, 'pins') && !order.rescue ? [true, true, false, false] : [true, true, true, true];
      this.stats = arg.stats || CH.Workshop.freshStats(1);
      this.trays = order.trays.map(p => ({ paste: p, press: 0, level: 1, stiff: 0, scr: 0, x: 0, y: 0, w: 0, h: 0 }));
      this.blocks = order.blocks.filter(d => (d.round || 1) === round).map((def, i) => ({ def, i, state: i === 0 ? 'tray' : 'rack', tray: def.tray, rot: 0, rotShown: 0, turnT: -9, load: 0, paste: null, dabsSince: 0,
        strikes: [], ghost: false, press: 0, lift: 0, x: 0, y: 0, ux: 0, uy: 0, dx: null, dy: null, clog: 0, rinsed: false, thin: 0, stiff: 0 }));
      this.streak = 0; this.active = 0; this.mode = 'print'; this.fx = []; this.pressing = null; this.held = null; this.scraping = null; this.sawing = null;
      this.rnd = U.rng((typeof order.n === 'number' ? order.n : 99) * 7919 + (Date.now() & 0xffff));
      this.lastReact = { t: -99, kind: '' }; this.showTarget = false; this.tutStep = null; this.hintOnce = {};
      this.idle = 0; this.nudge = null; this.wasteMarks = []; this.shk = { dir: 0, n: 0, t0: 0, lx: 0 };
      this.wetS = WET_S[order.day] || 6;
      CH.UI.hud.show(order, this);
      this.layout();
      if (!arg.cloth) CH.sfx('unroll');
      CH.sfx('ambience', 'workshop'); CH.sfx('music', 'day' + Math.min(4, order.day || 4));
      if (order.free) this.hint(T().hints.free); else if (order.overdye) setTimeout(() => { if (App.scene === this) CH.UI.toast(T().hints.overdye, 'sunita', 5); }, 9000);
      if (CH.Teach) CH.Teach.onOrder(this);
    },
    freshStats(cloths) { return { stamps: 0, dabs: 0, cloths, blots: 0, shakes: 0, rinses: 0, spreads: 0, spots: 0 }; },
    exit() { CH.UI.hud.hide(); CH.UI.prompt(null); CH.sfx('sawdust', 0); if (CH.Teach) CH.Teach.hide(); },
    get b() { return this.blocks[this.active]; },
    L1(key) { return lvl(this.order, key); },
    bpxOf(b) { return b.def.size * this.k; },
    /** Drawn size: a block resting in its tray or on the waste cloth is shown no bigger than they are. */
    shownPx(b) { const s = this.bpxOf(b); return b.state === 'tray' ? Math.min(s, this.trays[b.tray].w * 0.86) : b.state === 'waste' ? Math.min(s, this.band.h * 1.25) : s; },
    /** Dadosa's own prints on the rescued jajam (and the four places his hand slipped). */
    prePrint(s, i) {
      const r = U.rng(1000 + i);
      return { motif: s.motif, part: s.part, paste: s.paste, x: s.x + (r() - 0.5) * 4, y: s.y + (r() - 0.5) * 4, ax: s.x, ay: s.y, rot: (s.rot || 0) + (r() - 0.5) * 0.05, size: s.size,
        seed: (r() * 1e6) | 0, alpha: s.smear ? 0.88 : 0.93, mottle: 0.42, speckle: 0, halo: !!s.smear, ghost: s.smear ? { dx: s.smear[0] * 0.4, dy: s.smear[1] * 0.4 } : null, pale: null, smear: s.smear || null, pre: true, q: 1 };
    },
    resize() { this.layout(); },

    // ---------------- layout
    layout() {
      const GW = App.GW, H = App.H, left = CH.save.settings.left, o = this.order;
      const slip = document.querySelector('#hud .slip.mini'), top = slip && slip.offsetHeight ? slip.offsetTop + slip.offsetHeight + 10 : 150;
      const nb = this.blocks.length, n = this.trays.length, btnH = 56, rowH = 22, padT = 8, gap = 8, padB = 8, fixed = padT + rowH + gap + btnH + padB;
      const k0 = (GW - 28) / 1000, bpx0 = Math.max(...this.blocks.map(b => b.def.size)) * k0;
      const thMax = Math.max(176, H * 0.27) - fixed;
      let tw = Math.min(U.clamp(bpx0 * 1.3, 80, 132), thMax / 0.74), th = tw * 0.74, rows = 1, cols = nb, rs = 56;
      for (let it = 0; it < 2; it++) {
        const avail = rowH + th;
        rows = nb <= 2 ? 1 : 2; cols = Math.ceil(nb / rows);
        rs = Math.max(30, Math.min(56, (avail - 4) / rows - 16));
        const rackW = cols * (rs + 8) + 8;
        tw = Math.min(tw, (GW - 28 - rackW - 12 - 10 * (n - 1)) / n); th = tw * 0.74;
      }
      const rackW = cols * (rs + 8) + 8, barH = fixed + th;
      this.bar = { x: 0, y: H - barH, w: GW, h: barH };
      const ty = this.bar.y + padT + rowH;
      this.trays.forEach((t, i) => { t.w = tw; t.h = th; t.y = ty; t.x = left ? GW - 14 - tw - i * (tw + 10) : 14 + i * (tw + 10); t.row = { x: t.x, y: this.bar.y + padT, w: tw, h: rowH }; });
      const rackH = rows * (rs + 16) + 4;
      this.rack = { x: left ? 14 : GW - 14 - rackW, y: this.bar.y + padT + Math.max(0, (rowH + th - rackH) / 2), w: rackW, h: rackH, rs, cols };
      // the band at the table's edge: waste cloth, and the rinse bowl and sawdust where the order needs them
      const items = ['waste'], dabu = o.trays.includes('dabu');
      if (this.L1('clog')) items.push('rinse'); if (dabu && this.L1('saw')) items.push('saw');
      const bh = U.clamp(bpx0 * 0.62, 34, 48), by = this.bar.y - bh - 8;
      this.band = { y: by, h: bh, items: {} };
      let x = left ? GW - 14 : 14; const dir = left ? -1 : 1;
      for (const it of items) {
        const w = it === 'waste' ? Math.min(GW * 0.44, 190) : bh * 1.15, r = { x: left ? x - w : x, y: by, w, h: bh };
        this.band.items[it] = r; x += dir * (w + 12);
      }
      const av = { x: 14, y: top, w: GW - 28, h: by - 10 - top };
      let w = av.w, h = w / this.cloth.aspect; if (h > av.h) { h = av.h; w = h * this.cloth.aspect; }
      this.cr = { x: av.x + (av.w - w) / 2, y: av.y + (av.h - h) / 2, w, h }; this.k = w / 1000;
      this.bpx = this.blocks[0].def.size * this.k;
      this.L = { cloth: this.cr, trays: this.trays.map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h })), rack: this.rack, bar: this.bar };
    },
    slotRect(i) {
      const r = this.rack, c = i % r.cols, row = Math.floor(i / r.cols);
      return { x: r.x + 8 + c * (r.rs + 8), y: r.y + 2 + row * (r.rs + 16), w: r.rs, h: r.rs };
    },
    blockHome(b) {
      if (b.state === 'tray') { const t = this.trays[b.tray]; return { x: t.x + t.w / 2, y: t.y + t.h / 2 }; }
      if (b.state === 'rack') { const s = this.slotRect(b.i); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
      if (b.state === 'cloth') return { x: this.cr.x + b.ux * this.k, y: this.cr.y + b.uy * this.k };
      if (b.state === 'waste') { const r = this.band.items.waste; return { x: r.x + r.w * 0.5, y: r.y + r.h / 2 }; }
      return { x: b.x, y: b.y };
    },
    hitBlock(b, x, y) {
      const h = this.blockHome(b), c = Math.cos(-b.rot), s = Math.sin(-b.rot), dx = x - h.x, dy = y - h.y;
      const bp = this.shownPx(b), u = (dx * c - dy * s) / bp, v = (dx * s + dy * c) / bp;
      return Math.abs(u) <= 0.58 && Math.abs(v) <= 0.58 ? { u: U.clamp(u, -0.5, 0.5), v: U.clamp(v, -0.5, 0.5) } : null;
    },
    cornerAt(x, y) { // a cloth corner under the finger (cloth corners are pinned by tapping them)
      const c = this.cr, P = [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]];
      for (let i = 0; i < 4; i++) if (Math.hypot(x - P[i][0], y - P[i][1]) < 30) return i;
      return -1;
    },

    // ---------------- input
    down(x, y) {
      this.idle = 0; this.nudge = null;
      if (this.twisting) return;
      const b = this.b, B = this.band.items;
      if (B.saw && U.inRect(x, y, B.saw, 6) && this.order.trays.includes('dabu')) { this.sawing = { x, y }; this.sawPrev = { x, y }; sfx('pickup'); return; }
      for (let j = 0; j < this.trays.length; j++) if (U.inRect(x, y, this.trays[j].row, 6)) { this.scraping = { j, y0: y, x }; sfx('pickup'); return; }
      if ((b.state === 'cloth' || b.state === 'tray' || b.state === 'waste') && this.hitBlock(b, x, y)) { this.pressing = { x, y, t: App.t, b }; return; }
      const ci = this.cornerAt(x, y); if (ci >= 0 && !this.cloth.pins[ci]) { this.pin(ci); return; }
      for (let i = 0; i < this.blocks.length; i++) if (this.blocks[i].state === 'rack' && U.inRect(x, y, this.slotRect(i), 4)) { this.pressing = { x, y, t: App.t, rack: i }; return; }
      for (let j = 0; j < this.trays.length; j++) if (U.inRect(x, y, this.trays[j], 6)) {
        if (b.state === 'cloth' && b.strikes.length) { this.hint(T().hints.liftFirst); return; }
        if (b.state === 'rack') this.select(b.i);
        b.state = 'tray'; b.tray = j; this.dab(b); return;
      }
    },
    move(x, y) {
      this.idle = 0;
      if (this.twisting) return;
      if (this.sawing) { this.sprinkle(x, y); return; }
      if (this.scraping) { const s = this.scraping, t = this.trays[s.j], was = t.scr; t.scr = U.clamp((y - s.y0) / (t.h * 0.85)); sfx('scrape', s.done ? 0 : U.clamp(Math.abs(t.scr - was) * 12)); if (t.scr >= 1 && !s.done) { s.done = true; this.spread(t); } return; }
      const p = this.pressing;
      if (p && !p.moved && Math.hypot(x - p.x, y - p.y) > 9) {
        p.moved = true;
        if (p.rack != null) { this.select(p.rack); this.pickUp(this.b, p.x, p.y); } else this.pickUp(p.b, p.x, p.y);
      }
      if (this.held) { const b = this.held; b.x = x + b.ox; b.y = y + b.oy; this.shakeCheck(b, x); }
    },
    up(x, y) {
      if (this.sawing) { this.sawing = null; this.sawPrev = null; sfx('sawdust', 0); return; }
      if (this.scraping) { this.scraping = null; sfx('scrape', 0); return; }
      const p = this.pressing; this.pressing = null;
      if (p && !p.moved) {
        if (p.rack != null) this.select(p.rack);
        else if (p.b.state === 'cloth') this.strike(p.b, x, y);
        else if (p.b.state === 'waste') this.blot(p.b);
        else if (p.b.state === 'tray') this.dab(p.b);
      }
      if (this.held) this.drop(this.held);
    },
    key(k) {
      const b = this.b; this.idle = 0;
      if (k === ' ') {
        if (b.state === 'cloth') { const h = this.blockHome(b), bp = this.bpxOf(b); this.strike(b, h.x + (this.rnd() - 0.5) * bp * 0.06, h.y + (this.rnd() - 0.5) * bp * 0.06); }
        else if (b.state === 'waste') this.blot(b); else if (b.state === 'tray') this.dab(b);
        return true;
      }
      if (k === 'r' || k === 'R') { this.rotate(1); return true; }
      if (k === 'e' || k === 'E') { this.rotate(-1); return true; }
      if (k === 'Enter') { this.done(); return true; }
      if (k === 'z' || k === 'Z') { this.undo(); return true; }
      return false;
    },
    /** Two fingers on a phone: a twist turns the block a quarter turn. */
    twist(d) { if (Math.abs(d) > 0.55) { this.rotate(d > 0 ? 1 : -1); return true; } return false; },
    cancelPress() { this.pressing = null; if (this.held) { const b = this.held; this.held = null; b.state = b.prevState === 'cloth' ? 'tray' : (b.prevState || 'tray'); } },

    // ---------------- actions
    select(i) {
      if (i === this.active) { const b = this.b; if (b.state === 'rack') { b.state = 'tray'; b.tray = b.def.tray; } return; }
      const a = this.b; if (a.state === 'cloth' && a.strikes.length) this.commit(a);
      if (a.state !== 'held') a.state = 'rack';
      this.active = i; const b = this.b; b.state = 'tray'; b.tray = b.def.tray; sfx('pickup'); CH.UI.hud.update();
    },
    pickUp(b, px, py) {
      if (b.state === 'cloth' && b.strikes.length) this.commit(b);
      else if (b.state === 'cloth') sfx('lift', { load: b.load, printed: false });
      else sfx('pickup');
      const h = this.blockHome(b); b.prevState = b.state; b.state = 'held'; b.ox = h.x - px; b.oy = h.y - py; b.x = h.x; b.y = h.y; this.held = b;
      this.shk = { dir: 0, n: 0, t0: 0, lx: px };
    },
    drop(b) {
      this.held = null; const x = b.x, y = b.y, B = this.band.items;
      for (let j = 0; j < this.trays.length; j++) if (U.inRect(x, y, this.trays[j], 26)) { b.state = 'tray'; b.tray = j; sfx('place'); return; }
      if (U.inRect(x, y, this.rack, 10)) { b.state = 'rack'; sfx('place'); return; }
      if (B.rinse && U.inRect(x, y, B.rinse, 14)) { this.rinse(b); return; }
      if (U.inRect(x, y, B.waste, 12)) { b.state = 'waste'; b.strikes = []; sfx('place'); if (CH.Teach) CH.Teach.event('waste', this); return; }
      if (U.inRect(x, y, this.cr, this.bpxOf(b) * 0.3)) {
        let ux = U.clamp((x - this.cr.x) / this.k, 0, 1000), uy = U.clamp((y - this.cr.y) / this.k, 0, this.cloth.UH);
        const sn = this.snapFor(b, ux, uy); if (sn) { ux = sn.x; uy = sn.y; if (sn.full) sfx('snap'); }
        b.state = 'cloth'; b.ux = ux; b.uy = uy; b.strikes = []; b.ghost = false; sfx('place'); return;
      }
      b.state = 'tray'; sfx('place');
    },
    /** Where a drop lands. Only the practice order seats the block on its chalk. A datta always seats itself into
     *  a rekh it is within 8% of: a fingertip can't place to the pixel, but the eye still has to bring it close. */
    snapFor(b, ux, uy) {
      if (this.order.assist) {
        let best = null, bd = 55;
        for (const s of this.order.slots) if (s.part === b.def.part) { const d = Math.hypot(s.x - ux, s.y - uy); if (d < bd) { bd = d; best = s; } }
        if (best) return { x: best.x, y: best.y, full: true };
      }
      if (b.def.part === 'datta') {
        let best = null, bd = b.def.size * 0.14;
        for (const q of this.cloth.prints) if (q.part === 'rekh' && q.motif === b.def.motif) { const d = Math.hypot(q.ax - ux, q.ay - uy); if (d < bd) { bd = d; best = q; } }
        if (best && bd < b.def.size * 0.08) return { x: best.ax, y: best.ay, full: true };
        if (best) return { x: U.lerp(ux, best.ax, 0.5), y: U.lerp(uy, best.ay, 0.5), full: false }; // close: it leans in, but not all the way
      }
      return null;
    },
    dab(b) {
      const tr = this.trays[b.tray];
      if (b.paste && b.paste !== tr.paste) b.load = 0;
      // a thin tray gives the block little, and what it gives is patchy; a rinsed block is still wet and takes less
      const thin = tr.level < 0.4 ? 0.35 + 1.6 * tr.level : 1, gain = 0.34 * thin * (b.rinsed ? 0.55 : 1);
      b.paste = tr.paste; b.load = b.load >= 1 ? 1.15 : Math.min(1, b.load + gain); b.rinsed = false;
      b.thin = Math.max(b.dabsSince ? b.thin : 0, tr.level < 0.3 ? (0.3 - tr.level) * 2.2 : 0); b.stiff = tr.paste === 'dabu' ? tr.stiff : 0;
      tr.level = Math.max(0, tr.level - 0.06 * this.L1('tray'));
      b.dabsSince++; this.stats.dabs++; tr.press = 1; b.press = 0.5;
      sfx('dab', b.load > 1 ? 4 : Math.min(3, b.dabsSince), tr.paste); CH.UI.hud.update();
      if (b.load > 1 && CH.Teach) CH.Teach.event('overink', this);
      if (tr.level < 0.35 && CH.Teach) CH.Teach.event('thin', this);
    },
    spread(t) { t.level = 1; t.stiff = 0; this.stats.spreads++; t.press = 1; sfx('scrape', 0); sfx('dab', 1, t.paste); },
    /** The block on the waste cloth, struck once: the excess goes into the waste, the face keeps a good load. */
    blot(b) {
      if (b.load <= 0.03) { this.react('dry'); return; }
      const r = this.band.items.waste, h = this.blockHome(b);
      this.wasteMarks.push({ x: (h.x - r.x) / r.w + (this.rnd() - 0.5) * 0.3, y: 0.5 + (this.rnd() - 0.5) * 0.3, paste: b.paste, motif: b.def.motif, part: b.def.part, rot: b.rot, a: Math.min(1, b.load) });
      if (this.wasteMarks.length > 10) this.wasteMarks.shift();
      b.load = b.load > 1 ? 0.82 : Math.max(0, b.load - 0.35); b.press = 1; this.stats.blots++;
      sfx('damp', { centre: 1, n: 1, ghost: false, paste: b.paste }); CH.UI.hud.update();
      if (CH.Teach) CH.Teach.event('blotted', this);
    },
    /** A quick side-to-side flick of the held block sheds a little paste. The drops land where the block is. */
    shakeCheck(b, x) {
      const s = this.shk, dx = x - s.lx; if (Math.abs(dx) < 7) return; s.lx = x;
      const d = Math.sign(dx), now = App.t;
      if (now - s.t0 > 0.8) { s.n = 0; s.t0 = now; }
      if (s.dir && d !== s.dir) { s.n++; if (s.n === 1) s.t0 = now; }
      s.dir = d;
      if (s.n >= 4) { s.n = 0; s.t0 = now; this.shake(b); }
    },
    shake(b) {
      if (b.load < 0.5) return; this.stats.shakes++;
      const was = b.load; b.load = was > 1 ? 0.98 : Math.max(0, was - 0.12);
      const bp = this.bpxOf(b), n = was > 1 ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const a = this.rnd() * TAU, d = bp * (0.45 + this.rnd() * 0.5), x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
        this.fx.push({ k: 'drop', x: b.x, y: b.y, tx: x, ty: y, life: 0.28, t: 0, c: PASTE_INK[b.paste] || '#333' });
        if (U.inRect(x, y, this.cr)) setTimeout(() => this.spot(x, y, b.paste), 280);
      }
      sfx('shake', n);
      if (CH.Teach) CH.Teach.event('shook', this);
    },
    spot(x, y, paste) {
      if (App.scene !== this) return;
      const ux = (x - this.cr.x) / this.k, uy = (y - this.cr.y) / this.k, r = this.rnd;
      this.cloth.add({ motif: 'drop', part: 'solid', paste, x: ux, y: uy, ax: ux, ay: uy, rot: r() * TAU, size: 16 + r() * 16, seed: (r() * 1e6) | 0, alpha: 0.9, mottle: 0.25, speckle: 0, halo: false, ghost: null, pale: null, spot: true, q: 0, f: ['spot'], round: this.round, dipsBefore: this.cloth.dips.length });
      this.stats.spots++; this.react('spot');
    },
    rinse(b) {
      b.clog = 0; b.load = 0; b.paste = null; b.rinsed = true; b.state = 'tray'; b.tray = b.def.tray; this.stats.rinses++;
      const r = this.band.items.rinse; for (let i = 0; i < 10; i++) { const a = -Math.PI * this.rnd(); this.fx.push({ k: 'splash', x: r.x + r.w / 2, y: r.y + r.h / 2, vx: Math.cos(a) * 70, vy: Math.sin(a) * 90, life: 0.5, t: 0 }); }
      sfx('rinse'); CH.UI.hud.update();
    },
    pin(i) {
      this.cloth.pins[i] = true; sfx('pin'); this.stats.pins = (this.stats.pins || 0) + 1;
      const c = this.cr, P = [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]][i];
      for (let j = 0; j < 5; j++) { const a = this.rnd() * TAU; this.fx.push({ k: 'glint', x: P[0], y: P[1], vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, life: 0.4, t: 0 }); }
    },
    /** Which quarter of the cloth a point is in, and whether that quarter's corner is loose. */
    looseAt(ux, uy) { const right = ux > 500, low = uy > this.cloth.UH / 2, i = low ? (right ? 2 : 3) : (right ? 1 : 0); return !this.cloth.pins[i]; },

    strike(b, x, y) {
      const hit = this.hitBlock(b, x, y) || { u: 0, v: 0 };
      if (b.strikes.length >= 7) return;
      const n = b.strikes.length + 1, tut = this.order.tutorial && !this.cloth.prints.length, clean = CH.Score.cleanStrikes(b.def.size);
      if (!tut && n > clean && this.rnd() < 0.4) b.ghost = true; // hit it too often and the hand moves: a double image
      b.strikes.push(hit); b.press = 1; this.onStrike(b);
      const so = { centre: 1 - Math.min(1, Math.hypot(hit.u, hit.v) / 0.5), n, ghost: b.ghost, paste: b.paste };
      if (this.cloth.dampAt(b.ux, b.uy) > 0.2) sfx('damp', so); else sfx('strike', so); // on wet cloth the thump goes soft
      if (!CH.save.settings.reduced) this.shake = 1;
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* not on this device */ }
      const h = this.blockHome(b), bp = this.bpxOf(b); for (let i = 0; i < 7; i++) { const a = this.rnd() * TAU; this.fx.push({ k: 'puff', x: h.x + Math.cos(a) * bp * 0.5, y: h.y + Math.sin(a) * bp * 0.5, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, life: 0.45, t: 0 }); }
    },
    commit(b) {
      const L = b.load, cl = this.cloth, d = b.def, f = [];
      if (!b.paste || L <= 0.02) { b.strikes = []; b.ghost = false; sfx('lift', { load: 0, printed: false }); this.react('dry'); return null; }
      const forgive = this.order.tutorial && !cl.prints.length;
      const ev = forgive ? CH.Score.print([{ u: 0, v: 0 }, { u: 0, v: 0 }], U.clamp(L, 0.6, 1), false, d.size) : CH.Score.print(b.strikes, L, b.ghost, d.size);
      const r = this.rnd, ax = b.ux, ay = b.uy, loose = !forgive && this.looseAt(ax, ay);
      const wob = forgive ? 0 : (d.tile ? 2 : 5) + (loose ? 16 : 0); let x = ax + (r() - 0.5) * wob, y = ay + (r() - 0.5) * wob;
      const p = { motif: d.motif, part: d.part, paste: b.paste, ax, ay, rot: b.rot + (r() - 0.5) * 0.052 + (loose ? (r() - 0.5) * 0.08 : 0), size: d.size, seed: (r() * 1e6) | 0, ev, f };
      let reg = null;
      if (d.part === 'datta') {
        reg = CH.Score.registration(cl, { motif: d.motif, ax, ay, size: d.size });
        if (reg.perfect && reg.near && !loose) { x = reg.near.x + (r() - 0.5) * 1.6; y = reg.near.y + (r() - 0.5) * 1.6; } // a good eye lands inside the line
      }
      const gA = r() * TAU, gM = d.size * (0.015 + r() * 0.015);
      Object.assign(p, { x, y, alpha: ev.alpha, mottle: ev.mottle, speckle: ev.speckle, halo: ev.halo, pale: ev.pale,
        ghost: ev.ghost ? { dx: Math.cos(gA) * gM, dy: Math.sin(gA) * gM } : null, q: ev.q * (reg ? reg.q : 1), reg,
        sawdust: b.paste === 'dabu' ? 0 : undefined, round: this.round, dipsBefore: cl.dips.length });
      // the faults the eye can name, for Dadosa and for the seals
      if (ev.ghost) f.push('ghost');
      if (ev.band === 'smudge') f.push('smudge'); else if (ev.band === 'thirsty') f.push('thirsty'); else if (ev.band === 'light') f.push('light');
      if (ev.pale) { const c = Math.cos(p.rot), s = Math.sin(p.rot), qx = ev.pale.qx * c - ev.pale.qy * s, qy = ev.pale.qx * s + ev.pale.qy * c; p.paleAt = [Math.sign(qx), Math.sign(qy)]; f.push('pale'); }
      if (ev.press < 0.9) f.push('weak');
      if (reg && reg.q <= 0.6) f.push('offRegister');
      if (loose) { p.q *= 0.82; f.push('slid'); }
      if (b.thin > 0.05) { p.speckle = Math.min(0.9, (p.speckle || 0) + b.thin); p.q *= 1 - Math.min(0.35, b.thin * 0.5); f.push('thin'); }
      if (b.stiff > 0.3) { p.speckle = Math.min(0.9, (p.speckle || 0) + b.stiff * 0.5); p.mottle += 0.2; p.q *= 1 - (b.stiff - 0.3) * 0.7; f.push('stiff'); }
      if (b.clog > 0.5) { p.clog = b.clog; p.q *= 1 - (b.clog - 0.5) * 0.8; f.push('clog'); }
      if (this.order.rotate) { // the block turned the wrong way for its place
        let best = null, bd = d.size * 0.5; for (const s of this.order.slots) if (s.motif === d.motif && s.part === d.part && (s.round || 1) === this.round) { const e = Math.hypot(s.x - ax, s.y - ay); if (e < bd) { bd = e; best = s; } }
        if (best && angDiff(b.rot, best.rot || 0) > 0.3 && !CH.TILE.has(d.motif)) { f.push('turned'); }
      }
      this.wetRule(p);
      this.applyRules(p, b);
      cl.add(p); this.stats.stamps++; this.undoLeft = 2; // a new print: two steps back are open again
      b.clog = Math.min(1, b.clog + (b.paste === 'dabu' ? 0.12 : 0.085) * this.L1('clog'));
      b.load = Math.max(0, L - 0.3); b.dabsSince = 0; b.strikes = []; b.ghost = false; b.lift = 0;
      sfx('lift', { load: L, printed: true });
      this.react(p.kind || this.kindOf(p)); CH.UI.hud.update();
      if (CH.Teach) { CH.Teach.event('printed', this); if (b.clog > 0.45) CH.Teach.event('clog', this); if (f.some(k => ['ghost', 'smudge', 'bleed'].includes(k))) CH.Teach.event('badprint', this); }
      return p;
    },
    /** Paste runs into a print that is still wet: a datta laid on a wet rekh, or a block over a wet edge. */
    wetRule(p) {
      const now = App.t;
      for (const q of this.cloth.prints) {
        if (q.pre || q.spot || now - q.time > this.wetS) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y), lim = (q.size + p.size) / 2 * (CH.TILE.has(p.motif) ? 0.95 : 0.6);
        const onIt = p.part === 'datta' && q.part === 'rekh' && q.motif === p.motif && d < p.size * 0.25;
        if (onIt || d < lim) { p.halo = true; p.bleed = Math.max(p.bleed || 1, 1.6); p.q *= 0.72; p.f.push('bleed'); p.kind = 'wet'; if (CH.Teach) CH.Teach.event('bleed', this); return; }
      }
    },
    kindOf(p) {
      const ev = p.ev, f = p.f || [];
      if (ev.ghost) return 'ghost';
      if (ev.band === 'smudge') return 'smudge';
      if (ev.band === 'thirsty') return 'thirsty';
      if (f.includes('clog')) return 'clog';
      if (f.includes('slid')) return 'slid';
      if (f.includes('thin')) return 'thin';
      if (f.includes('turned')) return 'turned';
      if (ev.pale) return 'pale';
      if (p.reg && p.reg.q <= 0.6) return 'offRegister';
      if (p.reg && p.reg.perfect) return this.rnd() < 0.5 ? 'register' : null;
      if (p.q >= 0.9) return this.rnd() < 0.25 ? 'great' : null;
      return null;
    },
    react(kind) {
      if (!kind || !T().reactions[kind]) return;
      const now = App.t, L = this.lastReact;
      if (now - L.t < 2.2 || (kind === L.kind && now - L.t < 6)) return;
      this.lastReact = { t: now, kind };
      CH.UI.toast(U.pick(T().reactions[kind], this.rnd), 'dadosa');
    },
    hint(text) { CH.UI.toast(text, null); },
    rotate(dir = 1) {
      const b = this.b; if (b.state === 'cloth' && b.strikes.length) { this.hint(T().hints.liftFirst); return; }
      b.rot = (((b.rot + dir * Math.PI / 2) % TAU) + TAU) % TAU; b.turnT = App.t; sfx('ui', 'tap');
    },
    /** Take back the last print of this round. Two in a row at most; the next print opens two again. */
    canUndo() { const b = this.b; return this.undoLeft > 0 || !!(b && b.state === 'cloth' && b.strikes.length); },
    undo() {
      const b = this.b; if (b && b.state === 'cloth' && b.strikes.length) this.commit(b); // the print being struck counts as the last one
      if (!(this.undoLeft > 0)) return false;
      const cl = this.cloth; let i = cl.prints.length - 1; while (i >= 0 && cl.prints[i].spot) i--; // drops shaken onto the cloth stay
      const p = cl.prints[i]; if (!p || p.pre || (p.round || 1) !== this.round) return false;
      cl.prints.splice(i, 1); cl.touch(); this.undoLeft--; this.stats.undos = (this.stats.undos || 0) + 1;
      if (b && b.state === 'cloth') { b.state = 'tray'; b.tray = b.def.tray; b.strikes = []; } // off the cloth it was printing
      sfx('ui', 'back'); CH.UI.hud.update(); return true;
    },
    freshCloth() { const b = this.b; if (b.state === 'cloth' && b.strikes.length) this.commit(b); CH.Flow.freshCloth(this.cloth); },
    mine() { return this.cloth.prints.filter(p => !p.pre && !p.spot && (p.round || 1) === this.round); },
    done() {
      const b = this.b; if (b.state === 'cloth' && b.strikes.length) this.commit(b);
      if (!this.mine().length) { this.hint(T().hints.nothing); return; }
      CH.Flow.prepare(this.cloth);
      if (CH.Flow.peek() === 'sawdust') CH.Flow.skip(); // sawdust goes on at the table, while the dabu is wet
      CH.Flow.continue();
    },
    /** Order 10: give up on hiding by hand and send the whole jajam into the indigo. */
    overdye() {
      const b = this.b; if (b.state === 'cloth' && b.strikes.length) this.commit(b);
      CH.Flow.prepare(this.cloth); CH.Flow.insert('vat'); CH.sfx('overdye'); CH.Flow.continue();
    },
    /** Sawdust from the bowl, carried across the cloth by the finger. It sticks to wet dabu only. */
    sprinkle(x, y) {
      const prev = this.sawPrev; if (!prev) return; this.sawPrev = { x, y };
      const d = Math.hypot(x - prev.x, y - prev.y); if (d < 0.5) return;
      this.sawSpeed = Math.min(1, (this.sawSpeed || 0) + d / 120);
      const n = Math.max(1, Math.ceil(d / 10)), skin = SKIN_S / Math.max(0.5, this.L1('saw')), now = App.t;
      for (let i = 1; i <= n; i++) {
        const px = U.lerp(prev.x, x, i / n), py = U.lerp(prev.y, y, i / n), ux = (px - this.cr.x) / this.k, uy = (py - this.cr.y) / this.k, du = d / n / this.k;
        for (const p of this.cloth.prints) if (p.paste === 'dabu' && Math.hypot(p.x - ux, p.y - uy) < p.size * 0.62) {
          if (now - p.time > skin) { if (!p.skinned) { p.skinned = true; this.react('skinned'); } continue; }
          p.sawdust = Math.min(1, (p.sawdust || 0) + du / (p.size * 1.2));
        }
        if (U.inRect(px, py, this.cr)) this.cloth.sprinkle(ux, uy, 46, Math.min(40, Math.round(d / n * 1.2)), this.rnd);
      }
      for (let i = 0; i < Math.min(10, d / 3); i++) this.fx.push({ k: 'saw', x: x + (this.rnd() - 0.5) * 30, y: y - 10 - this.rnd() * 10, vx: (this.rnd() - 0.5) * 40, vy: 40 + this.rnd() * 80, life: 0.35 + this.rnd() * 0.3, t: 0, c: U.pick(['#C8A97A', '#B8955F', '#D8BE8E'], this.rnd) });
    },

    // ---------------- frame
    update(dt) {
      this.idle += dt;
      for (const t of this.trays) {
        t.press = Math.max(0, t.press - dt * 3);
        if (!this.scraping || this.trays[this.scraping.j] !== t) t.scr = Math.max(0, t.scr - dt * 4);
        if (t.paste === 'dabu') t.stiff = Math.min(1, t.stiff + dt / 70 * this.L1('dabu')); // dabu tires in its tray
      }
      for (const b of this.blocks) {
        b.press = Math.max(0, b.press - dt * 7);
        b.lift = U.lerp(b.lift, b.state === 'held' ? 1 : b.state === 'tray' || b.state === 'waste' ? 0.15 : 0, 1 - Math.exp(-dt * 16));
        const h = this.blockHome(b), f = b.state === 'held' || b.dx == null ? 1 : 1 - Math.exp(-dt * 18);
        b.dx = b.dx == null ? h.x : U.lerp(b.dx, h.x, f); b.dy = b.dy == null ? h.y : U.lerp(b.dy, h.y, f);
        const dr = ((b.rot - b.rotShown + Math.PI * 3) % TAU) - Math.PI; b.rotShown += dr * (CH.save.settings.reduced ? 1 : 1 - Math.exp(-dt * 13));
        if (b.load > 1 && b.state !== 'rack' && this.rnd() < dt * 2.5) { const bp = this.shownPx(b); this.fx.push({ k: 'drip', x: b.dx + (this.rnd() - 0.5) * bp * 0.8, y: b.dy + bp * 0.45, vx: 0, vy: 30, life: 0.5, t: 0, c: PASTE_INK[b.paste] }); }
      }
      this.shake = Math.max(0, (this.shake || 0) - dt * 9);
      if (this.cloth.damp) this.cloth.dryT += dt; // the sun keeps working while you print
      this.fx = this.fx.filter(p => (p.t += dt) < p.life);
      for (const p of this.fx) { if (p.k === 'drop') continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= p.k === 'saw' || p.k === 'drip' ? 1 : p.k === 'splash' ? 1 : 0.9; if (p.k === 'splash') p.vy += 300 * dt; }
      if (this.sawing) { this.sawSpeed = Math.max(0, (this.sawSpeed || 0) - dt * 2.5); sfx('sawdust', this.sawSpeed); }
      if (this.mine().some(p => Math.max(0, App.t - p.time) < this.wetS)) this.cloth.touch(); // wet prints keep the cloth moving
      this.tutorial();
      if (this.idle > 14 && !this.nudge) this.nudge = this.nextNudge();
      if (CH.Ambient) CH.Ambient.update(dt, this);
    },
    /** After a long pause: a ring where to look next, no words. */
    nextNudge() {
      const b = this.b;
      if (b.state === 'cloth' && b.strikes.length) return { x: b.dx, y: b.dy, r: this.bpxOf(b) * 0.4 };
      if (b.load < 0.3) { const t = this.trays[b.tray]; return t.level < 0.35 ? { x: t.row.x + t.row.w / 2, y: t.row.y + t.row.h / 2, r: t.w * 0.5 } : { x: t.x + t.w / 2, y: t.y + t.h / 2, r: t.w * 0.5 }; }
      if (b.load > 1) { const r = this.band.items.waste; return { x: r.x + r.w / 2, y: r.y + r.h / 2, r: r.h * 0.8 }; }
      const left = this.order.slots.find(s => (s.round || 1) === this.round && !this.cloth.prints.some(p => !p.pre && p.motif === s.motif && p.part === s.part && Math.hypot(p.ax - s.x, p.ay - s.y) < s.size * 0.3));
      if (left && !this.order.rescue) return { x: this.cr.x + left.x * this.k, y: this.cr.y + left.y * this.k, r: left.size * this.k * 0.5 };
      return null;
    },
    tutorial() {
      if (!this.order.tutorial) return;
      const b = this.b, n = this.mine().length, tt = T().tutorial;
      let step = n >= 1 ? (n === 1 && App.t - this.cloth.prints[0].time < 4.5 ? 'more' : null) : b.state === 'cloth' && b.strikes.length >= 2 ? 'lift'
        : b.state === 'cloth' ? 'strike' : b.load >= 0.6 ? 'place' : 'ink';
      if (b.state === 'held' && n === 0) step = b.load >= 0.6 ? 'place' : 'ink';
      if (step !== this.tutStep) { this.tutStep = step; CH.UI.prompt(step ? tt[step] : null); }
    },
    draw(ctx, GW, H) {
      const SC = CH.scenes(), sh = this.shake ? (Math.random() - 0.5) * 2.2 * this.shake : 0;
      ctx.save(); ctx.translate(0, sh);
      if (!(SC && SC.table && CH.tryDraw(() => SC.table(ctx, GW, H, this.L)))) this.fbTable(ctx, GW, H);
      if (CH.Ambient) CH.Ambient.under(ctx, GW, H, this);
      const cr = this.cr; this.cloth.draw(ctx, cr.x, cr.y, cr.w, cr.h);
      this.drawWet(ctx); this.drawCorners(ctx);
      if (this.showTarget) { ctx.save(); ctx.globalAlpha = 0.45; if (!this.tgt) this.tgt = CH.Score.targetCloth(this.order); this.tgt.boil = 0; this.tgt.dips = []; this.tgt.draw(ctx, cr.x, cr.y, cr.w, cr.h); ctx.restore(); }
      this.drawBand(ctx);
      this.trays.forEach(t => {
        if (!(SC && SC.tray && CH.tryDraw(() => SC.tray(ctx, t.x, t.y, t.w, t.h, t.paste === 'iron' ? 'kashish' : t.paste, { wet: t.level * (1 - 0.55 * t.stiff), press: t.press, t: App.t, label: false })))) this.fbTray(ctx, t);
        this.drawTrayState(ctx, t);
      });
      this.drawRack(ctx);
      for (const b of this.blocks) if (b.state !== 'rack' && b !== this.held) this.drawBlock(ctx, b);
      this.trays.forEach(t => this.drawScraper(ctx, t));
      if (this.held) this.drawBlock(ctx, this.held);
      this.drawFx(ctx);
      this.drawTutorial(ctx); this.drawNudge(ctx);
      if (CH.Ambient) CH.Ambient.over(ctx, GW, H, this);
      if (CH.Teach) CH.Teach.draw(ctx, this);
      ctx.restore();
    },
    /** Fresh paste glistens, then dries matte. */
    drawWet(ctx) {
      if (CH.save.settings.reduced && false) return;
      const now = App.t, kp = this.cr.w * App.dpr / 1000, cl = this.cloth;
      for (const p of cl.prints) {
        if (p.pre || p.paste === 'dabu') continue; const age = now - p.time; if (age < 0 || age > this.wetS) continue;
        const a = 0.28 * (1 - age / this.wetS), M = cl.maskFor(p, kp), sd = M.width / App.dpr;
        const x = this.cr.x + p.x * this.k - sd / 2, y = this.cr.y + p.y * this.k - sd / 2;
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.drawImage(cl._tint(M, '#FFF6E8', a), 0, 0, M.width, M.width, x - 0.8, y - 1, sd, sd); ctx.restore();
      }
      for (const p of cl.prints) { // wet dabu: a dull sheen until it skins over
        if (p.paste !== 'dabu' || p.pre) continue; const age = now - p.time, skin = SKIN_S / Math.max(0.5, this.L1('saw')); if (age > skin) continue;
        const M = cl.maskFor(p, kp), sd = M.width / App.dpr, x = this.cr.x + p.x * this.k - sd / 2, y = this.cr.y + p.y * this.k - sd / 2;
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.drawImage(cl._tint(M, '#E9E2D6', 0.22 * (1 - age / skin)), 0, 0, M.width, M.width, x, y - 1, sd, sd); ctx.restore();
      }
    },
    /** Pinned corners show a brass pin; a loose corner curls up off the pad. */
    drawCorners(ctx) {
      const c = this.cr, P = [[c.x, c.y, 1, 1], [c.x + c.w, c.y, -1, 1], [c.x + c.w, c.y + c.h, -1, -1], [c.x, c.y + c.h, 1, -1]], t = App.t;
      P.forEach(([x, y, sx, sy], i) => {
        if (this.cloth.pins[i]) {
          if (!lvl(this.order, 'pins')) return;
          ctx.fillStyle = 'rgba(30,15,5,0.35)'; ctx.beginPath(); ctx.arc(x + sx * 7 + 1, y + sy * 7 + 1.4, 3.6, 0, TAU); ctx.fill();
          ctx.fillStyle = '#9C7A34'; ctx.beginPath(); ctx.arc(x + sx * 7, y + sy * 7, 3.4, 0, TAU); ctx.fill();
          ctx.fillStyle = '#E2C36A'; ctx.beginPath(); ctx.arc(x + sx * 7 - 0.7, y + sy * 7 - 0.7, 2, 0, TAU); ctx.fill();
          return;
        }
        const s = 22 + Math.sin(t * 2 + i) * 1.2; // the curl: a fold of the cloth's back, with its shadow on the pad
        ctx.save(); ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * s * 1.15, y); ctx.lineTo(x, y + sy * s * 1.15); ctx.closePath(); ctx.fill();
        ctx.fillStyle = U.mixHex(this.cloth.ground, '#000000', 0.12); ctx.beginPath(); ctx.moveTo(x + sx * s, y); ctx.lineTo(x + sx * s * 0.25, y + sy * s * 0.25); ctx.lineTo(x, y + sy * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = U.mixHex(this.cloth.ground, '#6B4226', 0.55); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * s, y); ctx.lineTo(x, y + sy * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(214,180,90,' + (0.55 + 0.35 * Math.sin(t * 4 + i)) + ')'; ctx.beginPath(); ctx.arc(x + sx * 5, y + sy * 5, 2.2, 0, TAU); ctx.fill(); // where the pin goes
        ctx.restore();
      });
    },
    /** The table's edge: the waste cloth (the last spoiled cloth, or old waste), the rinse bowl, the sawdust. */
    drawBand(ctx) {
      const B = this.band.items, t = App.t, w = B.waste, F = 'Mukta, sans-serif';
      ctx.save();
      // waste cloth
      ctx.fillStyle = 'rgba(25,12,4,0.35)'; ctx.fillRect(w.x + 2, w.y + 3, w.w, w.h);
      const sp = CH.Flow.pile && CH.Flow.pile[CH.Flow.pile.length - 1];
      if (sp) { const img = sp.compose(Math.round(w.w * App.dpr * 1.4), { final: true }); ctx.save(); ctx.beginPath(); ctx.rect(w.x, w.y, w.w, w.h); ctx.clip(); ctx.drawImage(img, w.x - w.w * 0.2, w.y - w.h * 0.6, w.w * 1.4, w.w * 1.4 / sp.aspect); ctx.restore(); }
      else { ctx.fillStyle = '#D9CFBC'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = 'rgba(90,74,58,0.12)'; for (let i = 0; i < 6; i++) ctx.fillRect(w.x + 6 + i * w.w / 6, w.y + 4, 1, w.h - 8); }
      ctx.fillStyle = 'rgba(60,40,20,0.12)'; ctx.fillRect(w.x, w.y, w.w, 3); // a crease
      const kp = w.h * 1.1 * App.dpr;
      for (const m of this.wasteMarks) { // earlier blots, fading into the waste
        const M = this.cloth.motifMask(m.motif, m.part, kp, m.rot, Math.ceil(kp * 1.7) + 2), sd = M.width / App.dpr;
        ctx.drawImage(this.cloth._tint(M, PASTE_INK[m.paste] || '#333', 0.45 * m.a), 0, 0, M.width, M.width, w.x + m.x * w.w - sd / 2, w.y + m.y * w.h - sd / 2, sd, sd);
      }
      ctx.font = '500 10px ' + F; ctx.fillStyle = 'rgba(46,42,38,0.55)'; ctx.textBaseline = 'bottom'; ctx.fillText(T().table.waste, w.x + 5, w.y + w.h - 3);
      if (B.rinse) { // a clay bowl of water
        const r = B.rinse, cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = Math.min(r.w, r.h) * 0.48;
        ctx.fillStyle = 'rgba(25,12,4,0.35)'; ctx.beginPath(); ctx.ellipse(cx + 2, cy + 3, R, R * 0.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#9A5B36'; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5E7480'; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.78, R * 0.6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(220,235,240,0.45)'; ctx.lineWidth = 1; const ph = (t * 0.6) % 1; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.7 * ph + 2, R * 0.54 * ph + 1.5, 0, 0, TAU); ctx.stroke();
        ctx.font = '500 10px ' + F; ctx.fillStyle = 'rgba(246,239,224,0.75)'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(T().table.rinse, cx, r.y + r.h + 1); ctx.textAlign = 'start';
      }
      if (B.saw) { // a basket of sawdust
        const r = B.saw, cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = Math.min(r.w, r.h) * 0.48;
        ctx.fillStyle = 'rgba(25,12,4,0.35)'; ctx.beginPath(); ctx.ellipse(cx + 2, cy + 3, R, R * 0.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7A5A2E'; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#C9A76E'; ctx.beginPath(); ctx.ellipse(cx, cy - 1, R * 0.8, R * 0.62, 0, 0, TAU); ctx.fill();
        const q = U.rng(17); ctx.fillStyle = '#A88452'; for (let i = 0; i < 40; i++) { const a = q() * TAU, d = Math.sqrt(q()) * R * 0.72; ctx.fillRect(cx + Math.cos(a) * d, cy - 1 + Math.sin(a) * d * 0.78, 1.6, 1); }
        ctx.font = '500 10px ' + F; ctx.fillStyle = 'rgba(246,239,224,0.75)'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(T().table.sawdust, cx, r.y + r.h + 1); ctx.textAlign = 'start';
      }
      ctx.restore();
    },
    /** A thin tray shows bare pad; stiff dabu shows a crust. */
    drawTrayState(ctx, t) {
      const ix = t.x + t.w * 0.12, iy = t.y + t.h * 0.14, iw = t.w * 0.76, ih = t.h * 0.72;
      const bare = U.clamp((0.55 - t.level) / 0.55), crust = t.paste === 'dabu' ? U.clamp((t.stiff - 0.2) / 0.8) : 0;
      if (bare < 0.02 && crust < 0.02) return;
      ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
      const q = U.rng(t.paste.length * 31 + 5);
      if (bare > 0.02) { ctx.fillStyle = 'rgba(205,188,160,' + (0.6 * bare) + ')'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(ix + q() * iw, iy + q() * ih, iw * (0.08 + q() * 0.14) * (0.5 + bare), ih * (0.06 + q() * 0.1) * (0.5 + bare), q() * 3, 0, TAU); ctx.fill(); } }
      if (crust > 0.02) { ctx.strokeStyle = 'rgba(120,105,88,' + (0.7 * crust) + ')'; ctx.lineWidth = 1; for (let i = 0; i < 12; i++) { const x = ix + q() * iw, y = iy + q() * ih; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (q() - 0.5) * 14, y + (q() - 0.5) * 8); ctx.stroke(); } }
      ctx.restore();
    },
    /** The scraper rests above its tray with the paste's name burnt in; drag it down over the tray to spread fresh paste. */
    drawScraper(ctx, t) {
      const r = t.row, y = r.y + 3 + t.scr * (t.h * 0.85), h = r.h - 6, x = r.x + 6, w = r.w - 12;
      const active = this.b && this.b.def.tray === this.trays.indexOf(t) && this.b.state !== 'tray';
      ctx.save();
      if (t.scr > 0.02) { ctx.fillStyle = 'rgba(0,0,0,0)'; }
      ctx.fillStyle = 'rgba(20,8,2,0.4)'; ctx.fillRect(x + 1.5, y + 2, w, h);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#A77B4F'); g.addColorStop(1, '#7A522F'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = PASTE_INK[t.paste]; ctx.fillRect(x, y + h - 3, w, 3); // the edge that touches the paste
      ctx.fillStyle = 'rgba(255,230,190,0.25)'; ctx.fillRect(x, y, w, 1);
      ctx.font = '600 12px Mukta, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#F6EFE0';
      ctx.fillText(PASTE_NAME[t.paste], x + w / 2, y + h / 2);
      if (active) { ctx.strokeStyle = 'rgba(246,239,224,' + (0.45 + 0.25 * Math.sin(App.t * 3)) + ')'; ctx.lineWidth = 2; ctx.strokeRect(t.x - 3, t.y - 3, t.w + 6, t.h + 6); }
      ctx.restore();
    },
    /** The rack: each block's carved face, its name, and a dot of the paste it takes. */
    drawRack(ctx) {
      const SC = CH.scenes(), nameOf = b => b.def.part === 'solid' ? b.def.name : b.def.part, R = this.blocks.map((b, i) => this.slotRect(i));
      // a name may use its block's column, up to the next block in the row
      const room = R.map(s => { let w = s.w + 8; for (const q of R) if (q !== s && Math.abs(q.y - s.y) < 1) w = Math.min(w, Math.abs(q.x - s.x) - 2); return w; });
      // one size for every name on the rack: the largest at which each fits its column
      let fs = 10.5;
      for (; fs > 8; fs -= 0.5) { ctx.font = `500 ${fs}px Mukta, sans-serif`; if (this.blocks.every((b, i) => ctx.measureText(nameOf(b)).width <= room[i])) break; }
      this.blocks.forEach((b, i) => {
        const s = this.slotRect(i);
        if (b.state === 'rack') {
          if (!(SC && SC.blockFace && CH.tryDraw(() => SC.blockFace(ctx, b.def.motif, b.def.part, s.x + s.w / 2, s.y + s.h / 2, s.w * 0.86, 0, { ink: b.paste ? PASTE_INK[b.paste] : null, seed: i + 3 })))) this.fbFace(ctx, b, s);
        } else { ctx.fillStyle = 'rgba(15,6,2,0.35)'; ctx.fillRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6); }
        const paste = this.order.trays[b.def.tray], name = nameOf(b), cx = s.x + s.w / 2;
        // the paste it takes: a dot on the block's top corner, so the name below has the column to itself
        ctx.save(); ctx.fillStyle = PASTE_INK[paste]; ctx.beginPath(); ctx.arc(s.x + 4, s.y + 4, 3, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(246,239,224,0.75)'; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.font = `500 ${fs}px Mukta, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = i === this.active ? '#F6EFE0' : 'rgba(246,239,224,0.72)'; ctx.fillText(name, cx, s.y + s.h + 2, room[i]);
        ctx.restore();
      });
    },
    drawFx(ctx) {
      for (const p of this.fx) {
        const a = 1 - p.t / p.life;
        if (p.k === 'saw') { ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 2, 1.4); }
        else if (p.k === 'drop') { const f = p.t / p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(U.lerp(p.x, p.tx, f), U.lerp(p.y, p.ty, f) - Math.sin(f * Math.PI) * 18, 2.4, 0, TAU); ctx.fill(); }
        else if (p.k === 'drip') { ctx.fillStyle = p.c; ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.6, 2.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
        else if (p.k === 'splash') { ctx.fillStyle = 'rgba(200,225,235,' + a * 0.8 + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, TAU); ctx.fill(); }
        else if (p.k === 'glint') { ctx.fillStyle = 'rgba(255,240,190,' + a + ')'; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
        else { ctx.fillStyle = 'rgba(240,230,210,' + (a * 0.5) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + (1 - a) * 6, 0, TAU); ctx.fill(); }
      }
    },
    /** Alignment lines while a block is held over the cloth: when its centre comes near the line of a chalk mark or of
     *  a print already down, a dotted chalk line runs across the cloth on that axis; its dots close up and turn red
     *  when it is on the line. The lines only show; the drop still lands where the hand lets go. */
    drawGuides(ctx, ux, uy) {
      const NEAR = 22, ON = 3, cr = this.cr, k = this.k, pts = [];
      for (const g of this.cloth.chalk || []) pts.push([g.x, g.y]);
      for (const q of this.cloth.prints) if (!q.spot && !q.pre) pts.push([q.ax ?? q.x, q.ay ?? q.y]);
      if (!pts.length) return;
      const best = i => { let v = null, d = NEAR; for (const p of pts) { const e = Math.abs(p[i] - (i ? uy : ux)); if (e < d) { d = e; v = p[i]; } } return v == null ? null : { v, d }; };
      const gx = best(0), gy = best(1); if (!gx && !gy) return;
      ctx.save(); ctx.beginPath(); ctx.rect(cr.x, cr.y, cr.w, cr.h); ctx.clip();
      const line = (g, vertical) => {
        const on = g.d <= ON, a = on ? 0.9 : 0.25 + 0.45 * (1 - g.d / NEAR), at = (vertical ? cr.x : cr.y) + g.v * k;
        // dotted, never solid: close is sparse pale chalk dots, on the line is closer red dots
        ctx.globalAlpha = a; ctx.strokeStyle = on ? '#A23B2A' : '#FFF8EA'; ctx.lineCap = 'round'; ctx.lineWidth = on ? 2 : 1.6; ctx.setLineDash(on ? [0.1, 4.5] : [0.1, 7]);
        ctx.beginPath(); if (vertical) { ctx.moveTo(at, cr.y); ctx.lineTo(at, cr.y + cr.h); } else { ctx.moveTo(cr.x, at); ctx.lineTo(cr.x + cr.w, at); } ctx.stroke();
        ctx.setLineDash([]); ctx.lineWidth = 1.2; // a small cross on each mark or print the line passes through
        for (const p of pts) if (Math.abs(p[vertical ? 0 : 1] - g.v) < 0.5) { const x = cr.x + p[0] * k, y = cr.y + p[1] * k, r = 3.5; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); }
      };
      if (gx) line(gx, true); if (gy) line(gy, false);
      ctx.restore();
    },
    drawBlock(ctx, b) {
      const SC = CH.scenes(), overCloth = b.state === 'held' && U.inRect(b.dx, b.dy, this.cr), s = this.shownPx(b), ink = b.paste ? PASTE_INK[b.paste] : null, rot = b.rotShown;
      const o = { ink, load: b.load, lift: b.lift, press: b.press, alpha: overCloth ? 0.3 : 1, seed: b.i + 3, clog: b.clog };
      if (!(SC && SC.block && CH.tryDraw(() => SC.block(ctx, b.def.motif, b.def.part, b.dx, b.dy, s, rot, o)))) this.fbBlock(ctx, b, o);
      const turning = App.t - b.turnT < 1.3 || angDiff(b.rot, b.rotShown) > 0.02;
      if (turning && !overCloth && SC && SC.blockFace) { // while it turns, the carved face shows through, so you see where the motif points
        const f = U.clamp(1 - (App.t - b.turnT - 0.6) / 0.7);
        ctx.save(); ctx.globalAlpha = 0.72 * f; CH.tryDraw(() => SC.blockFace(ctx, b.def.motif, b.def.part, b.dx, b.dy, s * 0.92, rot, { ink: ink, seed: b.i + 3 })); ctx.restore();
      }
      if (overCloth && b.paste) { // where it will land: the inked face shows through (seated, if it would snap)
        const M = this.cloth.motifMask(b.def.motif, b.def.part, s * App.dpr, b.rot, Math.ceil(s * App.dpr * 1.7) + 2), sd = M.width / App.dpr;
        const sn = this.snapFor(b, (b.dx - this.cr.x) / this.k, (b.dy - this.cr.y) / this.k);
        const px = sn ? this.cr.x + sn.x * this.k : b.dx, py = sn ? this.cr.y + sn.y * this.k : b.dy;
        this.drawGuides(ctx, (px - this.cr.x) / this.k, (py - this.cr.y) / this.k);
        ctx.save(); ctx.globalAlpha = sn && sn.full ? 0.8 : 0.55; ctx.drawImage(this.cloth._tint(M, ink, 1), 0, 0, M.width, M.width, px - sd / 2, py - sd / 2, sd, sd); ctx.restore();
      }
      if (b.state === 'cloth' && b.strikes.length) { // dents where the heel of the hand came down
        const c = Math.cos(b.rot), sn = Math.sin(b.rot);
        ctx.save(); for (const st of b.strikes) { const x = b.dx + (st.u * c - st.v * sn) * s, y = b.dy + (st.u * sn + st.v * c) * s;
          ctx.fillStyle = 'rgba(20,8,2,0.4)'; ctx.beginPath(); ctx.arc(x, y, Math.max(3, s * 0.07), 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x - 0.6, y - 0.6, Math.max(3, s * 0.07), 0.6, 2.6); ctx.stroke(); }
        ctx.restore();
      }
      if (b === this.b && b.state !== 'rack') { // ink gauge: a thin arc of paste around the handle
        const r = s * 0.3, L = Math.min(1.15, b.load);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,10,0.35)'; ctx.beginPath(); ctx.arc(b.dx, b.dy, r, -Math.PI / 2, TAU - Math.PI / 2); ctx.stroke();
        if (L > 0) { ctx.strokeStyle = L > 1 ? (Math.sin(App.t * 12) > 0 ? '#c0392b' : '#8e2b20') : ink || '#2E2A26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.dx, b.dy, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, L)); ctx.stroke(); }
        ctx.restore();
      }
    },
    drawNudge(ctx) {
      const n = this.nudge; if (!n) return; const t = App.t, a = 0.35 + 0.3 * Math.sin(t * 4);
      ctx.save(); ctx.strokeStyle = 'rgba(255,248,232,' + a + ')'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 4 + 3 * Math.sin(t * 4), 0, TAU); ctx.stroke(); ctx.restore();
    },
    drawTutorial(ctx) {
      const st = this.tutStep; if (!st || st === 'more') return;
      const b = this.b, h = { x: b.dx, y: b.dy }, t = App.t, slot = this.order.slots[0];
      const slotP = { x: this.cr.x + slot.x * this.k, y: this.cr.y + slot.y * this.k }, tray = this.trays[0], trayP = { x: tray.x + tray.w / 2, y: tray.y + tray.h / 2 };
      let p, tap = false;
      if (st === 'ink' || st === 'strike') { p = h; tap = true; }
      else { const [a, c] = st === 'place' ? [trayP, slotP] : [h, trayP], f = U.ease.inOut(U.clamp(((t % 1.8) - 0.2) / 1.2)); p = { x: U.lerp(a.x, c.x, f), y: U.lerp(a.y, c.y, f) }; }
      CH.Workshop.ghostHand(ctx, p, tap);
    },
    ghostHand(ctx, p, tap) {
      const t = App.t, pulse = tap ? 1 + 0.25 * Math.max(0, Math.sin(t * 9)) : 1;
      ctx.save(); ctx.globalAlpha = 0.85;
      ctx.fillStyle = 'rgba(255,248,232,0.55)'; ctx.strokeStyle = 'rgba(60,30,15,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x + 6, p.y + 10, 13 * pulse, 0, TAU); ctx.fill(); ctx.stroke();
      if (tap) { ctx.globalAlpha = 0.5 * (1 - (t * 1.5 % 1)); ctx.beginPath(); ctx.arc(p.x + 6, p.y + 10, 13 + (t * 1.5 % 1) * 26, 0, TAU); ctx.stroke(); }
      ctx.restore();
    },

    // ---------------- fallbacks (used only if the art module is missing)
    fbTable(ctx, GW, H) {
      ctx.fillStyle = '#5a3a24'; ctx.fillRect(0, 0, GW, H);
      ctx.fillStyle = '#d8ccb4'; ctx.fillRect(6, 100, GW - 12, this.bar.y - 104);
      ctx.fillStyle = '#6B4226'; ctx.fillRect(0, this.bar.y, GW, this.bar.h);
    },
    fbTray(ctx, t) { ctx.fillStyle = '#4a2a18'; ctx.fillRect(t.x, t.y, t.w, t.h); ctx.fillStyle = PASTE_INK[t.paste]; ctx.fillRect(t.x + 6, t.y + 6, t.w - 12, t.h - 12); },
    fbFace(ctx, b, s) { ctx.fillStyle = '#7a5030'; ctx.fillRect(s.x, s.y, s.w, s.h); },
    fbBlock(ctx, b, o) {
      const s = this.shownPx(b) * (1 + o.lift * 0.06 - o.press * 0.04);
      ctx.save(); ctx.globalAlpha = o.alpha; ctx.translate(b.dx, b.dy); ctx.rotate(b.rotShown);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-s / 2 + 4 + o.lift * 6, -s / 2 + 6 + o.lift * 8, s, s);
      ctx.fillStyle = '#6b4226'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.fillStyle = '#8a5a36'; ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, TAU); ctx.fill();
      ctx.restore();
    },
  };

  // ---------- two fingers: twist to turn the block (the app loop listens to one finger only)
  const touches = new Map();
  const angle = () => { const [a, b] = [...touches.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
  function onDown(e) {
    if (e.pointerType !== 'touch' || App.scene !== W) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { W.twisting = { a: angle() }; W.cancelPress(); }
  }
  function onMove(e) {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (W.twisting && touches.size === 2) { const a = angle(); let d = a - W.twisting.a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; if (W.twist(d)) W.twisting.a = a; }
  }
  function onUp(e) { touches.delete(e.pointerId); if (touches.size === 0 && W.twisting) W.twisting = null; }
  addEventListener('pointerdown', onDown, true); addEventListener('pointermove', onMove, true); addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onUp, true);
  let wheelT = 0; // a mouse wheel turns the block too
  addEventListener('wheel', e => { if (App.scene !== W || e.target !== App.cv) return; e.preventDefault(); if (performance.now() - wheelT < 180) return; wheelT = performance.now(); W.rotate(e.deltaY > 0 ? 1 : -1); }, { passive: false });
})();
