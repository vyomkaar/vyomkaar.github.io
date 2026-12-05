/* Chhaap · your own block. Draw on a 9 × 9 grid (with a mirror if you want one); Salim-chacha carves it, and
 * it becomes a motif like any other: printed on Kesar's odhni, kept in the chest, used in free printing. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx;
  const T = () => window.CH_SCRIPT;
  const N = 9, TAU = Math.PI * 2;
  const STARTERS = {
    leaf: ['....#....', '...###...', '..#####..', '.##.#.##.', '.###.###.', '.##.#.##.', '..#####..', '...###...', '....#....'],
    drop: ['.....#...', '....##...', '...###...', '..####...', '.#######.', '.##...##.', '.##...##.', '..#####..', '...###...'],
    star: ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'],
  };
  const fromRows = rows => rows.join('').split('').map(ch => (ch === '#' ? 1 : 0));

  /** The carved face as a motif: each cell a slightly rounded square, joined solid to its neighbours, in the unit square. */
  function motifOf(cells) {
    const cs = 0.92 / N, o = -0.46, w = cs * 0.9, h = w / 2, r = cs * 0.22, on = (c, q) => c >= 0 && q >= 0 && c < N && q < N && cells[q * N + c];
    return function (c) {
      c.beginPath();
      for (let q = 0; q < N; q++) for (let p = 0; p < N; p++) {
        if (!on(p, q)) continue; const x = o + (p + 0.5) * cs, y = o + (q + 0.5) * cs;
        c.moveTo(x - h + r, y - h); c.arcTo(x + h, y - h, x + h, y + h, r); c.arcTo(x + h, y + h, x - h, y + h, r); c.arcTo(x - h, y + h, x - h, y - h, r); c.arcTo(x - h, y - h, x + h, y - h, r); c.closePath();
        if (on(p + 1, q)) c.rect(x, y - h, cs, w);
        if (on(p, q + 1)) c.rect(x - h, y, w, cs);
      }
      c.fill('nonzero');
    };
  }

  const Carve = CH.Carve = {
    /** Registers the saved block (or a leaf, if none was ever drawn) and returns its motif name. */
    ensure() {
      const s = CH.save.data.carve, cells = s ? s.cells.split('').map(Number) : fromRows(STARTERS.leaf), v = s ? s.v : 0;
      return this.register(cells, v);
    },
    register(cells, v) {
      const name = 'mine' + v, f = motifOf(cells); f.v = v;
      CH.customMotifs[name] = f; const A = CH.art(); if (A && A.motifs) A.motifs[name] = f;
      this.name = name; return name;
    },
    enter(arg) {
      this.doneFn = arg && arg.done; this.mirror = 1; this.phase = 'draw'; this.carving = 0; this.paint = null; this.chips = [];
      const s = CH.save.data.carve; this.cells = s ? s.cells.split('').map(Number) : new Array(N * N).fill(0);
      sfx('music', 'carve'); sfx('ambience', 'courtyard');
      CH.Backdrop.enter({ dim: 0.5, time: 'evening' });
      this.layout(); this.panel();
    },
    exit() { CH.UI.clear(); },
    resize() { this.layout(); },
    layout() {
      const GW = App.GW, H = App.H, S = CH.scenes() && CH.scenes().carve; let L = null;
      if (S && S.layout) CH.tryDraw(() => { L = S.layout(GW, H); });
      const side = Math.min(GW * 0.8, H * 0.46), g = (L && L.grid) || { x: (GW - side) / 2, y: H * 0.17, w: side, h: side };
      this.g = g; this.cs = g.w / N;
    },
    panel() {
      const UI = CH.UI, el = UI.el, button = UI.button, C = T().carve; UI.clear(); UI.panel.className = 'carve';
      const head = el('div', 'slip mini carvehead'); head.appendChild(el('h2', null, C.title)); head.appendChild(el('p', null, C.sub)); UI.panel.appendChild(head);
      const bar = el('div', 'carvebar'), row1 = el('div', 'row'), row2 = el('div', 'row');
      this.mB = button(C.mirror[this.mirror], 'ghost', () => { this.mirror = (this.mirror + 1) % 3; this.mB.textContent = C.mirror[this.mirror]; });
      row1.appendChild(this.mB);
      for (const k of Object.keys(STARTERS)) row1.appendChild(button(C.starters[k], 'ghost', () => { if (this.phase === 'draw') { this.cells = fromRows(STARTERS[k]); sfx('chips'); } }));
      row2.appendChild(button(C.clear, 'ghost', () => { if (this.phase === 'draw') this.cells.fill(0); }));
      this.goB = button(C.carve, 'primary', () => this.carve()); row2.appendChild(this.goB);
      bar.appendChild(row1); bar.appendChild(row2); UI.panel.appendChild(bar);
    },
    cellAt(x, y) { const g = this.g, q = Math.floor((x - g.x) / this.cs), r = Math.floor((y - g.y) / this.cs); return q >= 0 && r >= 0 && q < N && r < N ? { q, r } : null; },
    set(q, r, v) {
      const pts = [[q, r]]; if (this.mirror >= 1) pts.push([N - 1 - q, r]); if (this.mirror === 2) { pts.push([q, N - 1 - r]); pts.push([N - 1 - q, N - 1 - r]); }
      let changed = false; for (const [a, b] of pts) { const i = b * N + a; if (this.cells[i] !== v) { this.cells[i] = v; changed = true; } }
      if (changed) sfx('ui', 'tap');
    },
    down(x, y) { if (this.phase !== 'draw') return; const c = this.cellAt(x, y); if (!c) return; this.paint = this.cells[c.r * N + c.q] ? 0 : 1; this.set(c.q, c.r, this.paint); },
    move(x, y) { if (this.paint == null) return; const c = this.cellAt(x, y); if (c) this.set(c.q, c.r, this.paint); },
    up() { this.paint = null; },
    key(k) { if (k === 'Enter') { this.carve(); return true; } return false; },
    carve() {
      if (this.phase !== 'draw') return;
      if (this.cells.reduce((a, b) => a + b, 0) < 6) { CH.UI.toast(T().carve.tooFew, null); return; }
      this.phase = 'carving'; this.carving = 0; this.cut = 0; this.order = this.cells.map((v, i) => i).filter(i => this.cells[i]).sort(() => Math.random() - 0.5);
      CH.UI.panel.replaceChildren(); CH.UI.toast(T().carve.carving, 'salim', 4);
    },
    finish() {
      this.phase = 'done'; const prev = CH.save.data.carve, v = (prev ? prev.v : 0) + 1;
      CH.save.data.carve = { cells: this.cells.join(''), v }; CH.save.write(); this.register(this.cells, v);
      const UI = CH.UI, el = UI.el, s = el('div', 'slip mini carvehead'); s.appendChild(el('h2', null, T().carve.done));
      s.appendChild(UI.button(T().compare.keep, 'primary', () => { const f = this.doneFn; this.doneFn = null; if (f) f(); else CH.Flow.home(); }));
      UI.panel.appendChild(s);
    },
    update(dt) {
      if (this.phase === 'carving') {
        this.carving = Math.min(1, this.carving + dt / 3.6); const n = Math.floor(this.carving * this.order.length);
        while (this.cut < n) { const i = this.order[this.cut++], g = this.g, x = g.x + (i % N + 0.5) * this.cs, y = g.y + (Math.floor(i / N) + 0.5) * this.cs; sfx('carve', this.cut); for (let k = 0; k < 3; k++) this.chips.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 90, t: 0 }); }
        if (this.carving >= 1) { sfx('chips'); this.finish(); }
      }
      this.chips = this.chips.filter(p => { p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < 0.7; });
    },
    draw(ctx, GW, H) {
      const S = CH.scenes() && CH.scenes().carve, s = { carving: this.phase === 'draw' ? 0 : this.carving, cells: this.cells, grid: this.g, phase: this.phase };
      if (!(S && S.back && CH.tryDraw(() => S.back(ctx, GW, H, App.t, s)))) CH.Backdrop.draw(ctx, GW, H);
      const g = this.g, cs = this.cs, carved = new Set(this.phase === 'draw' ? [] : this.order.slice(0, this.cut));
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6; ctx.fillStyle = '#7A4A2C'; ctx.fillRect(g.x - 10, g.y - 10, g.w + 20, g.h + 20); ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#8E5C38'; ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = 'rgba(40,20,8,0.18)'; ctx.lineWidth = 1; // grain
      for (let i = 0; i < 18; i++) { const y = g.y + (i + 0.5) * g.h / 18; ctx.beginPath(); ctx.moveTo(g.x, y); ctx.bezierCurveTo(g.x + g.w * 0.3, y + 3, g.x + g.w * 0.6, y - 3, g.x + g.w, y + 1); ctx.stroke(); }
      if (this.phase === 'draw') { ctx.strokeStyle = 'rgba(255,236,200,0.22)'; for (let i = 1; i < N; i++) { ctx.beginPath(); ctx.moveTo(g.x + i * cs, g.y); ctx.lineTo(g.x + i * cs, g.y + g.h); ctx.moveTo(g.x, g.y + i * cs); ctx.lineTo(g.x + g.w, g.y + i * cs); ctx.stroke(); } }
      const f = motifOf(this.cells), sc = g.w / 0.92;
      ctx.save(); ctx.translate(g.x + g.w / 2, g.y + g.h / 2); ctx.scale(sc, sc);
      if (this.phase === 'draw') { ctx.fillStyle = 'rgba(30,16,8,0.82)'; f(ctx); }
      else { // the uncut wood falls away around the drawing; what remains stands proud
        const part = this.cells.map((v, i) => (carved.has(i) || this.phase === 'done' ? v : 0));
        ctx.fillStyle = 'rgba(30,16,8,0.35)'; f(ctx);
        ctx.fillStyle = '#C08A5E'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; motifOf(part)(ctx);
      }
      ctx.restore();
      ctx.fillStyle = '#D8B48A'; for (const p of this.chips) ctx.fillRect(p.x, p.y, 3, 2);
      ctx.restore();
      if (S && S.front) CH.tryDraw(() => S.front(ctx, GW, H, App.t, s));
    },
  };
  Carve.motifOf = motifOf;
})();
