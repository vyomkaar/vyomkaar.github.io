/* Chhaap · the workshop: the print cycle (ink → place → strike → lift), the tutorial and the sawdust step.
 * Top-down onto the printing table. Layout: order slip (DOM) on top, cloth in the middle, trays and the block
 * rack on the wooden trolley at the bottom, buttons (DOM) under them. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx, TAU = Math.PI * 2;
  const T = () => window.CH_SCRIPT;
  const PASTE_INK = { syahi: '#5A4A3A', begar: '#D9C3B0', dabu: '#4A4038', iron: '#C9C2B5' };

  const W = CH.Workshop = {
    enter(arg) {
      const order = this.order = arg.order, round = this.round = arg.round || 1;
      const want = order.slots.filter(s => (s.round || 1) === round && !order.pre?.includes(s)), seen = new Set(), chalk = [];
      if (!order.rescue) for (const s of want) { const k = Math.round(s.x) + ',' + Math.round(s.y); if (!seen.has(k)) { seen.add(k); chalk.push({ x: s.x, y: s.y, size: s.size }); } }
      this.need = want.length;
      if (arg.cloth) { this.cloth = arg.cloth; this.cloth.chalk = chalk; this.cloth.dropCache(); }
      else { this.cloth = new CH.Cloth(order, { chalk }); (order.pre || []).forEach((s, i) => { const q = this.cloth.add(this.prePrint(s, i)); q.time = -99; }); }
      this.stats = arg.stats || { stamps: 0, dabs: 0 };
      this.trays = order.trays.map(p => ({ paste: p, press: 0, wet: 1, x: 0, y: 0, w: 0, h: 0 }));
      this.blocks = order.blocks.filter(d => (d.round || 1) === round).map((def, i) => ({ def, i, state: i === 0 ? 'tray' : 'rack', tray: def.tray, rot: 0, load: 0, paste: null, dabsSince: 0, strikes: [], ghost: false, press: 0, lift: 0, x: 0, y: 0, ux: 0, uy: 0, dx: null, dy: null }));
      this.streak = 0;
      this.active = 0; this.mode = 'print'; this.fx = []; this.pressing = null; this.held = null;
      this.rnd = U.rng(order.n * 7919 + (Date.now() & 0xffff));
      this.lastReact = { t: -99, kind: '' }; this.showTarget = false; this.tutStep = null; this.hintOnce = {};
      this.layout();
      CH.UI.hud.show(order, this);
      if (!arg.cloth) CH.sfx('unroll');
      CH.sfx('ambience', 'workshop'); CH.sfx('music', 'day' + Math.min(4, order.day || 4));
      if (order.free) this.hint(T().hints.free); else if (order.overdye) setTimeout(() => { if (App.scene === this) CH.UI.toast(T().hints.overdye, 'sunita', 5); }, 9000);
    },
    exit() { CH.UI.hud.hide(); CH.UI.prompt(null); CH.sfx('sawdust', 0); },
    get b() { return this.blocks[this.active]; },
    bpxOf(b) { return b.def.size * this.k; },
    /** Drawn size: a big block resting in its tray is shown no wider than the tray, so the trays stay readable. */
    shownPx(b) { const s = this.bpxOf(b); return b.state === 'tray' ? Math.min(s, this.trays[b.tray].w * 1.02) : s; },
    /** Dadosa's own prints on the rescued jajam (and the four places his hand slipped). */
    prePrint(s, i) {
      const r = U.rng(1000 + i);
      return { motif: s.motif, part: s.part, paste: s.paste, x: s.x + (r() - 0.5) * 4, y: s.y + (r() - 0.5) * 4, ax: s.x, ay: s.y, rot: (s.rot || 0) + (r() - 0.5) * 0.05, size: s.size,
        seed: (r() * 1e6) | 0, alpha: s.smear ? 0.88 : 0.93, mottle: 0.42, speckle: 0, halo: !!s.smear, ghost: s.smear ? { dx: s.smear[0] * 0.4, dy: s.smear[1] * 0.4 } : null, pale: null, smear: s.smear || null, pre: true, q: 1 };
    },
    resize() { this.layout(); },
    layout() {
      const GW = App.GW, H = App.H, left = CH.save.settings.left;
      const top = 146, barH = U.clamp(H * 0.215, 150, 200), btnH = 56;
      this.bar = { x: 0, y: H - barH, w: GW, h: barH };
      const av = { x: 14, y: top, w: GW - 28, h: this.bar.y - top - 12 };
      let w = av.w, h = w / this.cloth.aspect; if (h > av.h) { h = av.h; w = h * this.cloth.aspect; }
      this.cr = { x: av.x + (av.w - w) / 2, y: av.y + (av.h - h) / 2, w, h }; this.k = w / 1000;
      this.bpx = this.blocks[0].def.size * this.k;
      const nb = this.blocks.length, rs = Math.min(60, (GW * 0.56 - 8) / nb - 8), rackW = nb * (rs + 8) + 8, n = this.trays.length;
      const tw = Math.min(U.clamp(this.bpx * 1.3, 86, 132), (GW - 36 - rackW - 10 * (n - 1)) / n), th = tw * 0.74;
      const cy = this.bar.y + (barH - btnH) / 2 + 6;
      this.trays.forEach((t, i) => { t.w = tw; t.h = th; t.y = cy - th / 2; t.x = left ? GW - 14 - tw - i * (tw + 10) : 14 + i * (tw + 10); });
      this.rack = { x: left ? 14 : GW - 14 - rackW, y: cy - rs / 2 - 6, w: rackW, h: rs + 12, rs };
      this.L = { cloth: this.cr, trays: this.trays.map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h })), rack: this.rack, bar: this.bar };
    },
    slotRect(i) { const r = this.rack; return { x: r.x + 8 + i * (r.rs + 8), y: r.y + 6, w: r.rs, h: r.rs }; },
    blockHome(b) {
      if (b.state === 'tray') { const t = this.trays[b.tray]; return { x: t.x + t.w / 2, y: t.y + t.h / 2 }; }
      if (b.state === 'rack') { const s = this.slotRect(b.i); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
      if (b.state === 'cloth') return { x: this.cr.x + b.ux * this.k, y: this.cr.y + b.uy * this.k };
      return { x: b.x, y: b.y };
    },
    hitBlock(b, x, y) {
      const h = this.blockHome(b), c = Math.cos(-b.rot), s = Math.sin(-b.rot), dx = x - h.x, dy = y - h.y;
      const bp = this.shownPx(b), u = (dx * c - dy * s) / bp, v = (dx * s + dy * c) / bp;
      return Math.abs(u) <= 0.58 && Math.abs(v) <= 0.58 ? { u: U.clamp(u, -0.5, 0.5), v: U.clamp(v, -0.5, 0.5) } : null;
    },

    // ---------------- input
    down(x, y) {
      if (this.mode === 'sawdust') { this.sawPrev = { x, y }; return; }
      const b = this.b;
      if ((b.state === 'cloth' || b.state === 'tray') && this.hitBlock(b, x, y)) { this.pressing = { x, y, t: App.t, b }; return; }
      for (let i = 0; i < this.blocks.length; i++) if (this.blocks[i].state === 'rack' && U.inRect(x, y, this.slotRect(i), 4)) { this.pressing = { x, y, t: App.t, rack: i }; return; }
      for (let j = 0; j < this.trays.length; j++) if (U.inRect(x, y, this.trays[j], 6)) {
        if (b.state === 'cloth' && b.strikes.length) { this.hint(T().hints.liftFirst); return; }
        if (b.state === 'rack') this.select(b.i);
        b.state = 'tray'; b.tray = j; this.dab(b); return;
      }
    },
    move(x, y) {
      if (this.mode === 'sawdust') { this.sprinkle(x, y); return; }
      const p = this.pressing;
      if (p && !p.moved && Math.hypot(x - p.x, y - p.y) > 9) {
        p.moved = true;
        if (p.rack != null) { this.select(p.rack); this.pickUp(this.b, p.x, p.y); } else this.pickUp(p.b, p.x, p.y);
      }
      if (this.held) { const b = this.held; b.x = x + b.ox; b.y = y + b.oy; }
    },
    up(x, y) {
      if (this.mode === 'sawdust') { this.sawPrev = null; return; }
      const p = this.pressing; this.pressing = null;
      if (p && !p.moved) {
        if (p.rack != null) this.select(p.rack);
        else if (p.b.state === 'cloth') this.strike(p.b, x, y);
        else if (p.b.state === 'tray') this.dab(p.b);
      }
      if (this.held) this.drop(this.held);
    },
    key(k) {
      const b = this.b;
      if (k === ' ') { if (b.state === 'cloth') { const h = this.blockHome(b), bp = this.bpxOf(b); this.strike(b, h.x + (this.rnd() - 0.5) * bp * 0.06, h.y + (this.rnd() - 0.5) * bp * 0.06); } else if (b.state === 'tray') this.dab(b); return true; }
      if (k === 'r' || k === 'R') { this.rotate(); return true; }
      if (k === 'z' || k === 'Z') { this.undo(); return true; }
      if (k === 'Enter') { this.done(); return true; }
      return false;
    },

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
      const h = this.blockHome(b); b.state = 'held'; b.ox = h.x - px; b.oy = h.y - py; b.x = h.x; b.y = h.y; this.held = b;
    },
    drop(b) {
      this.held = null; const x = b.x, y = b.y;
      for (let j = 0; j < this.trays.length; j++) if (U.inRect(x, y, this.trays[j], 26)) { b.state = 'tray'; b.tray = j; sfx('place'); return; }
      if (U.inRect(x, y, this.rack, 10)) { b.state = 'rack'; sfx('place'); return; }
      if (U.inRect(x, y, this.cr, this.bpxOf(b) * 0.3)) {
        let ux = U.clamp((x - this.cr.x) / this.k, 0, 1000), uy = U.clamp((y - this.cr.y) / this.k, 0, this.cloth.UH);
        const sn = this.snapFor(b, ux, uy); if (sn) { ux = sn.x; uy = sn.y; if (sn.full) sfx('snap'); }
        b.state = 'cloth'; b.ux = ux; b.uy = uy; b.strikes = []; b.ghost = false; sfx('place'); return;
      }
      b.state = 'tray'; sfx('place');
    },
    /** Where a drop lands. Assist snaps to chalk (orders 1–3). A datta always seats itself into a rekh it is
     *  within 8% of: a fingertip can't place to the pixel, but the eye still has to bring it close. */
    snapFor(b, ux, uy) {
      if (this.order.assist && CH.save.settings.assist) {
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
      b.paste = tr.paste; b.load = b.load >= 1 ? 1.15 : Math.min(1, b.load + 0.34);
      b.dabsSince++; this.stats.dabs++; tr.press = 1; b.press = 0.5;
      sfx('dab', b.load > 1 ? 4 : Math.min(3, b.dabsSince), tr.paste); CH.UI.hud.update();
    },
    strike(b, x, y) {
      const hit = this.hitBlock(b, x, y) || { u: 0, v: 0 };
      if (b.strikes.length >= 6) return;
      const n = b.strikes.length + 1, tut = this.order.tutorial && !this.cloth.prints.length;
      if (!tut && (n >= 4 || (n === 3 && !(Math.abs(hit.u) <= 0.1 && Math.abs(hit.v) <= 0.1) && this.rnd() < 0.25))) b.ghost = true;
      b.strikes.push(hit); b.press = 1; this.onStrike(b);
      const so = { centre: 1 - Math.min(1, Math.hypot(hit.u, hit.v) / 0.5), n, ghost: b.ghost, paste: b.paste };
      if (this.cloth.dampAt(b.ux, b.uy) > 0.2) sfx('damp', so); else sfx('strike', so); // on wet cloth the thump goes soft
      if (!CH.save.settings.reduced) this.shake = 1;
      const h = this.blockHome(b), bp = this.bpxOf(b); for (let i = 0; i < 7; i++) { const a = this.rnd() * TAU; this.fx.push({ k: 'puff', x: h.x + Math.cos(a) * bp * 0.5, y: h.y + Math.sin(a) * bp * 0.5, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, life: 0.45, t: 0 }); }
    },
    commit(b) {
      const L = b.load, cl = this.cloth, d = b.def;
      if (!b.paste || L <= 0.02) { b.strikes = []; b.ghost = false; sfx('lift', { load: 0, printed: false }); this.react('dry'); return null; }
      const forgive = this.order.tutorial && !cl.prints.length;
      const ev = forgive ? CH.Score.print([{ u: 0, v: 0 }, { u: 0, v: 0 }], U.clamp(L, 0.6, 1), false) : CH.Score.print(b.strikes, L, b.ghost);
      const r = this.rnd, ax = b.ux, ay = b.uy;
      const wob = forgive ? 0 : d.tile ? 2 : 5; let x = ax + (r() - 0.5) * wob, y = ay + (r() - 0.5) * wob;
      const p = { motif: d.motif, part: d.part, paste: b.paste, ax, ay, rot: b.rot + (r() - 0.5) * 0.052, size: d.size, seed: (r() * 1e6) | 0, ev };
      let reg = null;
      if (d.part === 'datta') {
        reg = CH.Score.registration(cl, { motif: d.motif, ax, ay, size: d.size });
        if (reg.perfect && reg.near) { x = reg.near.x + (r() - 0.5) * 1.6; y = reg.near.y + (r() - 0.5) * 1.6; } // a good eye lands inside the line
      }
      const gA = r() * TAU, gM = d.size * (0.015 + r() * 0.015);
      Object.assign(p, { x, y, alpha: ev.alpha, mottle: ev.mottle, speckle: ev.speckle, halo: ev.halo, pale: ev.pale,
        ghost: ev.ghost ? { dx: Math.cos(gA) * gM, dy: Math.sin(gA) * gM } : null, q: ev.q * (reg ? reg.q : 1), reg,
        sawdust: b.paste === 'dabu' ? 0 : undefined, round: this.round, dipsBefore: cl.dips.length });
      this.applyRules(p, b);
      cl.add(p); this.stats.stamps++;
      b.load = Math.max(0, L - 0.3); b.dabsSince = 0; b.strikes = []; b.ghost = false; b.lift = 0;
      sfx('lift', { load: L, printed: true });
      this.react(p.kind || this.kindOf(p)); CH.UI.hud.update();
      return p;
    },
    kindOf(p) {
      const ev = p.ev;
      if (ev.ghost) return 'ghost';
      if (ev.band === 'smudge') return 'smudge';
      if (ev.band === 'thirsty') return 'thirsty';
      if (ev.pale) return 'pale';
      if (p.reg && p.reg.q <= 0.6) return 'offRegister';
      if (p.reg && p.reg.perfect) return this.rnd() < 0.5 ? 'register' : null;
      if (p.q >= 0.9) return this.rnd() < 0.3 ? 'great' : null;
      return null;
    },
    react(kind) {
      if (!kind) return;
      const now = App.t, L = this.lastReact;
      if (now - L.t < 2.2 || (kind === L.kind && now - L.t < 6)) return;
      this.lastReact = { t: now, kind };
      CH.UI.toast(U.pick(T().reactions[kind], this.rnd), 'dadosa');
    },
    hint(text) { CH.UI.toast(text, null); },
    rotate() { const b = this.b; if (b.state === 'cloth' && b.strikes.length) return; b.rot = (b.rot + Math.PI / 2) % TAU; sfx('ui', 'tap'); },
    undo() {
      const last = this.cloth.prints[this.cloth.prints.length - 1];
      if (!last || last.pre || (last.round || 1) !== this.round || (this.b.state === 'cloth' && this.b.strikes.length)) return;
      this.cloth.undo(); sfx('ui', 'back'); CH.UI.hud.update();
    },
    done() {
      const b = this.b; if (b.state === 'cloth' && b.strikes.length) this.commit(b);
      if (this.mode === 'print' && !this.cloth.prints.some(p => !p.pre && (p.round || 1) === this.round)) { this.hint(T().hints.nothing); return; }
      if (this.mode === 'print') CH.Flow.prepare(this.cloth);
      if (this.mode === 'print' && CH.Flow.peek() === 'sawdust') {
        CH.Flow.skip(); this.mode = 'sawdust'; for (const bl of this.blocks) bl.state = 'rack';
        CH.UI.prompt(null); CH.UI.hud.setProcess(T().process.vat); this.hint(T().hints.sawdust); return;
      }
      if (this.mode === 'sawdust') CH.sfx('sawdust', 0);
      CH.Flow.continue();
    },
    /** Order 10: give up on hiding by hand and send the whole jajam into the indigo. */
    overdye() {
      const b = this.b; if (b.state === 'cloth' && b.strikes.length) this.commit(b);
      CH.Flow.prepare(this.cloth); CH.Flow.insert('vat'); CH.sfx('overdye'); CH.Flow.continue();
    },
    sprinkle(x, y) {
      const prev = this.sawPrev; if (!prev) return; this.sawPrev = { x, y };
      const d = Math.hypot(x - prev.x, y - prev.y); if (d < 0.5) return;
      this.sawSpeed = Math.min(1, (this.sawSpeed || 0) + d / 120);
      const n = Math.max(1, Math.ceil(d / 10)); // a fast sweep covers its whole path, not only where the move events land
      for (let i = 1; i <= n; i++) {
        const px = U.lerp(prev.x, x, i / n), py = U.lerp(prev.y, y, i / n), ux = (px - this.cr.x) / this.k, uy = (py - this.cr.y) / this.k, du = d / n / this.k;
        for (const p of this.cloth.prints) if (p.paste === 'dabu' && Math.hypot(p.x - ux, p.y - uy) < p.size * 0.62) p.sawdust = Math.min(1, (p.sawdust || 0) + du / (p.size * 1.7));
        if (U.inRect(px, py, this.cr)) this.cloth.sprinkle(ux, uy, 46, Math.min(40, Math.round(d / n * 1.2)), this.rnd);
      }
      for (let i = 0; i < Math.min(10, d / 3); i++) this.fx.push({ k: 'saw', x: x + (this.rnd() - 0.5) * 30, y: y - 10 - this.rnd() * 10, vx: (this.rnd() - 0.5) * 40, vy: 40 + this.rnd() * 80, life: 0.35 + this.rnd() * 0.3, t: 0, c: U.pick(['#C8A97A', '#B8955F', '#D8BE8E'], this.rnd) });
      const dab = this.cloth.prints.filter(p => p.paste === 'dabu'), got = dab.filter(p => p.sawdust >= 0.8).length;
      CH.UI.hud.note(got + ' / ' + dab.length + ' covered');
    },

    // ---------------- frame
    update(dt) {
      for (const t of this.trays) t.press = Math.max(0, t.press - dt * 3);
      for (const b of this.blocks) {
        b.press = Math.max(0, b.press - dt * 7);
        b.lift = U.lerp(b.lift, b.state === 'held' ? 1 : b.state === 'tray' ? 0.15 : 0, 1 - Math.exp(-dt * 16));
        const h = this.blockHome(b), f = b.state === 'held' || b.dx == null ? 1 : 1 - Math.exp(-dt * 18);
        b.dx = b.dx == null ? h.x : U.lerp(b.dx, h.x, f); b.dy = b.dy == null ? h.y : U.lerp(b.dy, h.y, f);
      }
      this.shake = Math.max(0, (this.shake || 0) - dt * 9);
      if (this.cloth.damp) this.cloth.dryT += dt; // the sun keeps working while you print
      this.fx = this.fx.filter(p => (p.t += dt) < p.life);
      for (const p of this.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= p.k === 'saw' ? 1 : 0.9; }
      if (this.mode === 'sawdust') { this.sawSpeed = Math.max(0, (this.sawSpeed || 0) - dt * 2.5); sfx('sawdust', this.sawSpeed); }
      this.tutorial();
    },
    tutorial() {
      if (!this.order.tutorial) return;
      const b = this.b, n = this.cloth.prints.length, tt = T().tutorial;
      let step = n >= 1 ? (n === 1 && App.t - this.cloth.prints[0].time < 4.5 ? 'more' : null) : b.state === 'cloth' && b.strikes.length >= 2 ? 'lift'
        : b.state === 'cloth' ? 'strike' : b.load >= 0.6 ? 'place' : 'ink';
      if (b.state === 'held' && n === 0) step = b.load >= 0.6 ? 'place' : 'ink';
      if (step !== this.tutStep) { this.tutStep = step; CH.UI.prompt(step ? tt[step] : null); }
    },
    draw(ctx, GW, H) {
      const SC = CH.scenes(), sh = this.shake ? (Math.random() - 0.5) * 2.2 * this.shake : 0;
      ctx.save(); ctx.translate(0, sh);
      if (!(SC && SC.table && CH.tryDraw(() => SC.table(ctx, GW, H, this.L)))) this.fbTable(ctx, GW, H);
      const cr = this.cr; this.cloth.draw(ctx, cr.x, cr.y, cr.w, cr.h);
      if (this.showTarget) { ctx.save(); ctx.globalAlpha = 0.45; if (!this.tgt) this.tgt = CH.Score.targetCloth(this.order); this.tgt.boil = 0; this.tgt.dips = []; this.tgt.draw(ctx, cr.x, cr.y, cr.w, cr.h); ctx.restore(); }
      for (const p of this.fx) { const a = 1 - p.t / p.life; ctx.fillStyle = p.k === 'saw' ? p.c : 'rgba(240,230,210,' + (a * 0.5) + ')'; if (p.k === 'saw') ctx.fillRect(p.x, p.y, 2, 1.4); else { ctx.beginPath(); ctx.arc(p.x, p.y, 3 + (1 - a) * 6, 0, TAU); ctx.fill(); } }
      const dim = this.mode === 'sawdust';
      ctx.globalAlpha = dim ? 0.45 : 1;
      this.trays.forEach((t, i) => { if (!(SC && SC.tray && CH.tryDraw(() => SC.tray(ctx, t.x, t.y, t.w, t.h, t.paste === 'iron' ? 'kashish' : t.paste, { wet: t.wet, press: t.press, t: App.t, label: true })))) this.fbTray(ctx, t); });
      this.blocks.forEach((b, i) => {
        if (b.state !== 'rack') return; const s = this.slotRect(i);
        if (!(SC && SC.blockFace && CH.tryDraw(() => SC.blockFace(ctx, b.def.motif, b.def.part, s.x + s.w / 2, s.y + s.h / 2, s.w * 0.86, 0, { ink: b.paste ? PASTE_INK[b.paste] : null, seed: i + 3 })))) this.fbFace(ctx, b, s);
      });
      ctx.globalAlpha = 1;
      if (!dim) for (const b of this.blocks) if (b.state !== 'rack' && b !== this.held) this.drawBlock(ctx, b);
      if (this.held) this.drawBlock(ctx, this.held);
      this.drawTutorial(ctx);
      ctx.restore();
    },
    drawBlock(ctx, b) {
      const SC = CH.scenes(), overCloth = b.state === 'held' && U.inRect(b.dx, b.dy, this.cr), s = this.shownPx(b), ink = b.paste ? PASTE_INK[b.paste] : null;
      const o = { ink, load: b.load, lift: b.lift, press: b.press, alpha: overCloth ? 0.3 : 1, seed: b.i + 3 };
      if (!(SC && SC.block && CH.tryDraw(() => SC.block(ctx, b.def.motif, b.def.part, b.dx, b.dy, s, b.rot, o)))) this.fbBlock(ctx, b, o);
      if (overCloth && b.paste) { // where it will land: the inked face shows through (seated, if it would snap)
        const M = this.cloth.motifMask(b.def.motif, b.def.part, s * App.dpr, b.rot, Math.ceil(s * App.dpr * 1.7) + 2), sd = M.width / App.dpr;
        const sn = this.snapFor(b, (b.dx - this.cr.x) / this.k, (b.dy - this.cr.y) / this.k);
        const px = sn ? this.cr.x + sn.x * this.k : b.dx, py = sn ? this.cr.y + sn.y * this.k : b.dy;
        ctx.save(); ctx.globalAlpha = sn && sn.full ? 0.8 : 0.55; ctx.drawImage(this.cloth._tint(M, ink, 1), 0, 0, M.width, M.width, px - sd / 2, py - sd / 2, sd, sd); ctx.restore();
      }
      if (b === this.b && b.state !== 'rack') { // ink gauge: a thin arc of paste around the handle
        const r = s * 0.3, L = Math.min(1.15, b.load);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,10,0.35)'; ctx.beginPath(); ctx.arc(b.dx, b.dy, r, -Math.PI / 2, TAU - Math.PI / 2); ctx.stroke();
        if (L > 0) { ctx.strokeStyle = L > 1 ? (Math.sin(App.t * 12) > 0 ? '#c0392b' : '#8e2b20') : ink || '#2E2A26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.dx, b.dy, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, L)); ctx.stroke(); }
        ctx.restore();
      }
    },
    drawTutorial(ctx) {
      const st = this.tutStep; if (!st || st === 'more') return;
      const b = this.b, h = { x: b.dx, y: b.dy }, t = App.t, slot = this.order.slots[0];
      const slotP = { x: this.cr.x + slot.x * this.k, y: this.cr.y + slot.y * this.k }, tray = this.trays[0], trayP = { x: tray.x + tray.w / 2, y: tray.y + tray.h / 2 };
      let p, tap = false;
      if (st === 'ink' || st === 'strike') { p = h; tap = true; }
      else { const [a, c] = st === 'place' ? [trayP, slotP] : [h, trayP], f = U.ease.inOut(U.clamp(((t % 1.8) - 0.2) / 1.2)); p = { x: U.lerp(a.x, c.x, f), y: U.lerp(a.y, c.y, f) }; }
      const pulse = tap ? 1 + 0.25 * Math.max(0, Math.sin(t * 9)) : 1;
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
    fbFace(ctx, b, s) { ctx.fillStyle = '#7a5030'; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.fillStyle = '#c08a5e'; ctx.font = '12px Mukta'; ctx.fillText(b.def.name, s.x + 4, s.y + s.h / 2); },
    fbBlock(ctx, b, o) {
      const s = this.bpxOf(b) * (1 + o.lift * 0.06 - o.press * 0.04);
      ctx.save(); ctx.globalAlpha = o.alpha; ctx.translate(b.dx, b.dy); ctx.rotate(b.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-s / 2 + 4 + o.lift * 6, -s / 2 + 6 + o.lift * 8, s, s);
      ctx.fillStyle = '#6b4226'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.fillStyle = '#8a5a36'; ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, TAU); ctx.fill();
      ctx.restore();
    },
  };
})();
