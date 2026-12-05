/* Chhaap · workshop rules beyond the basic print cycle: tiles that must join edge to edge, the neighbour
 * magnet, printing on cloth still damp from the vat, the rhythm of a long border, the order of corners and
 * edges, and the block rack for three or four blocks. Extends CH.Workshop. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx, W = CH.Workshop, TAU = Math.PI * 2;
  const T = () => window.CH_SCRIPT;
  const baseSnap = W.snapFor, baseLayout = W.layout;

  Object.assign(W, {
    /** Racks of three or four blocks stand in two columns so the trays keep their width. */
    layout() {
      baseLayout.call(this);
      const nb = this.blocks.length; if (nb < 3) { this.rack.cols = nb; return; }
      const GW = App.GW, left = CH.save.settings.left, barH = this.bar.h, btnH = 56, n = this.trays.length;
      const room = GW - 38 - n * 86 - 10 * (n - 1); // what the trays leave at their narrowest
      const one = Math.min(56, room / nb - 8), two = Math.min(56, (barH - btnH - 14) / 2 - 8, (room - 8) / 2 - 8);
      const cols = one >= two ? nb : 2, rows = Math.ceil(nb / cols), rs = Math.max(one, two), rackW = cols * (rs + 8) + 8;
      const tw = Math.min(U.clamp(this.bpx * 1.3, 86, 132), (GW - 36 - rackW - 10 * (n - 1)) / n), th = tw * 0.74;
      const cy = this.bar.y + (barH - btnH) / 2 + 6, rh = rows * (rs + 8) + 12;
      this.trays.forEach((t, i) => { t.w = tw; t.h = th; t.y = cy - th / 2; t.x = left ? GW - 14 - tw - i * (tw + 10) : 14 + i * (tw + 10); });
      this.rack = { x: left ? 14 : GW - 14 - rackW, y: cy - rh / 2, w: rackW, h: rh, rs, cols };
      this.L = { cloth: this.cr, trays: this.trays.map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h })), rack: this.rack, bar: this.bar };
    },
    slotRect(i) {
      const r = this.rack, cols = r.cols || this.blocks.length, c = i % cols, row = Math.floor(i / cols);
      return { x: r.x + 8 + c * (r.rs + 8), y: r.y + 6 + row * (r.rs + 8), w: r.rs, h: r.rs };
    },

    /** Tiles already on the cloth that a new tile of this size could join. */
    tilesOf(size) { return this.cloth.prints.filter(q => !q.pre && CH.TILE.has(q.motif) && Math.abs(q.size - size) < 1); },
    /** The free places beside the tiles already printed, edge to edge. */
    tileSpots(size) {
      const got = this.tilesOf(size), out = [];
      for (const q of got) for (const [dx, dy] of [[size, 0], [-size, 0], [0, size], [0, -size]]) {
        const x = q.ax + dx, y = q.ay + dy;
        if (x < size * 0.4 || x > 1000 - size * 0.4 || y < size * 0.4 || y > this.cloth.UH - size * 0.4) continue;
        if (got.some(o => Math.hypot(o.ax - x, o.ay - y) < size * 0.3)) continue;
        out.push({ x, y });
      }
      return out;
    },
    /** A tile is pulled the last few millimetres into line with its neighbour; the first tile of an order
     *  that teaches with chalk sits on the chalk. Everything else is the base rule. */
    snapFor(b, ux, uy) {
      const d = b.def;
      if (!d.tile) return baseSnap.call(this, b, ux, uy);
      const s = d.size, spots = this.tileSpots(s);
      if (!spots.length) {
        if (this.order.assist && CH.save.settings.assist) return baseSnap.call(this, b, ux, uy);
        if (this.cloth.chalk && this.cloth.chalk.length) { // a border starts at a chalk corner, gently
          let best = null, bd = s * 0.1; for (const c of this.cloth.chalk) { const e = Math.hypot(c.x - ux, c.y - uy); if (e < bd) { bd = e; best = c; } }
          return best ? { x: best.x, y: best.y, full: true } : null;
        }
        return null;
      }
      let best = null, bd = Infinity; for (const p of spots) { const e = Math.hypot(p.x - ux, p.y - uy); if (e < bd) { bd = e; best = p; } }
      const help = this.order.assist && CH.save.settings.assist ? 1.5 : 1; // a fingertip covers ~10 px: seat what is clearly meant
      if (bd < s * 0.12 * help) return { x: best.x, y: best.y, full: true };
      if (bd < s * 0.2 * help) return { x: U.lerp(ux, best.x, 0.5), y: U.lerp(uy, best.y, 0.5), full: false };
      return null;
    },

    /** How this print meets the tiles beside it: a white seam if it falls short, a dark double line if it overlaps. */
    joinOf(p) {
      const s = p.size; let worst = null;
      for (const q of this.tilesOf(s)) {
        const dx = p.ax - q.ax, dy = p.ay - q.ay, along = Math.abs(dx) > Math.abs(dy) ? Math.abs(dx) : Math.abs(dy), across = Math.abs(dx) > Math.abs(dy) ? Math.abs(dy) : Math.abs(dx);
        if (along < s * 0.6 || along > s * 1.4 || across > s * 0.4) continue; // not a neighbour
        const gap = (along - s) / s, slip = across / s, e = Math.max(Math.abs(gap), slip);
        if (!worst || e > worst.e) worst = { gap, slip, e };
      }
      return worst;
    },

    /** Everything a print's surroundings do to it, applied before it is laid on the cloth. */
    applyRules(p, b) {
      const d = b.def, o = this.order;
      if (d.tile) {
        const j = this.joinOf(p);
        if (j) {
          p.join = j;
          if (j.gap > 0.01 || j.slip > 0.02) { p.q *= U.clamp(1 - (Math.max(j.gap, j.slip) - 0.01) * 9, 0.35, 1); p.kind = 'seam'; }
          else if (j.gap < -0.03) { p.q *= U.clamp(1 - (-j.gap - 0.03) * 5, 0.5, 1); p.kind = 'overlap'; p.halo = true; }
          else if (this.rnd() < 0.25) p.kind = 'join';
        }
      }
      if (this.cloth.dampAt(p.x, p.y) > 0.2) { // the cloth is still wet from the vat: the paste runs into it
        p.halo = true; p.bleed = 1.4; p.q *= 0.7; p.kind = 'damp';
      }
      if (o.rhythm) {
        if (b.onBeat) { this.streak++; p.q = Math.min(1, p.q + 0.03); sfx('rhythm', this.streak); this.shimmer(p); if (this.streak === 4 || this.streak === 12) p.kind = p.kind || 'rhythm'; }
        else this.streak = 0;
        b.onBeat = false;
      }
      if (o.rule === 'corners-first' && d.motif !== 'kono' && d.tile && !this.hintOnce.corners) {
        const corners = this.cloth.prints.filter(q => q.motif === 'kono').length;
        if (corners < 4) { this.hintOnce.corners = true; this.hint(T().hints.corners); }
      }
    },
    /** The first strike of each print is heard against the courtyard's beat; on it, the hand is in time. */
    onStrike(b) {
      if (!this.order.rhythm || b.strikes.length !== 1) return;
      const beat = CH.sfx('beat'); if (!beat) { b.onBeat = false; return; }
      const ph = beat.phase, off = Math.min(ph, 1 - ph); b.onBeat = off <= 0.09;
    },
    shimmer(p) {
      if (CH.save.settings.reduced) return;
      const x = this.cr.x + p.ax * this.k, y = this.cr.y + p.ay * this.k, r = p.size * this.k * 0.5;
      for (let i = 0; i < 5; i++) { const a = this.rnd() * TAU; this.fx.push({ k: 'puff', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, life: 0.5, t: 0 }); }
    },
  });
})();
