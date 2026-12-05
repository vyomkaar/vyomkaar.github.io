/* Chhaap · cloth: what has been printed with which paste, and how real dye chemistry turns it into colour.
 * Cloth space is 1000 units wide; height = 1000 / aspect. Every print stores its paste, so the boil, the
 * indigo vat and the dabu wash are real transformations of the same record, never colour swaps. */
(function () {
  'use strict';
  const { U } = CH;
  const TAU = Math.PI * 2;

  const INK = {
    syahi: { wet: '#5A4A3A', fixed: '#2E2A26', soft: '#4A3B30' }, // black only on harda (tannin)
    begar: { wet: '#D9C3B0', fixed: '#A23B2A' },                  // alum: red appears in the boil
    iron: { wet: '#C9C2B5', fixed: '#5A3238' },
    dabu: { wet: '#4A4038', dry: '#7A6C5C', dyed: '#2C3346' },
  };
  const GROUND = { harda: '#E3D3A0', cream: '#F1E9D8', greige: '#EDE4D3' };
  const INDIGO_STEP = '#7E9CB8', INDIGO_GREEN = '#A3B47A', INDIGO_ON_HARDA = '#8FAFB0'; // blue over yellow reads green
  const TILE = CH.TILE = new Set(['jaali', 'bel', 'leher', 'kangura', 'kono', 'chaupad']); // printed at full size: repeats join
  const DRY = 12; // seconds for washed cloth to dry from the edges to the centre
  CH.INK = INK; CH.GROUND = GROUND; CH.customMotifs = CH.customMotifs || {};
  let nextId = 1;

  class Cloth {
    constructor(order, opts = {}) {
      this.order = order; this.aspect = order.cloth.aspect;
      this.UW = 1000; this.UH = 1000 / this.aspect;
      this.groundId = order.cloth.ground; this.ground = GROUND[this.groundId] || GROUND.cream;
      this.seed = (order.n || 1) * 131 + 7;
      this.prints = [];
      this.boil = 0;          // 0..1 how far the ghan ki rangai has gone (animated by the boil scene)
      this.dips = [];         // depth fraction (0..1 from the bottom) of each indigo dip
      this.oxid = 1;          // 0..1 oxidation of the latest dip (green → blue)
      this.washDone = false;  // dabu fully washed out
      this.chalk = opts.chalk || null; // [{x,y,size}] faint guides baked into the base
      this.clean = !!opts.clean;       // scoring render: no grain/mottle noise
      this.wash = null; this.saw = null; this.WR = 256; // wash + sawdust masks (cloth-space, low-res)
      this.cache = new Map(); this.masks = new Map(); this.tints = new Map(); this.version = 1;
      this.animating = false;
      this.dryT = null;       // seconds in the sun since the last dip; null = dry
      this.pins = [true, true, true, true]; // corners pinned to the table (tl, tr, br, bl)
      this.proc = {};         // what happened in the process scenes, for the reading at the end
    }
    /** 0..1 how wet the cloth still is at (x, y): it dries from the edges inward. */
    dampAt(x, y) {
      if (this.dryT == null) return 0;
      const e = Math.min(x, this.UW - x, y, this.UH - y) / (Math.min(this.UW, this.UH) / 2);
      return U.clamp((DRY * e - this.dryT) / 2);
    }
    get damp() { return this.dryT != null && this.dryT < DRY; }
    hasPaste(p) { return this.prints.some(q => q.paste === p); }
    add(p) { p.id = nextId++; p.time = CH.App.t; this.prints.push(p); this.touch(); return p; }
    touch() { this.version++; }

    // ----- wash and sawdust masks (cloth units)
    _maskCanvas() { return U.canvas(this.WR, Math.round(this.WR / this.aspect)); }
    rub(ux, uy, r, strength) {
      if (!this.wash) this.wash = this._maskCanvas();
      const c = this.wash.getContext('2d'), s = this.WR / this.UW, g = c.createRadialGradient(ux * s, uy * s, 0, ux * s, uy * s, r * s);
      g.addColorStop(0, 'rgba(255,255,255,' + U.clamp(strength) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(ux * s, uy * s, r * s, 0, TAU); c.fill(); this.touch();
    }
    sprinkle(ux, uy, r, n, rnd) {
      if (!this.saw) this.saw = this._maskCanvas();
      const c = this.saw.getContext('2d'), s = this.WR / this.UW;
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, x = (ux + Math.cos(a) * d) * s, y = (uy + Math.sin(a) * d) * s;
        c.fillStyle = U.pick(['#C8A97A', '#B8955F', '#D8BE8E', '#A88452'], rnd); c.fillRect(x, y, 0.6 + rnd() * 1.1, 0.5 + rnd() * 0.8);
      }
      this.touch();
    }
    /** Share of the dabu area that has been washed (0..1), sampled at low resolution. */
    washedFraction() {
      if (this.washDone) return 1;
      const dab = this.prints.filter(p => p.paste === 'dabu'); if (!dab.length) return 1;
      const W = 64, H = Math.round(64 / this.aspect), k = W / this.UW;
      const m = U.canvas(W, H), c = m.getContext('2d');
      for (const p of dab) c.drawImage(this.maskFor(p, k), p.x * k - this._side(p, k) / 2, p.y * k - this._side(p, k) / 2);
      const md = c.getImageData(0, 0, W, H).data;
      let wd = null; if (this.wash) { const w = U.canvas(W, H), wc = w.getContext('2d'); wc.drawImage(this.wash, 0, 0, W, H); wd = wc.getImageData(0, 0, W, H).data; }
      let tot = 0, got = 0;
      for (let i = 3; i < md.length; i += 4) { const a = md[i] / 255; if (a < 0.2) continue; tot += a; got += a * (wd ? Math.min(1, wd[i] / 255 / 0.7) : 0); }
      return tot ? got / tot : 1;
    }

    // ----- print masks
    _side(p, k) { return Math.ceil(p.size * k * 1.7) + 2; }
    motifMask(motif, part, px, rot, side) {
      const own = CH.customMotifs[motif], key = motif + (own ? own.v : '') + '|' + part + '|' + px.toFixed(1) + '|' + rot.toFixed(3) + '|' + side;
      let m = this.masks.get(key); if (m) return m;
      m = U.canvas(side, side); const c = m.getContext('2d'), A = CH.art(), sc = TILE.has(motif) ? 1 : 0.86;
      c.translate(side / 2, side / 2); c.rotate(rot); c.scale(px * sc, px * sc);
      c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.lineCap = 'round';
      if (motif === 'drop') { // a drop of paste flicked off a block: a splash and a few satellites
        const q = U.rng(Math.round(px * 7) + 3); c.beginPath(); c.ellipse(0, 0, 0.22, 0.17, q(), 0, TAU); c.fill();
        for (let i = 0; i < 5; i++) { const a = q() * TAU, d = 0.25 + q() * 0.18; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.03 + q() * 0.05, 0, TAU); c.fill(); }
      } else if (own) CH.tryDraw(() => own(c, part));
      else if (!(A && A.motifs && A.motifs[motif] && CH.tryDraw(() => A.motifs[motif](c, part)))) { // fallback: a simple rosette
        c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 0.3 + 0.12, Math.sin(a) * 0.3); c.arc(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.12, 0, TAU); }
        if (part !== 'rekh') { c.moveTo(0.18, 0); c.arc(0, 0, 0.18, 0, TAU); } c.fill();
      }
      this.masks.set(key, m); return m;
    }
    /** Alpha mask of one print (white), with every quality fault baked in: halo, ghost, mottle, thirst, pale corner. */
    maskFor(p, k) {
      const key = p.id + '@' + k.toFixed(4); let F = this.masks.get(key); if (F) return F;
      const s = p.size * k, side = this._side(p, k), M0 = this.motifMask(p.motif, p.part, s, p.rot, side);
      F = U.canvas(side, side); const f = F.getContext('2d'), A = CH.art();
      if (p.smear) { const n = 14; for (let i = n; i >= 1; i--) { f.globalAlpha = 0.55 * (1 - i / (n + 1)); f.drawImage(M0, p.smear[0] * k * i / n, p.smear[1] * k * i / n); } } // a slipped hand drags the print
      if (p.halo) { const b = p.bleed || 1; f.globalAlpha = 0.17 * Math.min(1.5, b); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = s * 0.035 * b; f.drawImage(M0, Math.cos(a) * r, Math.sin(a) * r); } }
      if (p.ghost) { f.globalAlpha = 0.38; f.drawImage(M0, p.ghost.dx * k, p.ghost.dy * k); }
      f.globalAlpha = 1; f.drawImage(M0, 0, 0);
      if (p.clog > 0.5) { const r = s * 0.02 * (p.clog - 0.4) * 2.2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; f.drawImage(M0, Math.cos(a) * r, Math.sin(a) * r); } } // a clogged block: the fine lines fill in
      if (!this.clean && A && A.patternFill && A.tiles) {
        CH.tryDraw(() => {
          A.patternFill(f, A.tiles.mottle(), p.seed, p.mottle, 'destination-out');
          if (p.speckle > 0) A.patternFill(f, A.tiles.grain(), p.seed + 3, p.speckle, 'destination-out', 0.8);
        });
      } else if (p.speckle > 0) { f.globalCompositeOperation = 'destination-out'; f.globalAlpha = p.speckle * 0.5; f.fillStyle = '#000'; f.fillRect(0, 0, side, side); }
      if (p.pale) { // the hungry corner, rotated with the block
        const c = Math.cos(p.rot), sn = Math.sin(p.rot), lx = p.pale.qx * s * 0.5, ly = p.pale.qy * s * 0.5;
        const cx = side / 2 + lx * c - ly * sn, cy = side / 2 + lx * sn + ly * c, g = f.createRadialGradient(cx, cy, 0, cx, cy, s * 0.9);
        g.addColorStop(0, 'rgba(0,0,0,' + U.clamp(p.pale.amt) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
        f.globalCompositeOperation = 'destination-out'; f.globalAlpha = 1; f.fillStyle = g; f.fillRect(0, 0, side, side);
      }
      this.masks.set(key, F); return F;
    }

    /** Dabu without sawdust sticks and cracks in the vat: the resist gets holes and the blue creeps in. */
    crackedMask(p, k, saw) {
      const key = 'crack' + p.id + '@' + k.toFixed(4) + '|' + saw.toFixed(1); let C = this.masks.get(key); if (C) return C;
      const M = this.maskFor(p, k); C = U.canvas(M.width, M.height); const c = C.getContext('2d'), A = CH.art();
      c.drawImage(M, 0, 0); const amt = U.clamp((0.75 - saw) * 1.6 + 0.2);
      if (A && A.patternFill && A.tiles) CH.tryDraw(() => { A.patternFill(c, A.tiles.cloud(), p.seed + 11, amt, 'destination-out', 0.5); A.patternFill(c, A.tiles.mottle(), p.seed + 12, amt * 0.8, 'destination-out'); });
      else { c.globalCompositeOperation = 'destination-out'; c.globalAlpha = amt * 0.5; c.fillRect(0, 0, C.width, C.height); }
      this.masks.set(key, C); return C;
    }

    // ----- colour of a print given the chemistry so far
    boilAt(p) { return Math.round(U.clamp(this.boil * 1.6 - (p.y / this.UH) * 0.6) * 24) / 24; } // the red rises as a wave, top to bottom (in steps, so a print re-tints only when its colour moves)
    colourOf(p, final) {
      if (p.paste === 'syahi') {
        const tgt = this.groundId === 'harda' ? INK.syahi.fixed : INK.syahi.soft;
        const t = final ? 1 : Math.round(U.clamp((CH.App.t - p.time) / 0.9) * 16) / 16;
        return U.mixHex(INK.syahi.wet, tgt, t);
      }
      if (p.paste === 'begar') { const fixed = this.tone && this.tone.dull ? U.mixHex(INK.begar.fixed, '#8C5A4C', U.clamp(this.tone.dull * 1.2)) : INK.begar.fixed; return U.mixHex(INK.begar.wet, fixed, final ? (this.boil > 0 ? 1 : 0) : this.boilAt(p)); }
      if (p.paste === 'iron') return U.mixHex(INK.iron.wet, INK.iron.fixed, final ? (this.boil > 0 ? 1 : 0) : this.boilAt(p));
      return INK.syahi.fixed;
    }
    isAnimating() {
      if (this.animating || this.oxid < 1 || this.damp) return true;
      for (const p of this.prints) if (p.paste === 'syahi' && CH.App.t - p.time < 1) return true;
      return false;
    }

    // ----- composition
    _base(pw, ph) {
      const key = 'base' + pw; let b = this.cache.get(key); if (b) return b;
      b = U.canvas(pw, ph); const c = b.getContext('2d'), A = CH.art();
      c.fillStyle = this.ground; c.fillRect(0, 0, pw, ph);
      if (!this.clean && A && A.clothWeave) CH.tryDraw(() => A.clothWeave(c, pw, ph, this.ground, this.seed, { weave: 0.7 }));
      if (this.chalk) { // chalk guides: dotted rings and a small cross where each print should land
        const k = pw / this.UW; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = Math.max(1, k * 3); c.setLineDash([k * 6, k * 10]);
        for (const g of this.chalk) { c.beginPath(); c.arc(g.x * k, g.y * k, g.size * k * 0.44, 0, TAU); c.stroke(); }
        c.setLineDash([]); c.lineWidth = Math.max(1, k * 3.4); c.strokeStyle = 'rgba(255,255,255,0.62)';
        for (const g of this.chalk) { const x = g.x * k, y = g.y * k, r = k * 13; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.72)'; // where the block's top should point, on orders where it turns
        for (const g of this.chalk) if (g.rot != null) { const a = g.rot - Math.PI / 2, r = g.size * k * 0.44, x = g.x * k + Math.cos(a) * r, y = g.y * k + Math.sin(a) * r, s = k * 16, n = a + Math.PI / 2;
          c.beginPath(); c.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.lineTo(x + Math.cos(n) * s * 0.7, y + Math.sin(n) * s * 0.7); c.lineTo(x - Math.cos(n) * s * 0.7, y - Math.sin(n) * s * 0.7); c.closePath(); c.fill(); }
        this._chalkAreas(c, k, pw, ph);
      }
      this.cache.set(key, b); return b;
    }
    _chalkAreas(c, k, pw, ph) { // the kurta cloth's two halves; the odhni's field, border and pallu
      const cl = this.order.cloth, dark = this.groundId !== 'harda'; c.save(); c.strokeStyle = dark ? 'rgba(110,88,64,0.4)' : 'rgba(255,255,255,0.55)'; c.fillStyle = dark ? 'rgba(110,88,64,0.55)' : 'rgba(255,255,255,0.7)'; c.lineWidth = Math.max(1, k * 3); c.setLineDash([k * 10, k * 12]);
      if (cl.halves) {
        c.beginPath(); c.moveTo(0, ph / 2); c.lineTo(pw, ph / 2); c.stroke();
        c.font = Math.round(k * 44) + 'px Martel, Georgia, serif'; c.textAlign = 'center';
        c.fillText(cl.halves[0], pw / 2, ph / 2 - k * 24); c.fillText(cl.halves[1], pw / 2, ph / 2 + k * 60);
      }
      if (cl.areas) { const b = 125 * k, pl = 300 * k; c.strokeRect(b, b, pw - 2 * b, ph - 2 * b); c.beginPath(); c.moveTo(b, pl); c.lineTo(pw - b, pl); c.moveTo(b, ph - pl); c.lineTo(pw - b, ph - pl); c.stroke(); }
      c.restore();
    }
    _place(c, M, p, k, side) { const sd = side || M.width; c.drawImage(M, 0, 0, sd, sd, p.x * k - sd / 2, p.y * k - sd / 2, sd, sd); }
    _tint(M, colour, alpha) {
      const t = this._tmp && this._tmp.width >= M.width && this._tmp.height >= M.height ? this._tmp : (this._tmp = U.canvas(M.width, M.height));
      const c = t.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, t.width, t.height);
      c.drawImage(M, 0, 0); c.globalCompositeOperation = 'source-in'; c.globalAlpha = alpha; c.fillStyle = colour; c.fillRect(0, 0, M.width, M.height);
      return t;
    }
    /** A print's mask in its colour, kept until the colour or the size changes: while the cloth animates,
     *  only the prints whose colour is moving are tinted again, not all of them every frame. */
    _tinted(p, M, colour, alpha, pw) {
      const id = p.id + ':' + pw, key = colour + alpha + ':' + M.width; let e = this.tints.get(id);
      if (e && e.key === key) return e.cv;
      if (!e || e.cv.width !== M.width || e.cv.height !== M.height) { e = { cv: U.canvas(M.width, M.height) }; this.tints.set(id, e); }
      const c = e.cv.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, M.width, M.height);
      c.drawImage(M, 0, 0); c.globalCompositeOperation = 'source-in'; c.globalAlpha = alpha; c.fillStyle = colour; c.fillRect(0, 0, M.width, M.height);
      if (!this.clean && p.paste !== 'dabu' && M.width > 24) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.32 * alpha; c.drawImage(this._rim(M, U.mixHex(colour, '#140c08', 0.45)), 0, 0); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      e.key = key; return e.cv;
    }
    /** The inner edge of a mask, a pixel or two wide, filled with colour: where paste gathers as the block lifts. */
    _rim(M, colour) {
      const R = this._rimCv && this._rimCv.width >= M.width && this._rimCv.height >= M.height ? this._rimCv : (this._rimCv = U.canvas(M.width, M.height));
      const c = R.getContext('2d'), d = Math.max(1, M.width * 0.006); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, R.width, R.height); c.drawImage(M, 0, 0);
      c.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[d, 0], [-d, 0], [0, d], [0, -d]]) c.drawImage(M, x, y);
      c.globalCompositeOperation = 'source-in'; c.fillStyle = colour; c.fillRect(0, 0, R.width, R.height); c.globalCompositeOperation = 'source-over';
      return R;
    }
    /** The whole cloth at pixel width pw. opts.final: chemistry finished, no animation (for scoring and the target). */
    compose(pw, opts = {}) {
      pw = Math.max(8, Math.round(pw)); const ph = Math.round(pw / this.aspect), k = pw / this.UW;
      const key = 'out' + pw + (opts.final ? 'f' : ''); let out = this.cache.get(key);
      if (out && out._v === this.version && !(this.isAnimating() && !opts.final)) return out;
      if (!out) { out = U.canvas(pw, ph); this.cache.set(key, out); }
      const c = out.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.drawImage(this._base(pw, ph), 0, 0);
      const dabu = this.prints.filter(p => p.paste === 'dabu');
      // indigo: each dip multiplies one step of blue below its waterline; dabu resists it
      if (this.dips.length) {
        // one layer per dip, multiplied in turn; only dabu printed before that dip resists it (double dabu = two blues)
        const I = this._layer('indigo', pw, ph), ic = I.getContext('2d'), step = this.groundId === 'harda' ? INDIGO_ON_HARDA : INDIGO_STEP;
        this.dips.forEach((d, i) => {
          ic.globalCompositeOperation = 'source-over'; ic.globalAlpha = 1; ic.clearRect(0, 0, pw, ph);
          const last = i === this.dips.length - 1, col = last && !opts.final ? U.mixHex(INDIGO_GREEN, step, this.oxid) : step;
          const y0 = (1 - U.clamp(d)) * ph, edge = Math.max(2, ph * 0.025), g = ic.createLinearGradient(0, y0 - edge, 0, y0 + edge);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col);
          ic.fillStyle = g; ic.fillRect(0, y0 - edge, pw, edge * 2); ic.fillStyle = col; ic.fillRect(0, y0 + edge, pw, ph);
          ic.globalCompositeOperation = 'destination-out';
          for (const p of dabu) {
            if ((p.dipsBefore ?? 0) > i) continue;
            const saw = p.sawdust ?? 1;
            ic.globalAlpha = 0.97 * (0.6 + 0.4 * saw); this._place(ic, saw < 0.75 ? this.crackedMask(p, k, saw) : this.maskFor(p, k), p, k);
          }
          c.globalCompositeOperation = 'multiply'; c.drawImage(I, 0, 0);
        });
        c.globalCompositeOperation = 'source-over';
      }
      // ink prints, in the order they were struck
      c.globalCompositeOperation = 'multiply';
      for (const p of this.prints) {
        if (p.paste === 'dabu') continue;
        const a = Math.round((p.alpha ?? 0.92) * (opts.final ? 1 : U.clamp((CH.App.t - p.time) / 0.3 + 0.15)) * 40) / 40;
        const M = this.maskFor(p, k); this._place(c, this._tinted(p, M, this.colourOf(p, opts.final), a, pw), p, k, M.width);
      }
      if (this.damp && !opts.final) { // the wet centre still shows darker, shrinking as the sun works in from the edges
        const m = Math.min(pw, ph) / 2, d = U.clamp(this.dryT / DRY) * m;
        c.fillStyle = 'rgba(70,82,100,0.028)'; for (let j = 0; j < 10; j++) { const e = d + j * m * 0.014; if (e < m) c.fillRect(e, e, pw - 2 * e, ph - 2 * e); }
      }
      c.globalCompositeOperation = 'source-over';
      // dabu mud on top until it is washed away
      if (dabu.length && !this.washDone) {
        const D = this._layer('dabu', pw, ph), dc = D.getContext('2d');
        dc.globalCompositeOperation = 'source-over'; dc.globalAlpha = 1; dc.clearRect(0, 0, pw, ph);
        for (const p of dabu) {
          const age = opts.final ? 9 : CH.App.t - p.time, col = this.dips.length > (p.dipsBefore ?? 0) ? INK.dabu.dyed : U.mixHex(INK.dabu.wet, INK.dabu.dry, U.clamp((age - 1) / 8));
          const M = this.maskFor(p, k); this._place(dc, this._tint(M, col, Math.min(1, (p.alpha ?? 0.92) + 0.08)), p, k, M.width);
        }
        if (this.saw) { dc.globalCompositeOperation = 'source-atop'; dc.drawImage(this.saw, 0, 0, pw, ph); }
        if (this.wash) { dc.globalCompositeOperation = 'destination-out'; dc.drawImage(this.wash, 0, 0, pw, ph); }
        c.drawImage(D, 0, 0);
      }
      const tn = this.tone; // a fire too hot stains the ground; whites the sun caught dry stay yellow
      if (tn && this.boil > 0 && tn.stain > 0.02) { c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(196,150,96,' + U.clamp(tn.stain * 0.55 * this.boil).toFixed(3) + ')'; c.fillRect(0, 0, pw, ph); c.globalCompositeOperation = 'source-over'; }
      if (tn && tn.yellow > 0.02) { c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(236,206,120,' + U.clamp(tn.yellow * 0.45).toFixed(3) + ')'; c.fillRect(0, 0, pw, ph); c.globalCompositeOperation = 'source-over'; }
      out._v = this.version; return out;
    }
    _layer(name, pw, ph) {
      const key = name + pw; let L = this.cache.get(key);
      if (!L) { L = U.canvas(pw, ph); this.cache.set(key, L); }
      return L;
    }
    /** Draw the cloth into a CSS-pixel rect (ctx carries the DPR transform). */
    draw(ctx, x, y, w, h, opts = {}) {
      const img = this.compose(w * CH.App.dpr, opts);
      ctx.drawImage(img, x, y, w, h);
    }
    dropCache() { this.cache.clear(); this.tints.clear(); }
  }
  CH.Cloth = Cloth;
})();
