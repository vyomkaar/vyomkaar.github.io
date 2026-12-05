/* Chhaap · scoring. Print quality (per strike), and the three seals: Match, Craft, Thrift (design §2.2, §2.4). */
(function () {
  'use strict';
  const { U } = CH;
  const Q = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]; // quadrant centres, block-local
  const FALL = d => 1 - 0.55 * Math.min(1, d / 1.414);                   // full at the tap, 0.45 at the far corner
  const NORM = 2 * FALL(Math.hypot(0.25, 0.25));                          // two centred strikes = 1.0 everywhere

  const Score = CH.Score = {
    EVEN_OK: 0.8,
    /** Evaluate one placement: strikes [{u,v}] in block-local units (-0.5..0.5), ink load L, ghost flag. */
    print(strikes, L, ghost) {
      const p = Q.map(q => strikes.reduce((s, st) => s + FALL(Math.hypot(st.u - q[0], st.v - q[1])), 0) / NORM);
      const P = p.reduce((a, b) => a + b, 0) / 4, mx = Math.max(...p), mn = Math.min(...p);
      const even = mx > 0 ? mn / mx : 0, weakest = p.indexOf(mn);
      const press = U.clamp(0.5 + 0.5 * Math.min(1, P));              // one strike → 0.75, two → 1
      const band = L < 0.25 ? 'thirsty' : L < 0.45 ? 'light' : L <= 1.0 ? 'good' : 'smudge';
      const densQ = { thirsty: 0.35, light: 0.72, good: 1, smudge: 0.5 }[band];
      const evenQ = even >= this.EVEN_OK ? 1 : 0.6 + 0.4 * even / this.EVEN_OK;
      const q = densQ * press * evenQ * (ghost ? 0.45 : 1);
      return {
        band, press, even, weakest, ghost, q,
        alpha: { thirsty: 0.58, light: 0.78, good: 0.93, smudge: 0.96 }[band] * (0.72 + 0.28 * press),
        mottle: { thirsty: 0.75, light: 0.6, good: 0.42, smudge: 0.3 }[band] + (1 - press) * 0.4,
        speckle: band === 'thirsty' ? 0.6 : band === 'light' ? 0.18 : 0,
        halo: band === 'smudge',
        pale: even < this.EVEN_OK ? { qx: Math.sign(Q[weakest][0]), qy: Math.sign(Q[weakest][1]), amt: U.clamp((this.EVEN_OK - even) * 2.4 + 0.3, 0, 0.9) } : null,
      };
    },
    /** Registration of a datta print against the nearest rekh of the same motif: 1 perfect … 0.4 badly off. */
    registration(cloth, p) {
      let best = null, bd = 1e9;
      // compare where the hand aimed (ax, ay), not the wobble: the wobble is the mark of the hand, never an error
      const ax = p.ax ?? p.x, ay = p.ay ?? p.y;
      for (const q of cloth.prints) if (q.part === 'rekh' && q.motif === p.motif) { const d = Math.hypot((q.ax ?? q.x) - ax, (q.ay ?? q.y) - ay); if (d < bd) { bd = d; best = q; } }
      if (!best) return { q: 0.5, off: 1, perfect: false };
      const off = bd / p.size; // slice motifs are radially symmetric, so only the offset matters
      const q = off <= 0.015 ? 1 : off <= 0.03 ? 0.85 : off <= 0.06 ? 0.6 : 0.4;
      return { q, off, perfect: off <= 0.015, near: best };
    },

    /** Match: player vs target, compared on a 96-wide grid in Lab, tolerant of hand wobble (3×3 neighbourhood).
     *  The pattern is judged where either cloth carries print; the ground (how deep and how often it was dyed)
     *  is judged on its own, so a wrongly dyed ground can neither pass for the pattern nor drown its errors. */
    match(player, target, blank, own = blank) {
      const W = 96, a = player.aspect, H = Math.round(W / a);
      const lab = cl => {
        const d = cl.compose(W, { final: true }).getContext('2d').getImageData(0, 0, W, H).data, out = new Array(W * H);
        for (let i = 0; i < W * H; i++) out[i] = U.lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
        return out;
      };
      const P = lab(player), T = lab(target), B = lab(blank), O = own === blank ? B : lab(own), dE = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
      let rel = 0, ok = 0, ground = 0;
      for (let i = 0; i < W * H; i++) if (dE(O[i], B[i]) < 6) ground++; // the same shade of ground as asked for
      ground /= W * H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (dE(T[i], B[i]) < 10 && dE(P[i], O[i]) < 10) continue; // plain ground in both: not informative here
        rel++;
        const m0 = dE(P[i], T[i]); if (m0 < 16) { ok++; continue; } // the same colour in the same place
        let m = 1e9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          m = Math.min(m, dE(P[i], T[yy * W + xx]));
        }
        if (m < 16) ok += 0.5; else if (m0 < 26) ok += 0.25; // a near miss counts for half
      }
      return (rel ? ok / rel : 0) * (0.4 + 0.6 * ground);
    },
    /** A clean (noise-free) copy of a cloth for scoring. */
    cleanCopy(src, prints) {
      const c = new CH.Cloth(src.order, { clean: true });
      c.prints = prints || src.prints.map(p => Object.assign({}, p));
      c.boil = src.boil; c.dips = src.dips.slice(); c.oxid = 1; c.washDone = true;
      return c;
    },
    targetCloth(order) {
      const prints = order.slots.map((s, i) => ({
        id: 900000 + i, motif: s.motif, part: s.part, paste: s.paste, x: s.x, y: s.y, rot: s.rot || 0, size: s.size,
        alpha: 0.93, mottle: 0, speckle: 0, halo: false, ghost: null, pale: null, sawdust: 1, seed: 1, time: -99, dipsBefore: s.dipsBefore || 0,
      }));
      const t = this.cleanCopy({ order, boil: 0, dips: [] }, prints);
      const tg = order.target || {};
      t.boil = tg.boil || 0; t.dips = (tg.dips || []).slice();
      return t;
    },
    /** Order 10: how well the four smudges are hidden (overprinted, or drowned by overdyeing) and how much the
     *  pattern still reads as one pattern (the gaps between the butis filled, nothing stray). */
    rescue(order, cloth) {
      const W = 64, k = W / 1000, H = Math.round(W / cloth.aspect), mine = cloth.prints.filter(p => !p.pre);
      const cv = U.canvas(W, H), c = cv.getContext('2d'), alpha = () => c.getImageData(0, 0, W, H).data;
      const place = p => { const M = cloth.maskFor(p, k), sd = M.width; c.drawImage(M, p.x * k - sd / 2, p.y * k - sd / 2); };
      const dark = mine.filter(p => p.paste === 'syahi' || cloth.boil > 0); dark.forEach(place); const cover = alpha();
      const dye = cloth.dips.length >= 2 ? 0.9 : cloth.dips.length ? 0.6 : 0;
      const hid = cloth.prints.filter(p => p.smear).map(sm => {
        c.clearRect(0, 0, W, H); place(sm); const a = alpha(); let tot = 0, got = 0;
        for (let i = 3; i < a.length; i += 4) if (a[i] > 60) { tot++; if (cover[i] > 110) got++; }
        return Math.max(dye, tot ? got / tot : 1);
      });
      const hidden = hid.length ? hid.reduce((x, y) => x + y, 0) / hid.length : 1;
      const near = (p, q, r) => Math.hypot(p.x - q.x, p.y - q.y) < r;
      const field = order.pre.filter(p => !p.smear), filled = order.gaps.filter(g => mine.some(p => near(p, g, 40))).length;
      const stray = mine.filter(p => !order.gaps.some(g => near(p, g, 60)) && !field.some(f => near(p, f, 40))).length;
      const continuity = !mine.length ? (cloth.dips.length ? 0.6 : 0.3) : U.clamp(filled / order.gaps.length - 0.08 * stray);
      return { match: 0.6 * hidden + 0.4 * continuity, hidden, continuity, dyed: cloth.dips.length > 0 };
    },
    evaluate(order, cloth, stats) {
      const qs = cloth.prints.filter(p => !p.pre).map(p => p.q ?? 0.5); let craft = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
      if (order.free) return { free: true, craft, used: stats.stamps, par: 0, dabs: stats.dabs, seals: [false, false, false], count: 0, match: 1 };
      let match, extra = null;
      if (order.rescue) { extra = this.rescue(order, cloth); match = extra.match; }
      else {
        const player = this.cleanCopy(cloth), target = this.targetCloth(order);
        const blank = this.cleanCopy({ order, boil: target.boil, dips: target.dips }, []);
        const own = this.cleanCopy({ order, boil: cloth.boil, dips: cloth.dips }, []);
        match = this.match(player, target, blank, own);
      }
      const drowned = order.rescue && !qs.length && cloth.dips.length > 0; // overdyed without a single print: nothing to judge the hand on
      if (drowned) craft = 1;
      const used = stats.stamps, par = order.par, thriftOk = (used > 0 || drowned) && used <= Math.floor(par * 1.15 + 1e-9) && match >= 0.5;
      const seals = [match >= 0.8, craft >= 0.75, thriftOk];
      return { match, craft, used, par, dabs: stats.dabs, seals, count: seals.filter(Boolean).length, rescue: extra };
    },
  };
})();
