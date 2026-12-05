/* Chhaap · scoring. Print quality (per strike), and the three seals: Match, Craft, Thrift (design §2.2, §2.4). */
(function () {
  'use strict';
  const { U } = CH;
  const Q = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]; // quadrant centres, block-local
  // A strike presses hardest under the hand and fades with distance. A bigger block spreads the same hand over
  // more wood: its reach (in block units) is shorter and each quarter needs more pressure in all.
  const reach = size => 0.9 * Math.pow(200 / Math.max(120, size || 200), 1.2);
  const needQ = size => 1.2 * Math.max(0.8, (size || 200) / 200);

  const Score = CH.Score = {
    EVEN_OK: 0.8,
    /** How many strikes a block of this size takes before the hand starts to move it (a double image). */
    cleanStrikes(size) { return Math.ceil(needQ(size) / 0.62) + 1; },
    /** Evaluate one placement: strikes [{u,v}] in block-local units (-0.5..0.5), ink load L, ghost flag, block size. */
    print(strikes, L, ghost, size) {
      const R = reach(size), need = needQ(size);
      const p = Q.map(q => Math.min(1, strikes.reduce((s, st) => { const d = Math.hypot(st.u - q[0], st.v - q[1]) / R; return s + Math.max(0, 1 - d * d); }, 0) / need));
      const P = p.reduce((a, b) => a + b, 0) / 4, mx = Math.max(...p), mn = Math.min(...p);
      const even = mx > 0 ? mn / mx : 0, weakest = p.indexOf(mn);
      const press = U.clamp(0.4 + 0.6 * P);
      const band = L < 0.25 ? 'thirsty' : L < 0.45 ? 'light' : L <= 1.0 ? 'good' : 'smudge';
      const densQ = { thirsty: 0.35, light: 0.72, good: 1, smudge: 0.5 }[band];
      const evenQ = even >= this.EVEN_OK ? 1 : 0.55 + 0.45 * even / this.EVEN_OK;
      const q = densQ * press * evenQ * (ghost ? 0.45 : 1);
      return {
        band, press, even, weakest, ghost, q,
        alpha: { thirsty: 0.58, light: 0.78, good: 0.93, smudge: 0.96 }[band] * (0.6 + 0.4 * press),
        mottle: { thirsty: 0.75, light: 0.6, good: 0.42, smudge: 0.3 }[band] + (1 - press) * 0.5,
        speckle: band === 'thirsty' ? 0.6 : band === 'light' ? 0.18 : 0,
        halo: band === 'smudge',
        pale: even < this.EVEN_OK ? { qx: Math.sign(Q[weakest][0]), qy: Math.sign(Q[weakest][1]), amt: U.clamp((this.EVEN_OK - even) * 2.6 + 0.35, 0, 0.92) } : null,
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

    /** Match: player vs target, compared on a 96-wide grid in Lab, tolerant of hand wobble (up to two cells off).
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
        let m1 = 1e9, m2 = 1e9; // the nearest match one cell away (~10 units), and two cells away
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const e = dE(P[i], T[yy * W + xx]); if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) m1 = Math.min(m1, e); else m2 = Math.min(m2, e);
        }
        // a fingertip lands a few millimetres off: set against measured scatter, a hand within ~15 units passes
        // (0.8+), ~25 is borderline, ~40 fails (_dev/calibrate.js)
        if (m1 < 16) ok += 0.7; else if (m2 < 16) ok += 0.45; else if (m0 < 26) ok += 0.25;
      }
      return (rel ? ok / rel : 0) * (0.4 + 0.6 * ground);
    },
    /** A clean (noise-free) copy of a cloth for scoring. */
    /** What the process scenes cost the hand: time out of the fire's band, wasted dips, patches the sun missed. */
    procFactor(cloth) {
      const g = cloth.proc; if (!g) return 1;
      const fire = g.fireT ? U.clamp(1 - 0.6 * (g.fireOut || 0) / g.fireT, 0.6, 1) : 1, streak = U.clamp(1 - 0.06 * (g.streaks || 0), 0.75, 1);
      const dips = U.clamp(1 - 0.08 * (g.wasted || 0), 0.7, 1), sun = g.sunMiss != null ? U.clamp(1 - 0.5 * g.sunMiss, 0.7, 1) : 1;
      return fire * streak * dips * sun;
    },
    cleanCopy(src, prints) {
      const c = new CH.Cloth(src.order, { clean: true });
      c.prints = prints || src.prints.map(p => Object.assign({}, p));
      c.boil = src.boil; c.dips = src.dips.slice(); c.oxid = 1; c.washDone = true; c.tone = src.tone;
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
    /** Which chalk marks have a print on them, and which were left empty. */
    assign(order, cloth) {
      const mine = cloth.prints.filter(p => !p.pre && !p.spot), want = order.slots.filter(s => !(order.pre || []).includes(s)), used = new Set(), missing = [];
      for (const s of want) {
        let best = null, bd = s.size * 0.45;
        for (const p of mine) { if (used.has(p) || p.paste !== s.paste || (p.round || 1) !== (s.round || 1)) continue; const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; best = p; } }
        if (best) used.add(best); else missing.push(s);
      }
      return { used, missing };
    },
    evaluate(order, cloth, stats) {
      const qs = cloth.prints.filter(p => !p.pre && !p.spot).map(p => p.q ?? 0.5), spots = cloth.prints.filter(p => p.spot).length; let craft = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
      craft *= Math.max(0.6, 1 - 0.035 * spots) * this.procFactor(cloth);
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
      const used = stats.stamps, par = order.par, cloths = stats.cloths || 1, thriftOk = (used > 0 || drowned) && used <= par && cloths === 1 && match >= 0.5;
      const missing = order.rescue ? 0 : this.assign(order, cloth).missing.length; // an order with marks left empty is not the order
      const seals = [match >= 0.8 && missing === 0, craft >= 0.75, thriftOk];
      return { match, craft, used, par, dabs: stats.dabs, cloths, spots, missing, seals, count: seals.filter(Boolean).length, rescue: extra };
    },
  };
})();
