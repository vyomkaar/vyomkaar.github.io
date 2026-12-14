// A playtest driver that uses only the player's inputs: gas, brake, horn, with a human
// reaction delay. Skill sets how far ahead it reads the road, whether it spots unmarked
// breakers and puddles hiding potholes, how gently it brakes and how well it lands.
import { normAngle } from './world.js';
import { ITEMS } from './tuning.js';
import { BED } from './world.js';

export class Bot {
  constructor(game, skill = 0.6) {
    this.g = game; this.skill = skill;
    this.delay = 0.42 - 0.27 * skill;          // 0.42 s … 0.15 s
    this.queue = [];
    this.honked = new Set();
    this.cruise = 7.5 + 4 * (1 - skill);          // weaker drivers push harder
    this.decel = 1.6 + 2.6 * (1 - skill);         // comfortable braking, m/s²
  }

  want() {
    const g = this.g, x = g.chassis.getPosition().x, fx = g.frontX(), v = g.speed(), sk = this.skill;
    let vd = this.cruise;
    const lim = (dist, vAt) => { if (dist < -1) return; vd = Math.min(vd, Math.sqrt(Math.max(0, vAt * vAt + 2 * this.decel * Math.max(0, dist)))); };
    let horn = false;
    for (const e of g.road.feats) {
      const d = e.x - fx;
      if (d > 60 || d < -4) continue;
      if (e.type === 'breaker' && (e.marked || sk > 0.5)) lim(d, 2.6 + 1.5 * (1 - sk));
      if (e.type === 'pothole' && (!e.water || sk > 0.7)) lim(d, 3.2 + 2 * (1 - sk));
      if (e.type === 'hump') lim(d, sk > 0.8 ? 4.2 : 6.5);
      if (e.type === 'bridge') lim(d, 4);
      if (e.type === 'rocks') lim(d - 1, 2.8 + 2 * (1 - sk));
      // standing water: a careful driver crawls in, a rushed one keeps it just under a wave
      if (e.type === 'flood') { const vw = e.depth > 0.28 ? 2.4 + 1.2 * (1 - sk) : 3.0 + 1.4 * (1 - sk); if (fx > e.x - 3 && fx < e.x + e.len + 2.5) vd = Math.min(vd, vw - 0.4); else lim(d - 4, vw - 0.4); }
      if (e.type === 'joint' && sk > 0.8) lim(d, 9);
    }
    if (g.road.gustAt(x) > 0 && sk > 0.5) vd = Math.min(vd, 7.5 - 2 * sk);
    const fz = g.finish;
    if (fz && fz.x + fz.len - x < 70) lim(fz.x + fz.len / 2 - x, 0);
    for (const e of g.ents) {
      if (e.type === 'cow' && e.state === 'lane') {
        const d = e.x - 0.9 - fx;
        if (d > -1 && d < 60) lim(d - 3 - 4 * (1 - sk), 0);
      }
      if (e.type === 'auto' && e.state !== 'wait' && e.state !== 'gone' && e.state !== 'aside') {
        // follow at a gap; a skilled driver keeps a bigger one and brakes on the twitch
        const gap = e.x - 0.8 - fx;
        if (gap > -1 && gap < 40) {
          const keep = 3 + 5 * sk;
          lim(gap - keep, e.state === 'drive' ? e.v : 0);
          if (e.state === 'stopped' && gap < 12 && !this.honked.has(e)) { horn = true; this.honked.add(e); }
        }
      }
      if (e.type === 'baraat' && e.state === 'march') { const gap = e.x - e.len - fx; if (gap > -1 && gap < 40) lim(gap - 2.5, 1.0); }
      if (e.type === 'naka' && e.state === 'closed') { const gap = e.x - fx; if (gap > -1 && gap < 50) lim(gap - 1.5, 0); }
      if (e.type === 'gate' && e.state !== 'open') { const gap = e.x - fx; if (gap > -0.2 && gap < 50) lim(gap - 2, 0); }
      if (e.type === 'truck' && e.state === 'lane') {
        const gap = e.x - 3.0 - fx;
        if (gap > -1 && gap < 40) {
          if (gap < 28 && !this.honked.has(e)) { horn = true; this.honked.add(e); }
          lim(gap - 4, e.speed);
        }
      }
    }
    // the uphill pull: if the front lifts, ease off
    const slope = g.road.slopeAt(x), rel = normAngle(g.chassis.getAngle() - slope);
    let gas = v < vd - 0.25, brake = v > vd + 0.5;
    if (rel > 0.22) gas = false;
    if (fz && x > fz.x + 1 && x < fz.x + fz.len - 1) { gas = false; brake = Math.abs(v) > 0.3; }   // in the zone: stop
    if (fz && x > fz.x + fz.len - 0.5) { gas = false; brake = true; }   // overshot: back up
    if (g.air.on) {
      // level up to the road ahead in the air
      const target = g.road.slopeAt(x + v * 0.4);
      const e = normAngle(g.chassis.getAngle() - target);
      const tol = 0.05 + 0.18 * (1 - sk);
      gas = e < -tol; brake = e > tol;
    }
    return { gas, brake, horn };
  }

  input(dt) {
    this.t = (this.t ?? 0) + dt;
    // stuck with the wheels spinning: back up a few metres, then take it with a run
    const g = this.g, w = this.want();
    if (this.backT > 0) { this.backT -= dt; this.stuckT = 0; return { brake: true }; }
    this.stuckT = w.gas && g.speed() < 0.25 && g.state === 'drive' ? (this.stuckT ?? 0) + dt : 0;
    if (this.stuckT > 2.5) { this.backT = 2.4; this.queue.length = 0; return { brake: true }; }
    this.queue.push({ t: this.t + this.delay, i: w });
    while (this.queue.length > 1 && this.queue[1].t <= this.t) this.queue.shift();
    return this.queue[0].t <= this.t ? this.queue[0].i : {};
  }
}

// Place a load the way a person would: a floor row, then layers on top, sacks as padding,
// ropes over the highest pieces. Returns how many paying items went on.
export function autoLoad(g, type, count, { sacks = 0, ropes = 0, lay = false } = {}) {
  const d = ITEMS[type];
  const L = BED.x1 - BED.x0 - 0.04;
  let placed = 0, layer = 0, y = 0.02;
  const settle = (s) => { for (let i = 0; i < s * 120; i++) g.step(1 / 120); };
  while (placed < count && layer < 6) {
    const w = d.kind === 'matka' ? d.r * 2 : lay ? d.h : d.w;
    const h = d.kind === 'matka' ? d.r * 2 : lay ? d.w : d.h;
    const fit = Math.floor(L / (w + 0.01)) - (layer % 2 && d.kind === 'matka' ? 1 : 0);
    const n = Math.min(fit, count - placed);
    const span = n * (w + 0.01);
    const x0 = BED.x0 + 0.02 + (L - span) / 2 + (w + 0.01) / 2;
    for (let i = 0; i < n; i++) g.addItemLocal(type, x0 + i * (w + 0.01), y + h / 2 + 0.01, lay ? Math.PI / 2 : 0);
    placed += n; settle(0.6);
    y = topOfLoad(g);
    if (sacks > 0 && placed < count) {
      const k = Math.min(sacks, 3);
      for (let i = 0; i < k; i++) g.addItemLocal('sack', BED.x0 + 0.35 + i * 0.7, y + 0.17, 0);
      sacks -= k; settle(0.5); y = topOfLoad(g);
    }
    layer++;
  }
  // ropes over the top pieces
  const top = g.items.filter((it) => !it.def.free).sort((a, b) => b.body.getPosition().y - a.body.getPosition().y);
  for (let i = 0; i < Math.min(ropes, top.length); i++) g.tie(top[i]);
  settle(0.3);
  return g.items.filter((it) => !it.def.free && g.onBoard(it)).length;
}

function topOfLoad(g) {
  let y = 0;
  for (const it of g.items) {
    if (!g.onBoard(it)) continue;
    const p = g.chassis.getLocalPoint(it.body.getPosition());
    const h = it.def.kind === 'matka' ? it.def.r : Math.max(it.def.h ?? 0, it.def.w ?? 0) / 2;
    y = Math.max(y, p.y + h);
  }
  return y;
}

export function simulate(Game, job, plan, skill, maxT = 300) {
  const g = new Game(job);
  g.setVehicleStatic(true);
  const loaded = autoLoad(g, plan.type, plan.count, plan);
  g.startDrive();
  const bot = new Bot(g, skill);
  const dt = 1 / 120;
  let t = 0;
  while (g.state !== 'done' && t < maxT) { g.step(dt, bot.input(dt)); t += dt; g.events.length = 0; }
  const r = g.state === 'done' ? g.result : null;
  return { loaded, done: !!r, t: +t.toFixed(1), x: +g.chassis.getPosition().x.toFixed(1), pay: r?.pay, stars: r?.stars, delivered: r?.delivered, lost: r?.lost ?? g.items.filter((i) => i.lost && !i.def.free).length, broken: r?.broken, spilled: r?.spilled, dented: r?.dented, faults: g.faults, tips: r?.tips.length };
}

// Several kinds of piece side by side on the bed, one layer: how a crossing load goes on.
export function loadMixed(g, load, { ropes = 0 } = {}) {
  const list = [];
  for (const [type, n] of Object.entries(load)) for (let i = 0; i < n; i++) list.push(type);
  const L = BED.x1 - BED.x0 - 0.04, ws = list.map((t) => ITEMS[t].w + 0.04), span = ws.reduce((s, w) => s + w, 0);
  let x = BED.x0 + 0.02 + Math.max(0, (L - span) / 2);
  list.forEach((type, i) => { g.addItemLocal(type, x + ws[i] / 2, ITEMS[type].h / 2 + 0.03, 0); x += ws[i]; });
  for (let i = 0; i < 120 * 0.6; i++) g.step(1 / 120);
  const pieces = g.items.filter((it) => !it.def.free);
  for (let i = 0; i < Math.min(ropes, pieces.length); i++) g.tie(pieces[i]);
  for (let i = 0; i < 36; i++) g.step(1 / 120);
  return pieces.filter((it) => g.onBoard(it)).length;
}

// The whole riddle, played: each crossing takes the solver's move, or, with chance `slip`,
// any other move the rules allow the tempo to take. Then the bot drives it across.
export function simulateCrossing(Game, run, skill, { slip = 0, maxTrip = 120 } = {}) {
  const C = run.C;
  while (!run.done && !run.stranded) {
    const g = new Game(run.tripJob());
    g.setVehicleStatic(true);
    let move = run.nextMove();
    if (!move || Math.random() < slip) {
      const here = run.banks[run.side], types = Object.keys(here).filter((t) => here[t] > 0);
      const n = Math.max(C.min ?? 0, Math.min(C.carry, 1 + Math.floor(Math.random() * C.carry)));
      move = {}; for (let i = 0; i < n && types.length; i++) { const t = types[Math.floor(Math.random() * types.length)]; if ((move[t] ?? 0) < here[t]) move[t] = (move[t] ?? 0) + 1; }
    }
    loadMixed(g, move, { ropes: g.job.ropes });
    g.startDrive();
    run.depart({ ...g.loadedByType });
    const bot = new Bot(g, skill), dt = 1 / 120;
    let t = 0;
    while (g.state !== 'done' && t < maxTrip) { g.step(dt, bot.input(dt)); t += dt; g.events.length = 0; }
    const delivered = {}, lost = {};
    for (const it of g.items) { if (it.def.free) continue; const m = it.lost || g.state !== 'done' ? lost : delivered; m[it.type] = (m[it.type] ?? 0) + 1; }
    run.clock += g.clock; run.faults += g.faults; run.tips.push(...g.tips); run.penalties.push(...g.penalties); run.gripes += g.gripes ?? 0; run.mergeStats(g.stats);
    run.arrive(delivered, lost);
    if (g.state !== 'done') break;
  }
  return run.score();
}
