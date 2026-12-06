/* Chhaap — what Dadosa says when he holds the cloth to the light.
 * He reads the cloth, not a score: the fault each print carries (p.f), the joins, the chalk that was left
 * empty, what the fire and the vat log, and what the hand did at the table. Each seal gets one short reason,
 * and Dadosa names the single thing that cost the most: how many, where on the cloth, and what to do
 * about it. Praise is rare and always about something particular. */
(function () {
  'use strict';
  const { U } = CH, T = () => window.CH_SCRIPT;

  // how much each fault costs the eye, per print
  const W = { ghost: 3, smudge: 3, bleed: 3, damp: 2.5, slid: 2, offRegister: 2.5, turned: 2.5, stiff: 1.6, clog: 1.6, thin: 1.5, pale: 1.5, thirsty: 1.5,
    seam: 1.6, overlap: 1.6, weak: 1.1, light: 1 };
  const MATCH = ['missing', 'stray', 'turned', 'offRegister', 'dips', 'dull'];

  function third(v, max, lo, mid, hi) { return v < max / 3 ? lo : v > max * 2 / 3 ? hi : mid; }
  /** Where on the cloth, in words: "top left", "middle", "bottom". */
  function where(ps, UH) {
    if (!ps.length) return '';
    const x = ps.reduce((a, p) => a + p.x, 0) / ps.length, y = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    const spread = Math.max(...ps.map(p => Math.hypot(p.x - x, (p.y - y))));
    if (ps.length > 2 && spread > 420) return '';
    const r = third(y, UH, 'top', '', 'bottom'), c = third(x, 1000, 'left', '', 'right');
    return (r && c) ? r + ' ' + c : (r || c || 'middle');
  }
  const corner = ([sx, sy]) => (sy < 0 ? 'top' : 'bottom') + ' ' + (sx < 0 ? 'left' : 'right');
  const opposite = ([sx, sy]) => corner([-sx, -sy]);
  const plural = (n, one, many) => n === 1 ? one : many;
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : '');
  const partWord = (part, n) => part === 'rekh' || part === 'datta' || part === 'gad' ? part : plural(n, 'print', 'prints');

  CH.Feedback = {
    /** Everything Dadosa can see, as a list of issues with a cost each. */
    issues(order, cloth, stats) {
      const F = [], UH = cloth.UH, mine = cloth.prints.filter(p => !p.pre && !p.spot);
      const add = (k, ps, extra) => { const n = ps.length != null ? ps.length : ps; if (!n) return; F.push(Object.assign({ k, n, ps: ps.length != null ? ps : [], cost: n * (W[k] || 1) }, extra)); };
      // the chalk: which marks were never printed, which prints sit on no mark
      if (!order.free && !order.rescue) {
        const { used, missing } = CH.Score.assign(order, cloth);
        if (missing.length) { const part = missing.every(s => s.part === missing[0].part) ? missing[0].part : null; add('missing', missing, { cost: missing.length * 4, part }); }
        add('stray', mine.filter(p => !used.has(p)).map(p => p), { cost: mine.filter(p => !used.has(p)).length * 2 });
        const tg = order.target || {}, want2 = (tg.dips || []).length;
        if (want2 && cloth.dips.length !== want2) F.push({ k: 'dips', n: cloth.dips.length, want: want2, ps: [], cost: 4 * Math.abs(cloth.dips.length - want2) });
      }
      // each print's faults
      for (const k of Object.keys(W)) add(k, mine.filter(p => p.f && p.f.includes(k)));
      const spots = cloth.prints.filter(p => p.spot); add('spots', spots, { cost: spots.length * 1.2 });
      // the fire, the vat, the sun
      const g = cloth.proc || {}, tn = cloth.tone || {};
      if (g.fireT) {
        const cool = (g.cool || 0) / g.fireT, hot = (g.hot || 0) / g.fireT;
        if (cool > 0.2) F.push({ k: 'cool', n: Math.round(cool * 100), ps: [], cost: cool * 12, match: tn.dull > 0.3 });
        if (hot > 0.2) F.push({ k: 'hot', n: Math.round(hot * 100), ps: [], cost: hot * 12 });
      }
      if (g.streaks) F.push({ k: 'streaks', n: g.streaks, ps: [], cost: g.streaks * 2 });
      if (g.wasted) F.push({ k: 'wasted', n: g.wasted, ps: [], cost: g.wasted * 2.5 });
      if (g.sunMiss > 0.12) F.push({ k: 'sun', n: Math.round(g.sunMiss * 100), ps: [], cost: g.sunMiss * 10 });
      // which seal each issue belongs to
      for (const i of F) i.seal = MATCH.includes(i.k) ? 0 : 1;
      F.sort((a, b) => b.cost - a.cost);
      return F;
    },

    /** One short reason under each seal, Dadosa's line, and the print he points at. */
    read(order, cloth, stats, res) {
      const X = T().feedback, F = this.issues(order, cloth, stats), UH = cloth.UH;
      const line = i => this.say(i, order, cloth, stats, res);
      const short = i => this.short(i, order, cloth, stats, res);
      const m = F.filter(i => i.seal === 0), c = F.filter(i => i.seal === 1);
      const cl = res.cloths || 1, over = res.used > res.par;
      const why = [
        res.seals[0] ? (m.length ? short(m[0]) : X.matchOk) : (m[0] ? short(m[0]) : fill(X.matchLow, { n: Math.round(res.match * 100) })),
        res.seals[1] ? (c.length && c[0].cost > 2 ? short(c[0]) : X.craftOk) : (c[0] ? short(c[0]) : fill(X.craftLow, { n: Math.round(res.craft * 100) })),
        res.seals[2] ? fill(X.thriftOk, { used: res.used, par: res.par }) : cl > 1 ? fill(X.thriftCloths, { n: cl }) : over ? fill(X.thriftOver, { used: res.used, par: res.par }) : X.thriftMatch,
      ];
      // what to say: the seal that was lost decides what matters; with all three, something he noticed
      let top = null;
      if (!res.seals[0] && m.length) top = m[0]; else if (!res.seals[1] && c.length) top = c[0];
      let say, mark = null;
      if (top) { say = line(top); mark = this.markOf(top); }
      else if (!res.seals[2]) say = cl > 1 ? fill(U.pick(X.say.cloths), { n: cl }) : over ? fill(U.pick(X.say.over), { used: res.used, par: res.par, extra: res.used - res.par }) : U.pick(X.say.matchFirst);
      else {
        const praise = this.praise(order, cloth, stats, res, F);
        if (praise) say = praise; // praise names what went right: no ring on something that went wrong
        else if (F[0] && F[0].cost > 2) { say = fill(X.say.allButOne, { rest: line(F[0]) }); mark = this.markOf(F[0]); }
        else say = U.pick(T().reactions.seals3);
      }
      return { why, say, mark, issues: F };
    },

    markOf(i) {
      if (!i.ps || !i.ps.length) return null;
      const ps = i.ps.filter(p => p.q != null); const p = (ps.length ? ps : i.ps).reduce((a, b) => ((b.q ?? 1) < (a.q ?? 1) ? b : a));
      return { x: p.x, y: p.y, r: (p.size || 120) * 0.55 };
    },

    short(i, order, cloth) {
      const S = T().feedback.short, n = i.n;
      if (i.k === 'missing') return fill(S.missing, { n, what: partWord(i.part, n) });
      if (i.k === 'dips') { const d = Math.abs(i.want - i.n); return fill(i.n < i.want ? S.dipsShort : S.dipsMore, { n: d, s: d === 1 ? '' : 's' }); }
      return fill(S[i.k] || S.other, { n, s: n === 1 ? '' : 's' });
    },

    say(i, order, cloth, stats) {
      const X = T().feedback.say, UH = cloth.UH, n = i.n, w = where(i.ps, UH), at = w === 'middle' ? X.inMiddle : w ? fill(X.at, { w }) : '';
      const v = { n, at, s: n === 1 ? '' : 's', many: plural(n, 'one print', n + ' prints'), them: plural(n, 'it', 'them'), was: plural(n, 'was', 'were') };
      if (i.k === 'pale') {
        const by = {}; for (const p of i.ps) if (p.paleAt) { const c = corner(p.paleAt); by[c] = (by[c] || 0) + 1; }
        const best = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] >= Math.max(2, i.n * 0.6)) { const p0 = i.ps.find(p => p.paleAt && corner(p.paleAt) === best[0]); return fill(U.pick(X.paleCorner), Object.assign(v, { c: best[0], o: opposite(p0.paleAt) })); }
        return fill(U.pick(X.pale), v);
      }
      if (i.k === 'ghost' || i.k === 'weak') { const size = (i.ps[0] && i.ps[0].size) || 120; v.need = CH.Score.cleanStrikes ? CH.Score.cleanStrikes(size) : 3; }
      if (i.k === 'missing') { v.what = partWord(i.part, n); }
      if (i.k === 'dips') { v.want = i.want; v.got = i.n; return fill(U.pick(i.n < i.want ? X.dipsShort : X.dipsMore), v); }
      if (i.k === 'slid') { const by = {}; for (const p of i.ps) { const c = third(p.y, UH, 'top', 'middle', 'bottom') + ' ' + third(p.x, 1000, 'left', 'middle', 'right'); by[c] = (by[c] || 0) + 1; } v.c = Object.entries(by).sort((a, b) => b[1] - a[1])[0][0].replace('middle middle', 'middle').replace(' middle', ''); }
      const list = X[i.k] || X.other;
      return fill(U.pick(list), v);
    },

    /** Praise only for something he can point to, and not every time. */
    praise(order, cloth, stats, res, F) {
      const P = T().feedback.praise, mine = cloth.prints.filter(p => !p.pre && !p.spot), has = k => F.some(i => i.k === k), g = cloth.proc || {};
      const can = [];
      if (mine.length >= 8 && !has('pale') && !has('ghost') && !has('weak')) can.push(fill(P.clean, { n: mine.length }));
      const datta = mine.filter(p => p.part === 'datta'); if (datta.length >= 3 && !has('offRegister')) can.push(fill(P.register, { n: datta.length }));
      if (g.fireT && (g.fireOut || 0) / g.fireT < 0.08 && !g.streaks) can.push(P.fire);
      if (cloth.dips.length >= 2 && !g.wasted) can.push(P.breathe);
      if (res.used < res.par) can.push(fill(P.under, { used: res.used, par: res.par }));
      if ((stats.spots || 0) === 0 && (stats.blots || 0) === 0 && mine.length >= 6 && !has('smudge') && !has('thirsty')) can.push(P.tray);
      if (!can.length || Math.random() < 0.25) return null;
      return U.pick(can);
    },
  };
})();
