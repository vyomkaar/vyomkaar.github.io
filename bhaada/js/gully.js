// The logic of a jammed-gully riddle, apart from the drawing: a chawl lane seen from above,
// laid out on a grid. The tempo has to get out of the lane mouth onto the road.
// Everything else in the lane belongs to someone, and asking one owner to shift is one move.
//
//  - carts, autos, taxis and parked tempos only roll along their length (h or v)
//  - a scooter is lifted off its stand and wheeled: it goes any way, up, down or across
//  - walls are the chawl itself: steps, a hand pump, a pan stall, a drain cover that is up
//  - the cow walks her own beat, one step after every move you make, and nobody shifts her
//
// A breadth-first search finds par (the fewest moves) and the moves that make it, from any
// position, so a stuck player can be shown the next move.

// a piece: { id, kind, x, y, len, dir: 'h' | 'v' | 'free' }   (x, y: its top-left cell)
// the cow: { beat: [[x, y], ...], i, step: 1 | -1 } walking back and forth along the beat

export function cellsOf(p) {
  const out = [];
  for (let k = 0; k < (p.len ?? 1); k++) out.push(p.dir === 'v' ? [p.x, p.y + k] : [p.x + k, p.y]);
  return out;
}

// the board is fixed for a level: size, walls, the exit row; a state is where things are
export class Gully {
  constructor(level) {
    this.L = level;
    this.W = level.w; this.H = level.h;
    this.wall = new Set(level.walls.map(([x, y]) => x + ',' + y));
    this.exitY = level.exit;   // the tempo leaves off the right edge on this row
  }

  // a fresh state: pieces copied, the cow at the start of her beat
  start() {
    return { pieces: this.L.pieces.map((p) => ({ ...p })), cow: this.L.cow ? { i: 0, step: 1 } : null };
  }

  cowCell(s) { return s.cow ? this.L.cow.beat[s.cow.i] : null; }

  // which cells are taken, other than by the piece `skip`
  occupied(s, skip = -1) {
    const occ = new Set(this.wall);
    s.pieces.forEach((p, i) => { if (i !== skip) for (const [x, y] of cellsOf(p)) occ.add(x + ',' + y); });
    const c = this.cowCell(s); if (c) occ.add(c[0] + ',' + c[1]);
    return occ;
  }

  // every place piece i can be slid to in one go: [{ x, y }] (not counting where it is)
  reach(s, i) {
    const p = s.pieces[i], occ = this.occupied(s, i), out = [];
    const fits = (x, y) => cellsOf({ ...p, x, y }).every(([cx, cy]) => {
      // the tempo alone may run out of the lane mouth
      if (p.kind === 'tempo' && cy === this.exitY && cx >= this.W) return true;
      return cx >= 0 && cy >= 0 && cx < this.W && cy < this.H && !occ.has(cx + ',' + cy);
    });
    const dirs = p.dir === 'h' ? [[1, 0], [-1, 0]] : p.dir === 'v' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      for (let k = 1; k < 12; k++) {
        const x = p.x + dx * k, y = p.y + dy * k;
        if (!fits(x, y)) break;
        out.push({ x, y });
        if (p.kind === 'tempo' && x >= this.W) break;   // out on the road: no further
      }
    }
    return out;
  }

  out(s) { const t = s.pieces.find((p) => p.kind === 'tempo'); return t.x >= this.W; }

  // the cow takes her step: on along the beat if the cell is free, else she stands and waits
  // (she turns at the ends of her beat)
  cowStep(s) {
    if (!s.cow) return;
    const beat = this.L.cow.beat;
    let step = s.cow.step;
    if (s.cow.i + step < 0 || s.cow.i + step >= beat.length) step = -step;
    const [nx, ny] = beat[s.cow.i + step];
    const occ = this.occupied({ ...s, cow: null });
    if (!occ.has(nx + ',' + ny)) s.cow = { i: s.cow.i + step, step };
    else s.cow = { i: s.cow.i, step };
  }

  // a move: piece i to (x, y), or i = -1 to wait for the cow. Returns the new state.
  apply(s, i, x, y) {
    const n = { pieces: s.pieces.map((p) => ({ ...p })), cow: s.cow ? { ...s.cow } : null };
    if (i >= 0) { n.pieces[i].x = x; n.pieces[i].y = y; }
    if (!this.out(n)) this.cowStep(n);
    return n;
  }

  key(s) { return s.pieces.map((p) => p.x + ',' + p.y).join(';') + (s.cow ? '|' + s.cow.i + ',' + s.cow.step : ''); }

  // fewest moves from s to the road; returns { par, path: [{ i, x, y }] } or null.
  // A flat search: a state is a small array of positions, the grid is rebuilt per state.
  solve(s0 = this.start(), cap = 400000) {
    const W = this.W, H = this.H, P = s0.pieces, n = P.length, ti = P.findIndex((p) => p.kind === 'tempo');
    const beat = this.L.cow?.beat, ex = this.exitY;
    const base = new Uint8Array(W * H); for (const k of this.wall) { const [x, y] = k.split(',').map(Number); base[y * W + x] = 1; }
    const enc = (s) => { const a = []; for (const p of s.pieces) a.push(p.x, p.y); if (s.cow) a.push(s.cow.i, s.cow.step); return a; };
    const len = P.map((p) => p.len ?? 1), dir = P.map((p) => p.dir);
    const grid = new Uint8Array(W * H);
    const fill = (a) => {
      grid.set(base);
      for (let i = 0; i < n; i++) for (let k = 0; k < len[i]; k++) { const x = a[2 * i] + (dir[i] === 'v' ? 0 : k), y = a[2 * i + 1] + (dir[i] === 'v' ? k : 0); if (x < W) grid[y * W + x] = 1; }
      if (beat) { const c = beat[a[2 * n]]; grid[c[1] * W + c[0]] = 1; }
    };
    const mark = (a, i, v) => { for (let k = 0; k < len[i]; k++) { const x = a[2 * i] + (dir[i] === 'v' ? 0 : k), y = a[2 * i + 1] + (dir[i] === 'v' ? k : 0); if (x < W) grid[y * W + x] = v; } };
    const fits = (i, x, y) => { for (let k = 0; k < len[i]; k++) { const cx = x + (dir[i] === 'v' ? 0 : k), cy = y + (dir[i] === 'v' ? k : 0);
      if (i === ti && cy === ex && cx >= W) continue; if (cx < 0 || cy < 0 || cx >= W || cy >= H || grid[cy * W + cx]) return false; } return true; };
    const D = { h: [[1, 0], [-1, 0]], v: [[0, 1], [0, -1]], free: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
    const cow = (a) => {   // the cow's step, on the grid of the new position (her own cell cleared)
      if (!beat) return;
      let i = a[2 * n], st = a[2 * n + 1];
      if (i + st < 0 || i + st >= beat.length) st = -st;
      const c0 = beat[i]; grid[c0[1] * W + c0[0]] = 0;
      const c = beat[i + st];
      if (!grid[c[1] * W + c[0]]) i += st;
      a[2 * n] = i; a[2 * n + 1] = st;
    };
    const a0 = enc(s0), k0 = a0.join(','), from = new Map([[k0, null]]);
    let q = [a0];
    while (q.length) {
      const next = [];
      for (const a of q) {
        if (a[2 * ti] >= W) {
          const path = []; let k = a.join(',');
          while (from.get(k)) { const f = from.get(k); path.unshift(f.m); k = f.p; }
          return { par: path.length, path };
        }
        const ka = a.join(',');
        const push = (b, m) => { const kb = b.join(','); if (from.has(kb)) return; from.set(kb, { p: ka, m }); next.push(b); };
        fill(a);
        for (let i = 0; i < n; i++) {
          mark(a, i, 0);
          for (const [dx, dy] of D[dir[i]]) for (let k = 1; k < 12; k++) {
            const x = a[2 * i] + dx * k, y = a[2 * i + 1] + dy * k;
            if (!fits(i, x, y)) break;
            const b = a.slice(); b[2 * i] = x; b[2 * i + 1] = y;
            if (!(i === ti && x >= W)) { mark(b, i, 1); cow(b); fill(a); mark(a, i, 0); }
            push(b, { i, x, y });
            if (i === ti && x >= W) break;
          }
          mark(a, i, 1);
        }
        if (beat) { const b = a.slice(); cow(b); fill(a); push(b, { i: -1, x: 0, y: 0 }); }
        if (from.size > cap) return null;
      }
      q = next;
    }
    return null;
  }
}

// a riddle in progress: the moves made, undo, and the score at the end
export class GullyRun {
  constructor(job) {
    this.job = job;
    this.G = new Gully(job.gully);
    this.s = this.G.start();
    this.hist = [];
    this.moves = 0; this.waits = 0; this.undos = 0; this.hints = 0;
    this.clock = 0;
    this.par = job.gully.par ?? this.G.solve().par;
    this.asked = {};   // which owners you asked, and how often
  }
  move(i, x, y) {
    this.hist.push(this.s);
    this.s = this.G.apply(this.s, i, x, y);
    this.moves++;
    if (i < 0) this.waits++;
    else { const id = this.s.pieces[i].id; this.asked[id] = (this.asked[id] ?? 0) + 1; }
    return this.G.out(this.s);
  }
  undo() {
    if (!this.hist.length) return false;
    this.s = this.hist.pop(); this.moves--; this.undos++;
    return true;
  }
  restart() { this.hist = []; this.s = this.G.start(); this.moves = 0; this.waits = 0; this.asked = {}; }
  // the next move of a shortest way out from here
  hint() { this.hints++; return this.G.solve(this.s)?.path[0] ?? null; }

  score() {
    const j = this.job, rows = [];
    let pay = j.fee;
    rows.push({ label: j.feeLabel, amount: j.fee });
    const idle = this.moves * j.idle;
    rows.push({ label: `Diesel, idling through ${this.moves} moves`, amount: -idle }); pay -= idle;
    const best = this.moves <= this.par;
    if (best) { rows.push({ label: `Out in ${this.par} moves, the fewest it can be done in`, amount: j.parBonus }); pay += j.parBonus; }
    let stars = 1;
    if (this.moves <= this.par + Math.max(3, Math.round(this.par * 0.3))) stars = 2;
    if (best) stars = 3;
    const r = { pay: Math.round(pay), rows, delivered: 1, loaded: 1, lost: 0, broken: 0, spilled: 0, dented: 0, faults: 0, late: 0,
      clock: this.clock, stars, tips: [], wear: 0, moves: this.moves, par: this.par, waits: this.waits, undos: this.undos, hints: this.hints,
      asked: { ...this.asked }, gully: true, stats: {} };
    // whoever you asked most often, for the remark at the end
    const top = Object.entries(this.asked).filter(([id]) => id !== 'tempo').sort((a, b) => b[1] - a[1])[0];
    r.most = top ? { who: this.s.pieces.find((p) => p.id === top[0])?.who ?? 'someone', n: top[1] } : null;
    r.line = j.lines(r);
    return r;
  }
}
