// The logic of a crossing riddle, apart from the driving: banks, rules, consequences, and a
// breadth-first solver that finds par (the fewest crossings) and the moves that make it.
// A bank is a map of piece type to count. `side` is where the tempo is: 0 near, 1 far.

const total = (b) => Object.values(b).reduce((s, n) => s + n, 0);
const copy = (b) => ({ ...b });

// What goes wrong on a bank. `attended`: the tempo (and you) are on this bank.
// Returns the rules that fire, each with the piece it takes.
export function broken(rules, bank, attended) {
  const out = [];
  for (const r of rules) {
    if (r.type === 'pair' && !attended && (bank[r.a] ?? 0) > 0 && (bank[r.b] ?? 0) > 0) out.push(r);
    if (r.type === 'outnumber' && (bank[r.few] ?? 0) > 0 && (bank[r.many] ?? 0) > (bank[r.few] ?? 0)) out.push(r);
  }
  return out;
}

// Apply the consequences on a bank until it is calm: each firing rule takes its victim.
export function settle(rules, bank, attended) {
  const taken = [];
  for (let guard = 0; guard < 10; guard++) {
    const f = broken(rules, bank, attended);
    if (!f.length) break;
    const r = f[0];
    bank[r.victim] -= 1;
    taken.push(r);
  }
  return taken;
}

// every load the tempo can take from a bank: up to `carry` pieces, and at least `min`
function loads(bank, carry, min = 0) {
  const types = Object.keys(bank).filter((t) => bank[t] > 0);
  const out = [];
  const rec = (i, cur, n) => {
    if (i === types.length) { if (n >= min) out.push({ ...cur }); return; }
    const t = types[i];
    for (let k = 0; k <= Math.min(bank[t], carry - n); k++) { if (k) cur[t] = k; else delete cur[t]; rec(i + 1, cur, n + k); }
    delete cur[t];
  };
  rec(0, {}, 0);
  return out;
}

const key = (types, a, b, side) => types.map((t) => a[t] ?? 0).join(',') + '|' + types.map((t) => b[t] ?? 0).join(',') + '|' + side;

// shortest sequence of loads that gets every piece across with nothing lost
export function solve(cross, start = null) {
  const types = Object.keys(cross.pieces);
  const s0 = start ?? { banks: [copy(cross.pieces), Object.fromEntries(types.map((t) => [t, 0]))], side: 0 };
  const goal = total(cross.pieces);
  const seen = new Map([[key(types, s0.banks[0], s0.banks[1], s0.side), null]]);
  let q = [s0];
  while (q.length) {
    const next = [];
    for (const s of q) {
      if (total(s.banks[1]) === goal && s.side === 1) {
        const path = []; let k = key(types, s.banks[0], s.banks[1], s.side);
        while (seen.get(k)) { const p = seen.get(k); path.unshift(p.load); k = p.from; }
        return path;
      }
      const from = s.banks[s.side];
      for (const load of loads(from, cross.carry, cross.min ?? 0)) {
        const a = copy(s.banks[s.side]), b = copy(s.banks[1 - s.side]);
        for (const [t, n] of Object.entries(load)) { a[t] -= n; b[t] = (b[t] ?? 0) + n; }
        // what is left behind is unattended; where the tempo lands, it is attended
        if (broken(cross.rules, a, false).length || broken(cross.rules, b, true).length) continue;
        const banks = s.side === 0 ? [a, b] : [b, a], side = 1 - s.side;
        const k = key(types, banks[0], banks[1], side);
        if (seen.has(k)) continue;
        seen.set(k, { from: key(types, s.banks[0], s.banks[1], s.side), load });
        next.push({ banks, side });
      }
    }
    q = next;
  }
  return null;
}

export function par(cross) { const p = solve(cross); return p ? p.length : Infinity; }

// One playthrough of a crossing job: who is on which bank, what is in transit, what went
// wrong. The driving of each trip happens in a fresh Game built from tripJob().
export class CrossingRun {
  constructor(job, tripRoad) {
    this.job = job; this.C = job.crossing; this.tripRoad = tripRoad;
    this.types = Object.keys(this.C.pieces);
    const zero = Object.fromEntries(this.types.map((t) => [t, 0]));
    this.banks = [copy(this.C.pieces), copy(zero)];
    this.side = 0; this.trips = 0;
    this.par = par(this.C); this.max = this.par + (this.C.spare ?? 8);
    this.ruleLost = copy(zero); this.roadLost = copy(zero);
    this.pending = []; this.offPath = 0;
    this.rows = []; this.tips = []; this.penalties = []; this.faults = 0; this.gripes = 0; this.clock = 0; this.stats = { ropes: 0, maxAir: 0, bridgeKmh: 0, cowBrakes: 0, maxKmh: 0 };
  }

  // the job a single crossing is driven as
  tripJob() {
    const j = this.job, here = j.banks[this.side], there = j.banks[1 - this.side];
    return {
      ...j, from: here.name, to: there.name, places: { from: here.place, to: there.place },
      cargo: copy(this.banks[this.side]), target: 1e9, preload: false,
      road: this.tripRoad(Math.min(1.5, this.trips * 0.11), there.name, this.trips),
      waiting: { from: this.banks[this.side], to: this.banks[1 - this.side] },
      trip: this.trips + 1, par: this.par, gripeStart: this.gripes, lines: () => ['', ''],
    };
  }

  // the tempo leaves with `load` on board: what is left behind is on its own
  depart(load) {
    const left = this.banks[this.side];
    for (const [t, k] of Object.entries(load)) left[t] -= k;
    // was this a move on some shortest path? if not, the player is wandering
    const before = { banks: [copy(this.banks[0]), copy(this.banks[1])], side: this.side };
    for (const [t, k] of Object.entries(load)) before.banks[this.side][t] += k;
    const best = solve(this.C, before);
    const after = { banks: this.side === 0 ? [copy(left), copy(this.banks[1])] : [copy(this.banks[0]), copy(left)], side: 1 - this.side };
    for (const [t, k] of Object.entries(load)) after.banks[1 - this.side][t] += k;
    const rest = solve(this.C, after);
    if (best && (!rest || rest.length + 1 > best.length)) this.offPath++;
    for (const r of settle(this.C.rules, left, false)) { this.ruleLost[r.victim]++; this.pending.push(r); }
  }

  // the tempo arrives: what made it across joins that bank; returns what went wrong meanwhile
  // one trip's run stats join the whole riddle's: counts add up, tops keep the highest
  mergeStats(t) {
    if (!t) return;
    const s = this.stats; s.ropes += t.ropes; s.cowBrakes += t.cowBrakes;
    for (const k of ['maxAir', 'bridgeKmh', 'maxKmh']) s[k] = Math.max(s[k], t[k]);
  }

  arrive(delivered, lost) {
    this.side = 1 - this.side; this.trips++;
    const bank = this.banks[this.side];
    for (const [t, k] of Object.entries(delivered)) bank[t] += k;
    for (const [t, k] of Object.entries(lost)) this.roadLost[t] += k;
    for (const r of settle(this.C.rules, bank, true)) { this.ruleLost[r.victim]++; this.pending.push(r); }
    const said = this.pending; this.pending = [];
    return said;
  }

  // nothing left on the near bank: everything that survived is across
  get done() { return total(this.banks[0]) === 0; }
  get stranded() { return !this.done && this.trips >= this.max; }

  // the first move of a shortest finish from here, for hints and for the bot
  nextMove() { const p = solve(this.C, { banks: [copy(this.banks[0]), copy(this.banks[1])], side: this.side }); return p ? p[0] : null; }

  score() {
    const j = this.job, rows = [];
    let pay = 0, delivered = 0;
    const loaded = total(this.C.pieces);
    for (const t of this.types) {
      const n = this.banks[1][t]; delivered += n;
      if (n) { rows.push({ label: n === 1 && LABELS[t]?.kind !== 'person' ? `Fare for ${ITEM_LABEL(t, 1)}` : `Fare for ${n} ${ITEM_LABEL(t, n)}`, amount: n * (j.fare[t] ?? 0) }); pay += n * (j.fare[t] ?? 0); }
    }
    const rl = total(this.ruleLost), road = total(this.roadLost);
    for (const t of this.types) {
      if (this.ruleLost[t]) { const a = -this.ruleLost[t] * (j.penalty[t] ?? 0); rows.push({ label: RULE_LABEL(this.C, t, this.ruleLost[t]), amount: a }); pay += a; }
      if (this.roadLost[t]) { const a = -this.roadLost[t] * (j.penalty[t] ?? 0); rows.push({ label: `${this.roadLost[t]} lost off the bridge`, amount: a }); pay += a; }
    }
    const strandedN = total(this.banks[0]);
    if (strandedN) rows.push({ label: `${strandedN} left at ${j.banks[0].name} when the water closed the bridge`, amount: 0 });
    const diesel = this.trips * j.diesel; rows.push({ label: `Diesel, ${this.trips} crossings`, amount: -diesel }); pay -= diesel;
    if (this.trips <= this.par && !rl && !road && !strandedN) { rows.push({ label: `Done in ${this.par} crossings, the fewest it can be done in`, amount: this.C.parBonus }); pay += this.C.parBonus; }
    if (this.faults) { rows.push({ label: `Turned over ${this.faults === 1 ? 'once' : this.faults + ' times'}`, amount: -50 * this.faults }); pay -= 50 * this.faults; }
    const tipSum = this.tips.reduce((s, t) => s + t.amount, 0);
    if (tipSum) { rows.push({ label: `Tips (${this.tips.length})`, amount: tipSum }); pay += tipSum; }
    const gr = this.penalties.filter((p) => p.gripe);
    if (gr.length) { const a = gr.reduce((s, p) => s + p.amount, 0); rows.push({ label: `Hard bumps, and the guests let you hear it (${gr.length})`, amount: a }); pay += a; }
    for (const p of this.penalties) if (!p.gripe) { rows.push(p); pay += p.amount; }
    let stars = 0;
    if (delivered >= loaded * 0.5) stars = 1;
    if (delivered === loaded && this.trips <= this.par + 4) stars = 2;
    if (delivered === loaded && this.trips <= this.par && !this.faults) stars = 3;
    const r = { pay: Math.round(pay), rows, delivered, loaded, lost: road, broken: 0, spilled: 0, dented: 0, faults: this.faults, late: 0,
      clock: this.clock, stars, tips: this.tips.slice(), wear: 0, trips: this.trips, par: this.par, ruleLost: rl, gripes: this.gripes, stranded: strandedN > 0, stats: { ...this.stats } };
    r.line = j.lines(r);
    return r;
  }
}

// labels without importing the item table (keeps this file usable on its own)
let LABELS = {};
export function setLabels(items) { LABELS = items; }
const ITEM_LABEL = (t, n) => { const d = LABELS[t]; if (!d) return t; return d.kind === 'person' ? `${n === 1 ? 'guest' : 'guests'} ${d.plural.replace(/^of /, 'of ')}` : n === 1 ? (d.one ?? d.label.toLowerCase()) : d.plural; };
const RULE_LABEL = (C, t, n) => { const r = C.rules.find((q) => q.victim === t); const d = LABELS[t];
  if (d?.kind === 'person') return `${n} ${n === 1 ? 'guest' : 'guests'} of the bride's side went home offended`;
  if (r?.type === 'pair') return t === 'goat' ? 'The goat, chased into the fields' : t === 'chara' ? 'The chara, eaten' : `${d?.label ?? t}, lost`;
  return `${n} lost`; };
