// The physics of one job: the road, the tempo, the load, the ropes and everything on the
// road that wants something from the driver. Nothing here draws or plays sound; it emits
// events and exposes a plain view() that the renderer and the replay both read.
import * as P from './vendor/planck.mjs';
import { T, ITEMS } from './tuning.js';
import { buildRoad } from './jobs.js';

const { World, Vec2, Box, Circle, Polygon, Chain, WheelJoint, RevoluteJoint } = P;
const VEH = -1;      // collision group: parts of the tempo never collide with each other
const WHEEL = 0x0004; // cargo never touches the wheels
const EARTH = 0x0002; // the road line; bridge planks hang free of it

// Shapes are centred on the body origin so rotation feels natural in the hand.
function canVerts(w, h) {
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * 0.22], [w * 0.3, h * 0.4], [w * 0.3, h / 2],
    [-w * 0.3, h / 2], [-w * 0.3, h * 0.4], [-w / 2, h * 0.22]].map(([x, y]) => Vec2(x, y));
}
function cylVerts(w, h) {
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * 0.25], [w * 0.32, h * 0.42], [w * 0.22, h / 2],
    [-w * 0.22, h / 2], [-w * 0.32, h * 0.42], [-w / 2, h * 0.25]].map(([x, y]) => Vec2(x, y));
}
function fixtures(body) { const out = []; for (let f = body.getFixtureList(); f; f = f.getNext()) out.push(f); return out; }
function setMass(body, mass) {
  const k = mass / body.getMass();
  for (const f of fixtures(body)) if (!f.isSensor()) f.setDensity(f.getDensity() * k);
  body.resetMassData();
}

// smooth noise for gusts (the same for every run, so the bot and the player meet the same wind)
const nh = (i) => { const q = Math.sin(i * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
const nz = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return nh(i) * (1 - u) + nh(i + 1) * u; };

// Local points on the tempo
export const HOOK_FRONT = { x: 0.92, y: 0.54 };
export const HOOK_REAR = { x: -1.385, y: 0.34 };
export const BED = { x0: -1.35, x1: 0.88 };

// what a guest says when the tempo hits something hard
const GRIPES = [
  ['Arre, dheere!', 'Easy!'],
  ['Kamar toot gayi meri', 'My back is broken.'],
  ['Shaadi mein pahunchna hai, hospital mein nahi', 'We are going to a wedding, not a hospital.'],
  ['Bhaiya, gaadi hai ya oont?', 'Is this a vehicle or a camel?'],
];
// what the family says when the murti takes a jolt
const MURTI_SAYS = [
  ['Aaram se! Bappa hai.', 'Gently! That is Bappa.'],
  ['Bhaiya, thoda dheere. Ghar pe sab aarti leke khade hain.', 'Slower. Everyone at home is waiting with the aarti.'],
  ['Ganpati Bappa Morya! Aur dhyan se, please.', 'Ganpati Bappa Morya! And carefully, please.'],
];

export class Game {
  constructor(job, kit = {}) {
    this.job = job;
    this.kit = kit;          // the parts fitted at Pappu's workshop
    this.road = buildRoad(job);
    this.world = new World({ gravity: Vec2(0, -T.g) });
    this.t = 0;          // world time
    this.clock = 0;      // job clock, starts on first throttle
    this.clockOn = false;
    this.state = 'load';
    this.events = [];
    this.items = [];
    this.ropes = [];
    this.ropesLeft = job.ropes + (kit.rope && job.ropes > 0 ? 1 : 0);
    this.faults = 0;
    this.tips = [];
    this.penalties = [];
    this.nextId = 1;
    this.inputState = { thr: 0, brk: 0 };
    this.air = { on: false, t: 0, start: 0, dmg: 0 };
    this.landCheck = null;
    this.damageLog = [];
    this.pendingLoss = new Set();
    this.lossLog = [];
    this.buildGround();
    this.buildTempo(0);
    this.buildFeatures();
    this.wire();
    this.checkpoint = null;
  }

  // -------------------------------------------------------------------------------- world
  buildGround() {
    const r = this.road;
    this.ground = this.world.createBody();
    // one seamless chain: separate chains leave seams that catch a wheel
    this.ground.createFixture(new Chain(r.points.map((p) => Vec2(p.x, p.y)), false), { friction: T.roadFriction, filterCategoryBits: EARTH, userData: { kind: 'ground' } });
    // walls at both ends of the world
    const yA = r.heightAt(r.x0), yB = r.heightAt(r.x1);
    this.ground.createFixture(new Box(0.5, 8, Vec2(r.x0 - 0.5, yA + 6), 0), { userData: { kind: 'ground' } });
    this.ground.createFixture(new Box(0.5, 8, Vec2(r.x1 + 0.5, yB + 6), 0), { userData: { kind: 'ground' } });
  }

  buildTempo(x0) {
    const W = this.world, y0 = this.road.heightAt(x0) + 0.9;
    const ch = (this.chassis = W.createBody({ type: 'dynamic', position: Vec2(x0, y0), angularDamping: 0.05 }));
    const fx = (shape, d, kind) => ch.createFixture(shape, { density: d, friction: 0.6, filterGroupIndex: VEH, userData: { kind } });
    fx(new Box(1.115, 0.05, Vec2(-0.235, -0.05), 0), 1, 'bed');            // floor, x -1.35..0.88
    fx(new Box(0.035, 0.22, Vec2(-1.385, 0.12), 0), 1, 'bed');             // tailgate up to y 0.34
    fx(new Box(0.04, 0.32, Vec2(0.92, 0.22), 0), 1, 'bed');                // bulkhead up to y 0.54
    fx(new Box(1.17, 0.12, Vec2(-0.25, -0.22), 0), 4, 'frame');            // frame, heavy and low
    fx(new Polygon([Vec2(0.96, -0.36), Vec2(2.02, -0.36), Vec2(2.04, 0.30), Vec2(1.78, 1.02), Vec2(0.96, 1.06)]), 1.2, 'cab');
    ch.createFixture(new Box(0.42, 0.07, Vec2(1.36, 1.06), 0), { isSensor: true, filterGroupIndex: VEH, userData: { kind: 'roof' } });
    setMass(ch, T.chassisMass + (this.kit.drums ? 20 : 0));

    const wheel = (lx, ly, r, hz, damp) => {
      const p = ch.getWorldPoint(Vec2(lx, ly));
      const b = W.createBody({ type: 'dynamic', position: p, angularDamping: 0.3 });
      b.createFixture(new Circle(r), { density: T.wheelMass / (Math.PI * r * r), friction: T.tyreFriction, filterGroupIndex: VEH, filterCategoryBits: WHEEL, userData: { kind: 'wheel' } });
      const j = W.createJoint(new WheelJoint({ motorSpeed: 0, maxMotorTorque: T.coastTorque, enableMotor: true, frequencyHz: hz, dampingRatio: damp }, ch, b, p, Vec2(0, 1)));
      return { body: b, joint: j, r, lx, ly };
    };
    // leaf springs: softer and longer in travel, less damped, so the bed rolls more
    const soft = this.kit.springs ? 0.8 : 1, sd = this.kit.springs ? 0.82 : 1;
    this.bumpAt = this.kit.springs ? T.bumpAt + 0.04 : T.bumpAt;
    this.rear = wheel(-0.55, -0.57, T.rearR, T.rearHz * soft, T.rearDamp * sd);
    this.front = wheel(1.56, -0.60, T.frontR, T.frontHz * soft, T.frontDamp * sd);
    this.vehBodies = [ch, this.rear.body, this.front.body];
  }

  buildFeatures() {
    const W = this.world, r = this.road;
    this.ents = [];
    this.planks = [];
    this.finish = null;
    this.checks = [];
    for (const f of r.feats) {
      if (f.type === 'bridge') {
        const yA = r.baseAt(f.x), yB = r.baseAt(f.x + f.len);
        const k = Math.round(f.len / 1.0), L = f.len / k;
        let prev = this.ground;
        for (let i = 0; i < k; i++) {
          const cx = f.x + L * (i + 0.5), cy = yA + (yB - yA) * (i + 0.5) / k - 0.08;
          const b = W.createBody({ type: 'dynamic', position: Vec2(cx, cy), angularDamping: 0.6, linearDamping: 0.1 });
          b.createFixture(new Box(L / 2, 0.08), { density: 40 / (L * 0.16), friction: 0.9, filterMaskBits: 0xffff & ~EARTH, userData: { kind: 'plank' } });
          W.createJoint(new RevoluteJoint({}, prev, b, Vec2(f.x + L * i, yA + (yB - yA) * i / k)));
          prev = b;
          this.planks.push(b);
        }
        W.createJoint(new RevoluteJoint({}, prev, this.ground, Vec2(f.x + f.len, yB)));
        this.ents.push({ type: 'bridge', x: f.x, len: f.len, rise: f.rise ?? 0, flood: !!f.flood });
      } else if (f.type === 'beam') {
        const y = r.heightAt(f.x) + f.clear;
        this.ground.createFixture(new Box(1.6, 0.35, Vec2(f.x, y + 0.35), 0), { friction: 0.5, userData: { kind: 'beam' } });
        this.ents.push({ type: 'beam', x: f.x, y, clear: f.clear });
      } else if (f.type === 'rocks') {
        for (let i = 0; i < f.k; i++) {
          const x = f.x + i * 1.7 + (i % 2) * 0.4, s = 0.07 + ((i * 37) % 5) * 0.012, y = r.heightAt(x);
          this.ground.createFixture(new Polygon([Vec2(x - s * 2.2, y - 0.04), Vec2(x + s * 2.0, y - 0.04), Vec2(x + s * 1.0, y + s * 0.8), Vec2(x - s * 0.2, y + s), Vec2(x - s * 1.2, y + s * 0.7)]), { friction: 0.8, userData: { kind: 'rock' } });
          this.ents.push({ type: 'rock', x, y, s });
        }
      } else if (f.type === 'truck') {
        // a truck that will not be hurried, or (cart) a handcart pushed down the middle of the road
        const e = { type: 'truck', cart: !!f.cart, x: f.x, x0: f.x, until: f.x + (f.until ?? 150), speed: f.speed ?? (f.cart ? T.cartSpeed : T.truckSpeed), state: 'wait', aside: 0, honkAt: -1, stubborn: 0, honks: [], bumped: false, passPaid: false };
        const y = r.heightAt(f.x);
        e.body = W.createBody({ type: 'kinematic', position: Vec2(f.x, y) });
        if (f.cart) e.body.createFixture(new Box(1.1, 0.55, Vec2(-1.9, 0.75), 0), { friction: 0.5, userData: { kind: 'truck', ent: e } });
        else {
          e.body.createFixture(new Box(1.9, 1.05, Vec2(-1.1, 1.6), 0), { friction: 0.5, userData: { kind: 'truck', ent: e } });
          e.body.createFixture(new Box(0.75, 0.85, Vec2(1.6, 1.3), 0), { friction: 0.5, userData: { kind: 'truck', ent: e } });
        }
        this.ents.push(e);
      } else if (f.type === 'cow') {
        const y = r.heightAt(f.x);
        const e = { type: 'cow', x: f.x, y, state: 'lane', wait: 0, leave: 0, honked: 0, forced: false, look: 0 };
        e.fix = this.ground.createFixture(new Box(0.85, 0.65, Vec2(f.x, y + 0.65), 0), { friction: 0.5, userData: { kind: 'cow', ent: e } });
        this.ents.push(e);
      } else if (f.type === 'auto') {
        // an auto ahead: twitches, then stops dead for a fare; honk while it waits and it waves you by
        const e = { type: 'auto', bus: !!f.bus, x: f.x, x0: f.x, until: f.x + (f.until ?? 140), v: 0, state: 'wait', nextStop: f.x + (f.first ?? 16), stops: f.stops ?? 2, twitch: 0, stopT: 0, aside: 0, honked: 0, bumped: false, passPaid: false, rider: 0 };
        e.body = W.createBody({ type: 'kinematic', position: Vec2(f.x, r.heightAt(f.x)) });
        // a BEST bus is the same idea, longer: it pulls into its stops and lets you by
        e.body.createFixture(f.bus ? new Box(5.2, 1.45, Vec2(0, 1.75), 0) : new Box(0.72, 0.62, Vec2(0, 0.78), 0), { friction: 0.5, userData: { kind: 'auto', ent: e } });
        this.ents.push(e);
      } else if (f.type === 'baraat') {
        // a wedding procession filling the road: you follow at its pace until it turns off
        const e = { type: 'baraat', ganpati: !!f.ganpati, x: f.x, until: f.x + (f.until ?? 60), state: 'wait', honks: 0, gone: 0, len: f.ganpati ? 10 : 7.5, near: 0, forced: false };
        e.body = W.createBody({ type: 'kinematic', position: Vec2(f.x, r.heightAt(f.x)) });
        e.body.createFixture(new Box(e.len / 2, 0.9, Vec2(-e.len / 2, 0.9), 0), { friction: 0.5, userData: { kind: 'baraat', ent: e } });
        this.ents.push(e);
      } else if (f.type === 'naka') {
        // an overload check: a boom across the road; stop, get counted, pay for every piece over the rated load
        const y = r.heightAt(f.x);
        const e = { type: 'naka', x: f.x, y, state: 'closed', stopT: 0, open: 0 };
        e.fix = this.ground.createFixture(new Box(0.06, 0.6, Vec2(f.x, y + 0.6), 0), { friction: 0.3, userData: { kind: 'boom', ent: e } });
        this.ents.push(e);
      } else if (f.type === 'gate') {
        // a railway level crossing: the boom drops on a timer and a local runs through
        const y = r.heightAt(f.x);
        const e = { type: 'gate', x: f.x, y, period: f.period ?? 30, offset: f.offset ?? 0, state: 'open', down: 0, fined: false, held: false, stopped: false, train: -1 };
        e.fix = this.ground.createFixture(new Box(0.06, 0.6, Vec2(f.x, y + 0.6), 0), { friction: 0.3, userData: { kind: 'boom', ent: e } });
        e.fix.setSensor(true);
        this.ents.push(e);
      } else if (f.type === 'flood') {
        this.ents.push({ type: 'flood', x: f.x, len: f.len, depth: f.depth, level: f.level });
      } else if (f.type === 'joint') {
        this.ents.push({ type: 'joint', x: f.x });
      } else if (f.type === 'check') {
        this.checks.push({ x: f.x, taken: false });
        this.ents.push({ type: 'check', x: f.x });
      } else if (f.type === 'finish') {
        this.finish = { x: f.x, len: f.len, name: f.name, hold: 0 };
      } else if (f.type === 'pothole' || f.type === 'puddle' || f.type === 'breaker' || f.type === 'hump' || f.type === 'sign') {
        this.ents.push({ ...f });
      }
    }
  }

  wire() {
    const W = this.world;
    W.on('begin-contact', (c) => {
      const fa = c.getFixtureA(), fb = c.getFixtureB();
      const a = fa.getUserData() ?? {}, b = fb.getUserData() ?? {};
      this.onBegin(a, b, c); this.onBegin(b, a, c);
    });
    // grip depends on the surface under the tyre: tar or kachha, dry or wet, or a puddle
    W.on('pre-solve', (c) => {
      const a = c.getFixtureA().getUserData() ?? {}, b = c.getFixtureB().getUserData() ?? {};
      if (!((a.kind === 'wheel' && b.kind === 'ground') || (b.kind === 'wheel' && a.kind === 'ground'))) return;
      const wf = a.kind === 'wheel' ? c.getFixtureA() : c.getFixtureB();
      c.setFriction(this.gripAt(wf.getBody().getPosition().x));
    });
    W.on('post-solve', (c, imp) => {
      const a = c.getFixtureA().getUserData() ?? {}, b = c.getFixtureB().getUserData() ?? {};
      let j = 0;
      for (const v of imp.normalImpulses) j = Math.max(j, v);
      if (a.kind === 'item') this.impact(a.item, j, b);
      if (b.kind === 'item') this.impact(b.item, j, a);
      if ((a.kind === 'wheel' || b.kind === 'wheel') && j > 260 && this.state === 'drive') {
        this.emit({ type: 'thud', v: Math.min(1, j / 1400) });
      }
    });
  }

  gripAt(x) {
    const wet = this.job.wet ?? (this.job.sky === 'monsoon'), surf = this.road.surfAt(x);
    if (this.road.waterAt(x) > 0.02) return T.mu.puddle;
    for (const f of this.road.feats) if ((f.type === 'puddle' || (f.type === 'pothole' && f.water)) && Math.abs(x - f.x) < (f.w ?? 1.5) / 2) return T.mu.puddle;
    if (surf === 'kachha') return wet ? T.mu.wetKachha : T.mu.kachha;
    return wet ? T.mu.wetTar : T.mu.tar;
  }

  onBegin(me, other, c) {
    const floor = other.kind === 'ground' || other.kind === 'plank' || other.kind === 'rock';
    if (me.kind === 'item' && floor) {
      const it = me.item;
      if (this.state === 'load') { it.onFloor = true; return; }
      if ((this.state === 'drive' || this.state === 'crash') && !it.lost) this.pendingLoss.add(it); // joints can't be destroyed mid-step
    }
    if (me.kind === 'roof' && (floor || other.kind === 'beam') && this.state === 'drive') this.crash('roof');
    const veh = other.kind === 'cab' || other.kind === 'bed' || other.kind === 'frame' || other.kind === 'wheel';
    if (me.kind === 'auto' && veh && this.state === 'drive' && (me.ent.state === 'drive' || me.ent.state === 'twitch' || me.ent.state === 'stopping' || me.ent.state === 'stopped') && this.t - (me.ent.lastBump ?? -9) > 3) {
      me.ent.lastBump = this.t; me.ent.bumped = true;
      this.penalties.push({ label: 'Hit an auto', amount: -40 });
      this.emit({ type: 'flash', text: 'Into the back of the auto', sub: '−₹40 for his bumper. He had his indicator on.', bad: true });
      this.emit({ type: 'bang' });
    }
    if (me.kind === 'boom' && veh && this.state === 'drive' && me.ent.state === 'closed' && !me.ent.hit && this.speed() > 1.5) {
      me.ent.hit = true;
      this.penalties.push({ label: 'Hit the naka barrier', amount: -100 });
      this.emit({ type: 'flash', text: 'Into the barrier', sub: '−₹100, and a long talk with the havaldar', bad: true });
      this.emit({ type: 'bang' });
    }
    if (me.kind === 'truck' && (other.kind === 'cab' || other.kind === 'bed' || other.kind === 'frame' || other.kind === 'wheel') && this.state === 'drive') {
      const e = me.ent;
      if (e.state === 'lane' && e.aside < 0.5 && this.t - (e.lastBump ?? -9) > 3) {
        e.lastBump = this.t; e.bumped = true;
        this.penalties.push({ label: 'Ran into the truck', amount: -50 });
        this.emit({ type: 'flash', text: 'Into the truck', sub: '−₹50 for the dent', bad: true });
        this.emit({ type: 'bang' });
      }
    }
  }

  // Contact impulses only drive the sound: a stacked pot's impulse includes holding up
  // everything above it. Damage comes from the jolt each item actually feels (jolt()).
  impact(it, j, other) {
    if (this.state === 'load' || it.lost || it.broken) return;
    const dv = j / it.def.mass;
    if (dv > 1.4 && this.t - (it.lastSound ?? -1) > 0.12) {
      it.lastSound = this.t;
      this.emit({ type: 'knock', kind: it.def.kind, v: Math.min(1, dv / 6) });
    }
  }

  padded(it) {
    for (let ce = it.body.getContactList(); ce; ce = ce.next) {
      if (!ce.contact.isTouching()) continue;
      const u = ce.other.getFixtureList()?.getUserData();
      if (u?.kind === 'item' && u.item.def.padding) return true;
    }
    return false;
  }

  jolt(it, dv) {
    // for the dashboard: the hardest knock this frame, as a share of what this piece can take
    if (this.onBoard(it)) {
      const lim = it.def.live ? 0.85 : it.def.crack ? it.def.crack / (this.padded(it) ? T.padding : 1) : 0;
      if (lim) { this.shock = Math.max(this.shock ?? 0, dv / lim); if (this.stats && this.state === 'drive') this.stats.maxShock = Math.max(this.stats.maxShock, dv / lim); }
    }
    if (it.def.kind === 'murti') {
      if (dv > it.def.crack && this.t - (it.gripeT ?? -9) > 2.5 && this.onBoard(it)) {
        it.gripeT = this.t; this.gripes = (this.gripes ?? 0) + 1;
        const said = MURTI_SAYS[(this.gripes - 1) % MURTI_SAYS.length];
        this.penalties.push({ label: `${said[0]} (a hard jolt)`, amount: -20, gripe: true });
        this.emit({ type: 'flash', text: `“${said[0]}”`, sub: `${said[1]} −₹20 from the dakshina`, bad: true });
      }
      return;
    }
    if (it.def.live) { if (dv > 0.85) it.fear = (it.fear ?? 0) + (dv - 0.85) * 0.8 * (it.def.nerve ?? 1); return; }
    if (it.def.kind === 'person') {
      // passengers do not break, they complain, and it comes out of the shagun
      if (dv > it.def.crack && this.t - (it.gripeT ?? -9) > 2.5 && this.onBoard(it)) {
        it.gripeT = this.t; this.gripes = (this.gripes ?? 0) + 1;
        const said = GRIPES[((this.job.gripeStart ?? 0) + this.gripes - 1) % GRIPES.length];
        this.penalties.push({ label: `${said[0]} (a hard bump)`, amount: -10, gripe: true });
        this.emit({ type: 'flash', text: `“${said[0]}”`, sub: `${said[1]} −₹10 from the shagun`, bad: true });
      }
      return;
    }
    if (!it.def.crack) return;
    if (this.padded(it)) dv *= T.padding;
    if (dv <= it.def.crack) return;
    const dmg = (dv - it.def.crack) * it.def.fragility;
    it.cond = Math.max(0, it.cond - dmg);
    this.damageLog.push({ t: this.t, id: it.id, dmg, dv });
    if (this.air.on) this.air.dmg += dmg;
    if (it.def.kind === 'matka' && (it.cond <= 0.05 || dv > it.def.crack * 1.6)) {   // a pot dropped ~0.9 m onto wood shatters
      it.broken = true; it.cond = 0;
      this.lossLog.push({ t: this.t, id: it.id, what: 'broken' });
      this.emit({ type: 'crack', x: it.body.getPosition().x, y: it.body.getPosition().y });
      this.emit({ type: 'flash', text: 'A pot cracked', sub: `−₹${this.job.penalty.matka} to Kalu`, bad: true });
    } else if (it.def.kind === 'egg') {
      this.emit({ type: 'eggs', v: Math.min(1, dmg * 4) });
      if (!it.dentShown && dmg > 0.05) { it.dentShown = true; this.emit({ type: 'flash', text: 'Eggs cracked in a crate', sub: `About ${Math.round((1 - it.cond) * 150)} of 150 · cracked eggs come off the fare`, bad: true }); }
    } else if (dmg > 0.12 && it.def.kind !== 'matka' && !it.dentShown) {
      it.dentShown = true;
      this.emit({ type: 'flash', text: it.def.kind === 'can' ? 'A can took a dent' : 'A cylinder took a dent', sub: 'Dents come off the fare', bad: true });
    }
  }

  loseItem(it) {
    // the murti never goes on the road: a slip stops the drive and takes it back to the milestone
    if (it.def.sacred) { this.crash('murti'); return; }
    it.lost = true;
    this.lossLog.push({ t: this.t, id: it.id, what: 'lost' });
    const r = this.ropes.find((q) => q.item === it);
    if (r) this.untie(r, false);
    if (it.def.free) return;
    const pen = this.job.penalty[it.type] ?? 0;
    if (it.def.live) { it.body.setLinearVelocity(Vec2(-1.2, 0.5)); this.emit({ type: 'bleat', v: 1 }); this.emit({ type: 'flash', text: it.def.kind === 'dog' ? 'Moti jumped off' : 'A goat jumped off', sub: `${this.onBridge?.(it) ? 'Into the nala.' : 'It is in the fields now.'}${pen ? ` −₹${pen}` : ''}`, bad: true }); }
    else if (it.def.kind === 'person') this.emit({ type: 'flash', text: 'Someone fell off the tempo', sub: 'They are walking the rest of the way, and telling everyone why', bad: true });
    else this.emit({ type: 'flash', text: `${cap(it.def.label)} on the road`, sub: pen ? `−₹${pen}` : '', bad: true });
    this.emit({ type: 'lost', kind: it.def.kind, x: it.body.getPosition().x, y: it.body.getPosition().y });
  }

  emit(e) { this.events.push(e); }

  // -------------------------------------------------------------------------------- cargo
  addItem(type, x, y, angle = 0) {
    const d = ITEMS[type];
    const b = this.world.createBody({ type: 'dynamic', position: Vec2(x, y), angle, angularDamping: d.angDamp ?? 0.1, linearDamping: 0.02 });
    let shape;
    if (d.kind === 'matka') shape = new Circle(d.r);
    else if (d.kind === 'can') shape = new Polygon(canVerts(d.w, d.h));
    else if (d.kind === 'cyl') shape = new Polygon(cylVerts(d.w, d.h));
    else shape = new Box(d.w / 2, d.h / 2);
    const it = { id: this.nextId++, type, def: d, body: b, cond: 1, lost: false, broken: false, spilled: false, tilt: 0, onFloor: false };
    // in the rain a wet bed and wet gunny or cardboard slide more easily; a tarpaulin over the load keeps them dry
    const soaked = !this.kit.tarp && ['monsoon', 'surge', 'storm'].includes(this.job.sky) && (d.kind === 'sack' || d.kind === 'box');
    it.soaked = soaked;
    b.createFixture(shape, { density: 1, friction: d.friction * (soaked ? 0.8 : 1), restitution: 0.02, filterMaskBits: 0xffff & ~WHEEL, userData: { kind: 'item', item: it } });
    setMass(b, d.mass);
    this.items.push(it);
    return it;
  }

  addItemLocal(type, lx, ly, la = 0) {
    const p = this.chassis.getWorldPoint(Vec2(lx, ly));
    return this.addItem(type, p.x, p.y, this.chassis.getAngle() + la);
  }

  removeItem(it) {
    const r = this.ropes.find((q) => q.item === it);
    if (r) this.untie(r, true);
    this.world.destroyBody(it.body);
    this.items = this.items.filter((q) => q !== it);
  }

  itemTop(it) {
    // where a rope sits on the item, in its own frame
    const d = it.def;
    if (d.kind === 'matka') return Vec2(0, d.r * 0.9);
    return Vec2(0, d.h / 2 * 0.95);
  }

  // A rope runs from the front hook over the top of the item to the rear hook. It is a
  // stiff spring that only pulls, so its tension is a real number of newtons.
  tie(it) {
    if (this.ropesLeft <= 0 || this.ropes.some((r) => r.item === it)) return false;
    const top = this.itemTop(it);
    const wp = it.body.getWorldPoint(top);
    const len = (hook) => { const hp = this.chassis.getWorldPoint(Vec2(hook.x, hook.y)); return Math.hypot(wp.x - hp.x, wp.y - hp.y) * T.ropeTension; };
    this.ropes.push({ item: it, top, L: [len(HOOK_FRONT), len(HOOK_REAR)], load: 0, tension: 0 });
    this.ropesLeft--;
    return true;
  }

  untie(r, refund) {
    this.ropes = this.ropes.filter((q) => q !== r);
    if (refund) this.ropesLeft++;
  }

  pullRopes(dt) {
    const ch = this.chassis;
    for (const r of [...this.ropes]) {
      const b = r.item.body, p = b.getWorldPoint(r.top), vp = b.getLinearVelocityFromWorldPoint(p);
      let tmax = 0;
      [HOOK_FRONT, HOOK_REAR].forEach((hook, k) => {
        const h = ch.getWorldPoint(Vec2(hook.x, hook.y)), vh = ch.getLinearVelocityFromWorldPoint(h);
        const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy);
        if (d <= r.L[k] || d < 1e-4) return;
        const ux = dx / d, uy = dy / d;
        const rate = (vh.x - vp.x) * ux + (vh.y - vp.y) * uy;   // > 0 while the rope tightens
        const f = Math.max(0, T.ropeK * (d - r.L[k]) + T.ropeC * rate);
        b.applyForce(Vec2(ux * f, uy * f), p);
        ch.applyForce(Vec2(-ux * f, -uy * f), h);
        tmax = Math.max(tmax, f);
      });
      r.tension = tmax;
      r.load += (tmax - r.load) * Math.min(1, dt / 0.06);
      if (this.state === 'drive' && r.load > T.ropeStrength) {
        this.untie(r, false);
        this.emit({ type: 'snap' });
        this.emit({ type: 'flash', text: 'A rope snapped', sub: 'Whatever it held is loose now', bad: true });
      }
    }
  }

  onBoard(it) {
    if (it.lost) return false;
    const p = this.chassis.getLocalPoint(it.body.getPosition());
    return p.x > BED.x0 - 0.35 && p.x < 2.1 && p.y > -0.35;
  }

  loadStats() {
    let count = 0, kg = 0, mx = 0;
    const by = {};
    for (const it of this.items) {
      if (it.onFloor || !this.onBoard(it)) continue;
      kg += it.def.mass; mx += it.def.mass * this.chassis.getLocalPoint(it.body.getPosition()).x;
      if (!it.def.free) { count++; by[it.type] = (by[it.type] ?? 0) + 1; }
    }
    return { count, kg, by, comX: kg ? mx / kg : 0 };
  }

  // ---------------------------------------------------------------------------- lifecycle
  setVehicleStatic(on) {
    for (const b of this.vehBodies) { if (on) b.setStatic(); else b.setDynamic(); b.setAwake(true); }
  }

  startDrive() {
    // anything still on the floor goes back to the yard
    for (const it of [...this.items]) if (it.onFloor || !this.onBoard(it)) this.removeItem(it);
    this.loaded = this.items.filter((it) => !it.def.free).length;
    this.loadedByType = {};
    for (const it of this.items) if (!it.def.free) this.loadedByType[it.type] = (this.loadedByType[it.type] ?? 0) + 1;
    // what the Ustaad goals look at: the run's top speed on a bridge, its longest jump, hard stops for cows, ropes used
    this.stats = { ropes: this.ropes.length, maxAir: 0, bridgeKmh: 0, cowBrakes: 0, maxKmh: 0, gateStops: 0, maxShock: 0, maxLean: 0, roped: this.ropes.map((r) => r.item.type) };
    this.setVehicleStatic(false);
    this.state = 'drive';
    this.settleT = 0.5;
    this.startX = this.chassis.getPosition().x; this.maxX = this.startX; this.ending = null;
    if (this.job.endless) { this.diesel = this.job.endless.tank; this.dieselLow = false; }
    this.snapshot();
  }

  // Khula rasta: no milestones to go back to; the run ends where it ends, and the distance stands
  endRun(why) {
    if (this.ending) return;
    this.ending = why; this.dist = Math.max(0, this.maxX - this.startX);
    this.state = 'crash'; this.crashT = 0;
    const m = Math.round(this.dist);
    const say = { over: ['Tempo over', `The run ends at ${m} m`], half: ['Half the load is gone', `The run ends at ${m} m`], stop: ['You pull over', `The run ends at ${m} m`], dry: ['Out of diesel', `The engine coughs and stops at ${m} m`] }[why];
    this.emit({ type: 'flash', text: say[0], sub: say[1], bad: why !== 'stop' });
    if (why === 'over') this.emit({ type: 'bang' });
  }

  snapshot() {
    const bodies = [...this.vehBodies, ...this.items.map((i) => i.body), ...this.planks];
    this.checkpoint = {
      at: this.chassis.getPosition().x,
      bodies: bodies.map((b) => ({ b, x: b.getPosition().x, y: b.getPosition().y, a: b.getAngle() })),
      items: this.items.map((i) => ({ i, cond: i.cond, lost: i.lost, broken: i.broken, spilled: i.spilled })),
      ropes: this.ropes.map((r) => ({ item: r.item, top: r.top, L: [...r.L] })),
      ropesLeft: this.ropesLeft,
      lossLen: this.lossLog.length,
    };
  }

  restore() {
    const s = this.checkpoint;
    for (const r of [...this.ropes]) this.untie(r, false);
    for (const q of s.bodies) { q.b.setTransform(Vec2(q.x, q.y), q.a); q.b.setLinearVelocity(Vec2(0, 0)); q.b.setAngularVelocity(0); q.b.setAwake(true); }
    for (const q of s.items) Object.assign(q.i, { cond: q.cond, lost: q.lost, broken: q.broken, spilled: q.spilled, tilt: 0 });
    for (const q of s.ropes) this.ropes.push({ item: q.item, top: q.top, L: [...q.L], load: 0, tension: 0 });
    this.ropesLeft = s.ropesLeft;
    this.lossLog.length = s.lossLen;
    // anything on the road ahead of the checkpoint resets
    for (const e of this.ents) {
      if (e.type === 'cow' && e.x > s.at && e.state !== 'lane') { e.state = 'lane'; e.wait = 0; e.leave = 0; e.forced = false; e.fix.setSensor(false); }
    }
    this.air = { on: false, t: 0, start: 0, dmg: 0 };
    this.settleT = 0.6;
  }

  crash(why) {
    if (this.state !== 'drive') return;
    if (this.job.endless) { this.endRun('over'); return; }
    this.state = 'crash';
    this.crashT = 0;
    this.faults++;
    const say = { pit: ['Into the nala', 'Back to the last milestone'], drown: ['Water in the engine', 'It coughed once and died. Pushed back to the last milestone'],
      murti: ['Bappa slipped', 'Everyone stopped the tempo. Back to the last milestone, slowly this time'] }[why] ?? ['Tempo over', 'Back to the last milestone'];
    this.emit({ type: 'flash', text: say[0], sub: `${say[1]} · −₹${T.faultCost}`, bad: true });
    this.emit({ type: 'bang' });
  }

  // ---------------------------------------------------------------------------- per step
  speed() {
    const v = this.chassis.getLinearVelocity(), a = this.chassis.getAngle();
    return v.x * Math.cos(a) + v.y * Math.sin(a);
  }

  touching(body) {
    for (let ce = body.getContactList(); ce; ce = ce.next) {
      const c = ce.contact;
      if (c.isTouching() && !c.getFixtureA().isSensor() && !c.getFixtureB().isSensor()) return true;
    }
    return false;
  }

  // the loading hand: carry an item toward a point, weightless while held
  drag(it, x, y, a) {
    const b = it.body, p = b.getPosition();
    let vx = (x - p.x) * 14, vy = (y - p.y) * 14;
    const m = Math.hypot(vx, vy); if (m > 9) { vx *= 9 / m; vy *= 9 / m; }
    b.setLinearVelocity(Vec2(vx, vy));
    b.setAngularVelocity(normAngle(a - b.getAngle()) * 14);
    b.applyForceToCenter(Vec2(0, b.getMass() * T.g));
    b.setAwake(true);
  }

  release(it) { const v = it.body.getLinearVelocity(); it.body.setLinearVelocity(Vec2(v.x * 0.2, Math.min(0, v.y * 0.2))); it.body.setAngularVelocity(0); }

  resetToCheckpoint() {
    if (this.state !== 'drive' || !this.checkpoint) return;
    if (this.job.endless) { this.endRun('stop'); return; }
    this.faults++;
    this.emit({ type: 'flash', text: 'Back to the last milestone', sub: `−₹${T.faultCost}`, bad: true });
    this.restore();
  }

  // the item under a point, for the loading hand
  pick(x, y) {
    const p = Vec2(x, y);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.body.getFixtureList().testPoint(p)) return it;
    }
    return null;
  }

  frontX() { return this.chassis.getWorldPoint(Vec2(2.04, 0)).x; }

  // remember where every body was before this step, so a frame drawn between two steps can
  // show it where it really is at that instant instead of where the last step left it
  savePrev() {
    for (let b = this.world.getBodyList(); b; b = b.getNext()) { const p = b.getPosition(); b._px = p.x; b._py = p.y; b._pa = b.getAngle(); }
  }

  step(dt, input = {}) {
    this.savePrev();
    this.t += dt;
    const ch = this.chassis;
    if (this.state === 'drive') {
      if (this.settleT > 0) { this.settleT -= dt; input = { brake: true }; }
      this.updateRoadLife(dt, input);
      this.control(dt, input);
      this.weather(dt);
      if (this.clockOn) this.clock += dt;
      if (this.stats) {
        const k = this.inputState.kmh ?? 0, cx = ch.getPosition().x;
        if (k > this.stats.maxKmh) this.stats.maxKmh = k;
        for (const e of this.ents) if (e.type === 'bridge' && cx > e.x && cx < e.x + e.len && k > this.stats.bridgeKmh) this.stats.bridgeKmh = k;
      }
    } else if (this.state === 'crash') {
      this.crashT += dt;
      this.control(dt, {});
      if (this.crashT > 1.6) { if (this.ending) this.deliver(); else { this.restore(); this.state = 'drive'; } }
    }
    this.pullRopes(dt);
    const live = this.state === 'drive' || this.state === 'crash';
    if (live) for (const it of this.items) { const v = it.body.getLinearVelocity(); it.pv = { x: v.x, y: v.y }; }
    this.world.step(dt, T.velIt, T.posIt);
    if (live) for (const it of this.items) {
      if (it.lost || it.broken || !it.pv) continue;
      const v = it.body.getLinearVelocity();
      this.jolt(it, Math.hypot(v.x - it.pv.x, v.y - it.pv.y + T.g * dt));
    }
    for (const it of this.pendingLoss) if (!it.lost) this.loseItem(it);
    this.pendingLoss.clear();
    if (this.job.endless && this.state === 'drive') {
      const x = this.chassis.getPosition().x; if (x > this.maxX) this.maxX = x;
      const gone = this.items.filter((it) => !it.def.free && (it.lost || it.broken)).length;
      if (this.loaded && gone >= Math.ceil(this.loaded / 2)) this.endRun('half');
      // the tank drains while the engine runs; the boy with the can at each milestone tops it up
      this.diesel -= dt;
      if (this.diesel < 10 && !this.dieselLow) { this.dieselLow = true; this.emit({ type: 'flash', text: 'Diesel is low', sub: 'Make the next milestone: there is a can there', bad: true }); }
      if (this.diesel <= 0) this.endRun('dry');
    }

    if (this.state === 'drive') {
      const pos = ch.getPosition();
      // spills, ropes, losses
      for (const it of this.items) {
        if (it.lost) continue;
        if (it.def.kind === 'can' && !it.spilled) {
          const up = Math.abs(normAngle(it.body.getAngle()));
          it.tilt = up > T.spillAngle ? it.tilt + dt : 0;
          if (it.tilt > T.spillTime) {
            it.spilled = true; it.cond = Math.min(it.cond, 0.5);
            this.lossLog.push({ t: this.t, id: it.id, what: 'spilled' });
            this.emit({ type: 'spill', x: it.body.getPosition().x, y: it.body.getPosition().y });
            this.emit({ type: 'flash', text: 'A lid came off', sub: 'Cans must stand. Half that can is gone.', bad: true });
          }
        }
        if (!it.lost && it.body.getPosition().y < this.road.heightAt(it.body.getPosition().x) - 0.6) this.loseItem(it);
      }
      // checkpoints
      for (const c of this.checks) {
        if (!c.taken && pos.x > c.x && Math.abs(normAngle(ch.getAngle() - this.road.slopeAt(pos.x))) < 0.35 && !this.air.on) {
          c.taken = true; this.snapshot();
          this.emit({ type: 'check' });
          if (this.job.endless) { this.diesel = Math.min(this.job.endless.tank, this.diesel + this.job.endless.refill); if (this.diesel >= 10) this.dieselLow = false; }
        }
      }
      // air and landings
      const rt = this.touching(this.rear.body), ft = this.touching(this.front.body);
      const airborne = !rt && !ft;
      if (airborne) {
        if (!this.air.on) { this.air = { on: true, t: 0, start: this.t, dmg: 0 }; }
        this.air.t += dt;
        if (this.stats && this.air.t > this.stats.maxAir) this.stats.maxAir = this.air.t;
      } else if (this.air.on) {
        if (this.air.t > 0.42) this.landCheck = { t: this.t, air: this.air.t, ang: Math.abs(normAngle(ch.getAngle() - this.road.slopeAt(pos.x))), dmg0: this.air.dmg, n0: this.damageLog.length };
        this.air.on = false;
      }
      if (this.landCheck && this.t - this.landCheck.t > 0.45) {
        const lc = this.landCheck; this.landCheck = null;
        const later = this.damageLog.slice(lc.n0).reduce((s, d) => s + d.dmg, 0);
        if (lc.ang < 0.22 && lc.dmg0 + later < 0.02) this.tip('Clean landing', 10, `${lc.air.toFixed(1)} s in the air, nothing moved`);
      }
      // turned over, or into the nala
      const tiltV = Math.abs(normAngle(ch.getAngle() - this.road.slopeAt(pos.x)));
      this.overT = tiltV > 1.7 ? (this.overT ?? 0) + dt : 0;
      if (this.overT > 0.7) this.crash('over');
      if (pos.y < this.road.heightAt(pos.x) - 1.2) this.crash('pit');
      // delivered
      const fz = this.finish;
      if (fz && pos.x > fz.x && pos.x < fz.x + fz.len && Math.abs(this.speed()) < 0.5) {
        fz.hold += dt;
        if (fz.hold > 0.4) this.deliver();
      } else if (fz) fz.hold = 0;
    }
  }

  tip(label, amount, sub) {
    this.tips.push({ label, amount });
    this.emit({ type: 'flash', text: label, sub: `+₹${amount}${sub ? ' · ' + sub : ''}` });
    this.emit({ type: 'tip' });
  }

  control(dt, input) {
    const ch = this.chassis, s = this.inputState;
    let gas = !!input.gas, brake = !!input.brake;
    if (this.forcedBrake) { gas = false; brake = true; }
    if (this.state === 'crash') { gas = false; brake = false; }
    if (gas && !this.clockOn && this.state === 'drive' && this.settleT <= 0) this.clockOn = true;
    s.thr = gas ? Math.min(1, s.thr + dt / T.throttleRise) : Math.max(0, s.thr - dt / 0.12);
    s.brk = brake ? Math.min(1, s.brk + dt / (T.brakeRise * (this.kit.drums ? 0.75 : 1))) : Math.max(0, s.brk - dt / 0.1);
    const R = this.rear, F = this.front;
    const ws = -R.body.getAngularVelocity() * R.r;   // rear wheel ground speed
    const omegaMax = T.vmax / R.r;
    if (brake && ws < 0.35 && !this.forcedBrake && s.revHold > 0.6) {
      // reverse
      R.joint.enableMotor(true); R.joint.setMotorSpeed(T.revOmega); R.joint.setMaxMotorTorque(T.revTorque);
      F.joint.enableMotor(true); F.joint.setMotorSpeed(0); F.joint.setMaxMotorTorque(T.coastTorque);
      s.mode = 'rev';
    } else if (brake) {
      const tq = T.brakeTorque * (this.kit.drums ? 1.33 : 1) * (0.3 + 0.7 * s.brk) * (this.forcedBrake ? 1.25 : 1);
      for (const w of [R, F]) { w.joint.enableMotor(true); w.joint.setMotorSpeed(0); w.joint.setMaxMotorTorque(tq); }
      s.mode = 'brake';
    } else if (s.thr > 0) {
      const frac = Math.min(1, Math.abs(ws) / T.vmax);
      // a small diesel: full torque at low speed, then limited by power, so weight costs speed on a climb
      const tq = Math.min(T.torque * Math.max(0.2, 1 - frac * frac), T.power * R.r / Math.max(0.5, Math.abs(ws))) * s.thr;
      R.joint.enableMotor(true); R.joint.setMotorSpeed(-omegaMax); R.joint.setMaxMotorTorque(tq);
      F.joint.enableMotor(true); F.joint.setMotorSpeed(0); F.joint.setMaxMotorTorque(4);
      s.mode = 'gas';
    } else {
      for (const w of [R, F]) { w.joint.enableMotor(true); w.joint.setMotorSpeed(0); w.joint.setMaxMotorTorque(T.coastTorque); }
      s.mode = 'coast';
    }
    s.revHold = brake && ws < 0.35 ? (s.revHold ?? 0) + dt : 0;
    // bump stops: the spring stiffens hard near the end of its travel
    for (const w of [R, F]) {
      const tr = w.joint.getJointTranslation();
      if (tr > this.bumpAt) {
        const up = ch.getWorldVector(Vec2(0, 1));
        const f = T.bumpK * (tr - this.bumpAt) + T.bumpC * Math.max(0, w.joint.getJointSpeed());
        const at = w.body.getPosition();
        ch.applyForce(Vec2(up.x * f, up.y * f), at);
        w.body.applyForce(Vec2(-up.x * f, -up.y * f), at);
      }
    }
    // tipping the tempo in the air
    if (this.air.on && this.air.t > 0.06 && this.state === 'drive') {
      const I = ch.getInertia();
      const dir = (input.gas ? 1 : 0) - (input.brake ? 1 : 0);
      if (dir) ch.applyTorque(dir * I * T.airAccel);
      const w = ch.getAngularVelocity();
      if (Math.abs(w) > T.maxSpin) ch.setAngularVelocity(Math.sign(w) * T.maxSpin);
    }
    // engine note for the sound
    const kmh = Math.abs(ws) * 3.6;
    const gears = [0, 14, 26, 38, 99];
    let gi = 0; while (kmh > gears[gi + 1]) gi++;
    const inGear = (kmh - gears[gi]) / (gears[gi + 1] - gears[gi]);
    s.rpm = kmh < 2 ? 900 + 900 * s.thr : 1300 + inGear * 2100 + s.thr * 250;
    s.kmh = kmh; s.gear = gi + 1;
  }

  updateRoadLife(dt, input) {
    const ch = this.chassis, x = ch.getPosition().x, fx = this.frontX(), v = this.speed();
    this.forcedBrake = false;
    if (input.horn && !this.hornHeld) this.honk();
    this.hornHeld = !!input.horn;
    for (const e of this.ents) {
      if (e.type === 'cow') {
        if (e.state === 'lane') {
          const d = e.x - 0.9 - fx;
          if (d > -1 && d < v * v / (2 * Math.min(T.cowDecel, this.gripAt(fx) * 9.8 * 0.75)) + 1.6 && v > 0.8) {
            this.forcedBrake = true;
            if (!e.forced) { e.forced = true; if (this.stats) this.stats.cowBrakes++; this.emit({ type: 'flash', text: 'Cow on the road', sub: 'Your foot went to the brake on its own', bad: true }); this.emit({ type: 'moo' }); }
          }
          if (Math.abs(v) < 0.8 && d < 18 && d > -1) e.wait += dt;
          // a plain horn makes a cow look round and stay; a pressure horn moves her on
          if (e.wait > T.cowWait + (e.honked ? (this.kit.horn ? -0.9 : 1.6) : 0)) {
            e.state = 'leaving'; e.leave = 0; e.fix.setSensor(true);
            if (!e.forced) this.tip('Waited for the cow', 20, 'Slowed in time');
          }
        } else if (e.state === 'leaving') {
          e.leave += dt; if (e.leave > 2.6) e.state = 'gone';
        }
        e.look = Math.max(0, e.look - dt);
      } else if (e.type === 'truck') this.updateTruck(e, dt, x, fx);
      else if (e.type === 'auto') this.updateAuto(e, dt, x, fx);
      else if (e.type === 'baraat') this.updateBaraat(e, dt, x, fx, v);
      else if (e.type === 'naka') this.updateNaka(e, dt, fx, v);
      else if (e.type === 'gate') this.updateGate(e, dt, x, fx, v);
    }
    if (this.state === 'drive') this.updateGoats(dt);
  }

  // the far edge of the nearest live hazard ahead, so the camera can keep it in view
  hazardAhead() {
    const fx = this.frontX(); let best = null;
    for (const e of this.ents) {
      let a = null, b = null;
      if (e.type === 'auto' && e.state !== 'wait' && e.state !== 'gone' && e.state !== 'aside') { a = e.x - 0.8; b = e.x + 1.0; }
      else if (e.type === 'cow' && e.state === 'lane') { a = e.x - 0.9; b = e.x + 1.2; }
      else if (e.type === 'baraat' && e.state === 'march') { a = e.x - e.len; b = e.x - e.len + 4; }
      else if (e.type === 'naka' && e.state === 'closed') { a = e.x; b = e.x + 3.8; }
      else if (e.type === 'gate' && e.state !== 'open') { a = e.x; b = e.x + 4.5; }
      else if (e.type === 'truck' && e.state === 'lane') { a = e.x - 3; b = e.x - 1; }
      if (a == null || a - fx < -0.5 || a - fx > 16) continue;
      if (best == null || a < best.a) best = { a, b };
    }
    return best?.b ?? null;
  }

  // put a kinematic body where its entity says, following the road
  placeKinematic(e, dt) {
    const y = this.road.heightAt(e.x), ang = this.road.slopeAt(e.x), p = e.body.getPosition();
    e.body.setLinearVelocity(Vec2((e.x - p.x) / dt, (y - p.y) / dt));
    e.body.setAngularVelocity(normAngle(ang - e.body.getAngle()) / dt);
  }

  updateAuto(e, dt, x, fx) {
    const gap = e.x - 0.75 - fx;
    if (e.state === 'wait') { if (x > e.x0 - 26) { e.state = 'drive'; e.v = 0; } }   // waiting at the kerb, it pulls out in front of you
    else if (e.state === 'drive') {
      e.v = Math.min(T.autoSpeed, e.v + 2.2 * dt);
      // a fare waves from the roadside: the auto twitches toward the kerb, then stops
      if (e.stops > 0 && e.x > e.nextStop && gap < 30 && gap > 1) { e.state = 'twitch'; e.twitch = 0; }
    } else if (e.state === 'twitch') {
      e.twitch += dt;
      if (e.twitch > 0.65) e.state = 'stopping';
    } else if (e.state === 'stopping') {
      e.v = Math.max(0, e.v - T.autoStopDecel * dt);
      if (e.v === 0) { e.state = 'stopped'; e.stopT = 0; }
    } else if (e.state === 'stopped' && e.bus) {
      // a bus pulls right into the stop: the lane is yours
      e.stopT += dt;
      if (e.stopT > 0.5) { e.state = 'aside'; e.stopT = 0; for (const f of fixtures(e.body)) f.setSensor(true); }
    } else if (e.state === 'stopped') {
      e.stopT += dt; e.rider = Math.min(1, e.stopT / 2.2);
      if (e.stopT > 3.2) { e.state = 'drive'; e.stops--; e.nextStop = e.x + 30; e.rider = 0; }
    } else if (e.state === 'aside') {
      e.aside = Math.min(1, e.aside + dt / 0.9);
      if (e.bus) {
        // after the stop it pulls back out, if you are still behind it
        e.stopT += dt;
        if (e.stopT > 6 && fx < e.x - 6.4 && e.stops > 1) { e.state = 'drive'; e.aside = 0; e.stops--; e.nextStop = e.x + 40; for (const f of fixtures(e.body)) f.setSensor(false); }
      }
    }
    if (e.state !== 'wait') e.x += (e.state === 'aside' ? 0 : e.v) * dt;
    if (e.state === 'aside' && !e.passPaid && x - 1 > e.x + (e.bus ? 5.4 : 1.2)) { e.passPaid = true; if (!e.bumped && !e.bus) this.tip('Passed the auto', 15, 'Waited for the fare, one honk, and he waved you on'); }
    if ((e.state === 'drive' && e.x > e.until) || (e.state === 'aside' && e.passPaid && x > e.x + 25)) { e.state = 'gone'; for (const f of fixtures(e.body)) f.setSensor(true); }
    if (e.state === 'gone') e.goneT = (e.goneT ?? 0) + dt;
    this.placeKinematic(e, dt);
  }

  updateBaraat(e, dt, x, fx, v) {
    const tail = e.x - e.len, gap = tail - fx;
    if (e.state === 'wait') { if (x > tail - 55) e.state = 'march'; }
    else if (e.state === 'march') {
      e.x += T.baraatSpeed * dt;
      e.near = gap < 20 ? Math.min(1, e.near + dt) : Math.max(0, e.near - dt);
      if (gap > -1 && (gap < 1.0 || (gap < v * v / (2 * Math.min(T.cowDecel, this.gripAt(fx) * 9.8 * 0.75)) + 1.4 && v > 0.6))) {
        this.forcedBrake = true;
        if (!e.forced) { e.forced = true; this.emit({ type: 'flash', text: e.ganpati ? 'A Ganpati procession' : 'A baraat on the road', sub: e.ganpati ? 'Nobody overtakes Bappa. Follow the dhol-tasha.' : 'Nobody overtakes a baraat. Follow the band.', bad: false }); }
      }
      if (e.x > e.until) {
        e.state = 'turning'; for (const f of fixtures(e.body)) f.setSensor(true);
        if (!e.honks) this.tip(e.ganpati ? 'Prasad from the mandal' : 'Shagun from the baraat', 30, e.ganpati ? 'You followed the procession without one honk' : 'You followed the band without one honk');
      }
    } else if (e.state === 'turning') { e.gone += dt; e.near = Math.max(0, e.near - dt * 0.5); if (e.gone > 3) e.state = 'gone'; }
    this.placeKinematic(e, dt);
  }

  updateNaka(e, dt, fx, v) {
    if (e.state === 'closed') {
      const gap = e.x - 0.1 - fx;
      if (gap > -0.5 && (gap < 1.2 || (gap < v * v / (2 * Math.min(T.cowDecel, this.gripAt(fx) * 9.8 * 0.75)) + 1.0 && v > 0.6))) {
        this.forcedBrake = true;
        if (!e.forced) { e.forced = true; this.emit({ type: 'flash', text: 'Overload check', sub: 'Stop at the barrier and get counted' }); this.emit({ type: 'whistle' }); }
      }
      e.stopT = gap > -0.5 && gap < 7 && Math.abs(v) < 0.4 ? e.stopT + dt : 0;
      if (e.stopT > 1.3) {
        const on = this.items.filter((it) => !it.def.free && !it.lost && this.onBoard(it)).length;
        const over = Math.max(0, on - this.job.rated);
        if (over) {
          const fine = over * T.nakaFine;
          this.penalties.push({ label: `Overload fine, ${over} over the rated ${this.job.rated}`, amount: -fine });
          this.emit({ type: 'flash', text: `Challan: −₹${fine}`, sub: `“Rated ${this.job.rated} ka hai, tum ${on} leke ghoom rahe ho.”`, bad: true });
        } else this.emit({ type: 'flash', text: 'Counted and cleared', sub: '“Theek hai. Jao.”' });
        e.state = 'open'; e.fix.setSensor(true); this.emit({ type: 'check' });
      }
    } else e.open = Math.min(1, e.open + dt / 1.1);
  }

  // standing water, the wind off the sea, and fish on melting ice
  weather(dt) {
    const ch = this.chassis, p = ch.getPosition(), road = this.road, v = ch.getLinearVelocity();
    // water: drag on the wheels and the bed, and an engine that drowns if the water gets to it
    const wr = road.waterAt(this.rear.body.getPosition().x), wf = road.waterAt(this.front.body.getPosition().x), w = Math.max(wr, wf);
    // deep water is called out before you reach it, while there is still room to slow down
    const fx = this.frontX();
    for (const f of road.floods) if (!f.told && f.depth > 0.25 && f.x - fx < 16 && f.x - fx > 0) { f.told = true; this.floodTold = true; this.emit({ type: 'flash', text: f.depth > 0.4 ? 'Deep water ahead' : 'Water ahead, knee deep', sub: 'Down to a crawl before you go in. Fast, and the wave reaches the engine', bad: true }); }
    if (w > 0.02) {
      ch.applyForce(Vec2(-T.waterDrag * v.x * Math.min(0.6, (wr + wf) / 2 + 0.05), 0), p);
      this.waveT = w > T.waveDepth && Math.abs(v.x) > T.waveSpeed ? (this.waveT ?? 0) + dt : Math.max(0, (this.waveT ?? 0) - dt);
      if (!this.floodTold) { this.floodTold = true; if (!this.job.floodHint) this.emit({ type: 'flash', text: 'Water over the road', sub: 'Slow and steady. Go in fast and the wave reaches the engine' }); }
      // the air filter sits low under the cab: the engine drowns when the water stands over it
      const lvl = road.floods.find((f) => p.x > f.x - 2 && p.x < f.x + f.len + 2)?.level, intake = ch.getWorldPoint(Vec2(1.45, -0.6 + T.drownDepth)).y;
      this.soakT = lvl != null && lvl > intake ? (this.soakT ?? 0) + dt : 0;
      if (this.soakT > 0.35 || this.waveT > 0.45) { this.waveT = 0; this.soakT = 0; this.crash('drown'); return; }
      this.inWater = w;
    } else { this.inWater = 0; this.waveT = 0; }
    // gusts off the sea push back on anything that stands above the side boards
    const s = road.gustAt(p.x);
    if (s > 0) {
      const k = Math.max(0, Math.min(1, nz(this.clock * 0.55 + 3) * 1.7 - 0.35)), gust = s * (0.4 + 0.6 * k);
      this.gustNow = gust;
      const rail = ch.getWorldPoint(Vec2(0, 0.34)).y, q = T.gustK * gust * gust * (this.kit.tarp ? 1.35 : 1);
      for (const it of this.items) {
        if (it.lost || !this.onBoard(it)) continue;
        const top = it.body.getWorldPoint(this.itemTop(it)).y, exp = Math.max(0, Math.min(it.def.h ?? 0.4, top - rail));
        if (exp <= 0) continue;
        const at = it.body.getWorldPoint(Vec2(0, (it.def.h ?? 0.4) * 0.2));
        it.body.applyForce(Vec2(-q * exp * (it.def.sail ? 1.3 : 0.8), 0), at);
      }
      ch.applyForce(Vec2(-q * 1.5, 0), ch.getWorldPoint(Vec2(1.4, 0.9)));
      if (!this.gustTold && gust > s * 0.7) { this.gustTold = true; this.emit({ type: 'flash', text: 'Wind off the sea', sub: 'It pushes on anything standing above the side boards' }); }
    } else this.gustNow = 0;
    // a tall load leaning on the bed
    if (this.stats) for (const it of this.items) if (it.def.sail && !it.lost && this.onBoard(it)) this.stats.maxLean = Math.max(this.stats.maxLean, Math.abs(normAngle(it.body.getAngle() - ch.getAngle())) * 180 / Math.PI);
    // fish: after a while the ice gives up, and every second comes off the fare
    const fr = this.job.fresh;
    if (fr && this.clockOn && this.clock > fr.after && !this.meltTold) { this.meltTold = true; this.emit({ type: 'flash', text: 'The ice is going', sub: 'From now every second comes off the fish fare', bad: true }); }
  }

  // a railway level crossing: open, then the bell and lights, then the boom and a train
  updateGate(e, dt, x, fx, v) {
    const ph = ((this.clock + e.offset) % e.period + e.period) % e.period, closeAt = e.period - 12, warnAt = closeAt - 3.5;
    const rearX = this.chassis.getWorldPoint(Vec2(-1.4, 0)).x, under = rearX < e.x + 0.3 && fx > e.x - 0.3;
    const want = !this.clockOn ? 'open' : ph < warnAt ? 'open' : ph < closeAt ? 'warn' : 'closed';
    if (want === 'warn' && e.state === 'open') this.emit({ type: 'bell' });
    // the gateman does not bring the boom down on a vehicle: he waits, and you pay for it
    if (want === 'closed' && under) {
      e.state = 'warn';
      if (!e.fined) { e.fined = true; this.penalties.push({ label: 'Crossed the line on the bell', amount: -T.gateFine }); this.emit({ type: 'flash', text: `Challan: −₹${T.gateFine}`, sub: '“Ghanti baj rahi thi! Railway line hai, sadak nahi.”', bad: true }); this.emit({ type: 'whistle' }); }
    } else e.state = want;
    if (e.state === 'warn' && under && !e.fined && fx > e.x + 0.5 && ph > warnAt + 1.2) {
      e.fined = true; this.penalties.push({ label: 'Crossed the line on the bell', amount: -T.gateFine });
      this.emit({ type: 'flash', text: `Challan: −₹${T.gateFine}`, sub: '“Ghanti baj rahi thi! Railway line hai, sadak nahi.”', bad: true }); this.emit({ type: 'whistle' });
    }
    const closed = e.state === 'closed';
    e.down = closed ? Math.min(1, e.down + dt / 1.4) : e.state === 'open' ? Math.max(0, e.down - dt / 1.6) : e.down;
    e.fix.setSensor(!(closed && e.down > 0.6));
    e.train = closed ? ph - closeAt : -1;   // seconds since the boom came down, for the train
    if (closed && e.train > 1.8 && e.train < 1.8 + dt * 1.5) this.emit({ type: 'train' });
    if (e.state !== 'open') {
      const gap = e.x - 0.1 - fx;
      if (closed && gap > -0.5 && (gap < 1.2 || (gap < v * v / (2 * Math.min(T.cowDecel, this.gripAt(fx) * 9.8 * 0.75)) + 1.0 && v > 0.6))) this.forcedBrake = true;
      if (!e.stopped && gap > -0.5 && gap < 10 && Math.abs(v) < 0.4) { e.stopped = true; if (this.stats) this.stats.gateStops++; }
    }
  }

  // live goats shift about, and jump off when scared enough, unless tied
  updateGoats(dt) {
    // packed past the rated number, animals get restless: every extra one makes the rest edgier
    const live = this.items.filter((it) => it.def.live && !it.lost && this.onBoard(it)).length;
    const crowd = Math.max(0, live - this.job.rated);
    if (crowd && this.settleT <= 0 && !this.crowdTold && this.t > 6) { this.crowdTold = true; this.emit({ type: 'flash', text: 'The goats are packed too tight', sub: 'They are getting restless. The tied ones will stay.', bad: true }); this.emit({ type: 'bleat', v: 0.8 }); }
    for (const it of this.items) {
      if (!(it.def.live || it.def.kind === 'person') || it.lost) continue;
      const b = it.body, m = it.def.mass, a = normAngle(b.getAngle() - this.chassis.getAngle());
      b.applyTorque(-a * m * 9 - b.getAngularVelocity() * m * 1.6);           // a goat keeps its feet, a guest holds the rail
      if (!it.def.live) continue;
      it.fear = Math.max(0, (it.fear ?? 0) - dt * 0.08 + (crowd && this.onBoard(it) ? dt * 0.045 * crowd : 0));
      it.shiftT = (it.shiftT ?? 1 + Math.random() * 2) - dt;
      const tied = this.ropes.some((r) => r.item === it);
      if (it.shiftT <= 0) {
        it.shiftT = 1.4 + Math.random() * 2.4;
        const dir = Math.random() < 0.5 ? -1 : 1;
        b.applyLinearImpulse(Vec2(dir * m * (0.35 + it.fear * 0.4), m * 0.4), b.getWorldPoint(Vec2(0, -0.1)));
        it.face = dir;
        if (Math.random() < 0.35) this.emit({ type: 'bleat', v: 0.5 + Math.min(0.5, it.fear) });
      }
      if (it.fear > 1 && !tied && this.onBoard(it)) {
        it.fear = 0.2;
        const dir = Math.random() < 0.6 ? -1 : 1;
        b.applyLinearImpulse(Vec2(dir * m * 1.6, m * 3.4), b.getWorldCenter());
        this.emit({ type: 'bleat', v: 1 });
        this.emit({ type: 'flash', text: it.def.kind === 'dog' ? 'Moti wants off' : 'A goat is trying to jump', sub: 'Tie it, or take that one slower', bad: true });
      }
    }
  }

  onBridge(it) {
    const x = it.body.getPosition().x;
    return this.road.feats.some((f) => f.type === 'bridge' && x > f.x - 0.5 && x < f.x + f.len + 0.5);
  }

  honk() {
    this.emit({ type: 'horn' });
    const fx = this.frontX();
    // a horn right over their heads spooks every goat that is not tied
    let spooked = 0;
    for (const it of this.items) {
      if (!it.def.live || it.lost || !this.onBoard(it) || this.ropes.some((r) => r.item === it)) continue;
      it.fear = (it.fear ?? 0) + (this.kit.horn ? 0.62 : 0.38) * (it.def.nerve ?? 1); it.shiftT = Math.min(it.shiftT ?? 1, 0.15); spooked++;
    }
    if (spooked) {
      this.emit({ type: 'bleat', v: 0.9 });
      if (!this.goatHornTold) { this.goatHornTold = true; this.emit({ type: 'flash', text: 'The goats did not like the horn', sub: 'Every honk spooks the ones that are not tied', bad: true }); }
    }
    for (const e of this.ents) {
      if (e.type === 'cow' && e.state === 'lane' && e.x - fx < 30 && e.x - fx > -1) { e.honked++; e.look = 2; this.emit({ type: 'moo', soft: true }); }
      if (e.type === 'baraat' && e.state === 'march' && e.x - e.len - fx < 30) {
        e.honks++;
        if (e.honks === 3) this.emit({ type: 'flash', text: 'The band plays louder', sub: 'A baraat does not hurry for a horn', bad: true });
      }
      if (e.type === 'auto' && e.state === 'stopped' && e.x - fx < 14 && e.x - fx > 0) { e.state = 'aside'; e.rider = 1; for (const f of fixtures(e.body)) f.setSensor(true); }
      if (e.type === 'truck' && (e.state === 'lane')) {
        const gap = e.x - 3.0 - fx;
        if (gap > -1 && gap < 32) {
          e.honks = e.honks.filter((t) => this.t - t < 2.5); e.honks.push(this.t);
          if (e.honks.length >= 4 && e.stubborn <= 0) { e.stubborn = 4; e.honkAt = -1; this.emit({ type: 'flash', text: 'The truck driver has had enough', sub: 'He will not move for a while', bad: true }); }
          else if (e.honkAt < 0 && e.stubborn <= 0 && e.aside === 0) e.honkAt = this.t + T.hornReact * (this.kit.horn ? 0.5 : 1);
        }
      }
    }
  }

  updateTruck(e, dt, x, fx) {
    const r = this.road;
    if (e.state === 'wait') { if (x > e.x0 - 70) e.state = 'lane'; }
    e.stubborn = Math.max(0, e.stubborn - dt);
    if (e.state === 'lane' && e.honkAt > 0 && this.t >= e.honkAt) {
      e.state = 'aside'; e.honkAt = -1;
      this.emit({ type: 'truckHorn' });
      for (const f of fixtures(e.body)) f.setSensor(true);
    }
    if (e.state === 'aside') e.aside = Math.min(1, e.aside + dt / 1.2);
    if (e.state === 'lane' || e.state === 'aside' || e.state === 'gone') {
      const sp = e.state === 'aside' ? e.speed * 0.7 : e.speed;
      e.x += sp * dt;
      if (e.x > e.until) { e.state = 'gone'; for (const f of fixtures(e.body)) f.setSensor(true); }
      if (e.state === 'aside' && !e.passPaid && x - 1 > e.x + 2.4) {
        e.passPaid = true;
        if (!e.bumped) this.tip('Clean pass', 25, 'One horn, and he gave way');
      }
    }
    if (e.state === 'gone') e.goneT = (e.goneT ?? 0) + dt;
    const y = r.heightAt(e.x), ang = r.slopeAt(e.x);
    const p = e.body.getPosition();
    e.body.setLinearVelocity(Vec2((e.x - p.x) / dt, (y - p.y) / dt));
    e.body.setAngularVelocity(normAngle(ang - e.body.getAngle()) / dt);
  }

  // -------------------------------------------------------------------------------- result
  khulaScore() {
    // the distance is the score; the dhabas on the way pay a little for what is still on board
    if (!this.ending) { this.ending = 'end'; this.dist = Math.max(0, this.maxX - this.startX); }
    const dist = this.dist, kept = this.items.filter((it) => !it.def.free && !it.lost && !it.broken).length;
    const lost = this.items.filter((it) => !it.def.free && it.lost).length, broken = this.items.filter((it) => !it.def.free && !it.lost && it.broken).length;
    const pay = Math.round(dist / 100) * 4;
    const st = this.job.endless.stars, stars = dist >= st[2] ? 3 : dist >= st[1] ? 2 : dist >= st[0] ? 1 : 0;
    const r = { endless: true, why: this.ending, dist, pay, rows: [{ label: `Tea money from the dhabas, ${Math.round(dist / 100) / 10} km`, amount: pay }],
      delivered: kept, loaded: this.loaded, lost, broken, spilled: 0, dented: 0, faults: this.ending === 'over' ? 1 : 0, late: 0, clock: this.clock, stars,
      tips: [], wear: 0, gripes: 0, stats: { ...this.stats } };
    r.line = this.job.lines(r);
    return r;
  }

  deliver() {
    this.state = 'done';
    this.result = this.score();
    this.emit({ type: 'done' });
  }

  score() {
    const job = this.job;
    if (job.endless) return this.khulaScore();
    const rows = [];
    let pay = 0, delivered = 0, lost = 0, broken = 0, spilled = 0, dented = 0, possible = 0;
    const byType = {};
    const fr = job.fresh, melt = (t) => fr && fr.type === t ? Math.max(0.4, 1 - Math.max(0, this.clock - fr.after) * fr.per) : 1;
    for (const it of this.items) {
      if (it.def.free) continue;
      const fare = job.fare[it.type] ?? 0, pen = job.penalty[it.type] ?? 0;
      possible += fare;
      const b = (byType[it.type] ??= { fare: 0, pen: 0, n: 0, lost: 0, broken: 0, spilled: 0, label: it.def.row ?? it.def.plural });
      b.n++;
      if (it.lost) { lost++; b.lost++; b.pen -= pen; continue; }
      if (it.broken) { broken++; b.broken++; b.pen -= pen; continue; }
      if (it.spilled) { spilled++; b.spilled++; b.pen -= Math.round(pen * 0.4); b.fare += Math.round(fare * 0.5); delivered++; continue; }
      if (it.cond < 0.92) dented++;
      b.fare += Math.round(fare * it.cond * melt(it.type));
      delivered++;
    }
    for (const [t, b] of Object.entries(byType)) {
      const m = melt(t);
      rows.push({ label: `Fare for ${b.n - b.lost - b.broken} ${b.label}${m < 0.995 ? `, ${Math.round((1 - m) * 100)}% off for melted ice` : ''}`, amount: b.fare });
      if (b.pen) rows.push({ label: [b.lost && `${b.lost} lost`, b.broken && `${b.broken} broken`, b.spilled && `${b.spilled} spilled`].filter(Boolean).join(', '), amount: b.pen });
      pay += b.fare + b.pen;
    }
    rows.push({ label: 'Diesel', amount: -job.diesel }); pay -= job.diesel;
    const diff = job.target - this.clock;
    const late = Math.max(0, -diff);
    const tAmt = diff >= 0 ? Math.round(diff * T.earlyRate) : -Math.round(Math.min(late * T.lateRate, possible * 0.4));
    if (tAmt) rows.push({ label: diff >= 0 ? `${fmtT(diff)} early` : `${fmtT(late)} late`, amount: tAmt });
    pay += tAmt;
    if (this.faults) { rows.push({ label: `Turned over ${this.faults === 1 ? 'once' : this.faults + ' times'}`, amount: -T.faultCost * this.faults }); pay -= T.faultCost * this.faults; }
    const tipSum = this.tips.reduce((s, t) => s + t.amount, 0);
    if (tipSum) rows.push({ label: `Tips (${this.tips.length})`, amount: tipSum });
    pay += tipSum;
    for (const p of this.penalties) { rows.push(p); pay += p.amount; }
    const clean = possible - job.diesel;
    const ratio = clean > 0 ? pay / clean : 0;
    const loaded = this.loaded;
    let stars = 0;
    if (delivered >= loaded * 0.5) stars = 1;
    if (ratio >= 0.8 && delivered >= loaded * 0.8) stars = 2;
    if (ratio >= 0.97 && !lost && !broken && !spilled && !this.faults && late <= 0) stars = 3;
    let wear = 0, nd = 0; for (const it of this.items) if (!it.def.free && !it.lost && !it.broken) { wear += 1 - it.cond; nd++; }
    wear = nd ? wear / nd : 0;
    const r = { pay: Math.round(pay), rows, delivered, loaded, lost, broken, spilled, dented, faults: this.faults, late, clock: this.clock, stars, tips: this.tips.slice(), wear, gripes: this.gripes ?? 0, stats: { ...this.stats } };
    r.line = job.lines(r);
    return r;
  }

  // -------------------------------------------------------------------------------- view
  // alpha: how far the clock has run from the last physics step toward the next, 0..1
  view(alpha = 1) {
    const ip = (b) => {
      const p = b.getPosition(), a = b.getAngle();
      if (alpha >= 1 || b._px == null || Math.abs(p.x - b._px) + Math.abs(p.y - b._py) > 2) return { x: p.x, y: p.y, a };
      const u = alpha; let da = a - b._pa; if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      return { x: b._px + (p.x - b._px) * u, y: b._py + (p.y - b._py) * u, a: b._pa + da * u };
    };
    const bt = ip;
    // a point fixed to a body, at the same in-between instant
    const wp = (b, lx, ly) => { const q = ip(b), c = Math.cos(q.a), s = Math.sin(q.a); return { x: q.x + lx * c - ly * s, y: q.y + lx * s + ly * c }; };
    const ch = this.chassis;
    return {
      t: this.t,
      chassis: bt(ch),
      rear: bt(this.rear.body), front: bt(this.front.body),
      susp: [this.rear, this.front].map((w) => ch.getLocalPoint(w.body.getPosition()).y - w.ly),
      items: this.items.map((it) => ({ id: it.id, type: it.type, ...bt(it.body), face: it.face ?? 1, fear: it.fear ?? 0, cond: it.cond, lost: it.lost, broken: it.broken, spilled: it.spilled, roped: this.ropes.some((r) => r.item === it), floor: it.onFloor })),
      ropes: this.ropes.map((r) => {
        const top = wp(r.item.body, r.top.x, r.top.y);
        const a = wp(ch, HOOK_FRONT.x, HOOK_FRONT.y), b = wp(ch, HOOK_REAR.x, HOOK_REAR.y);
        return { ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: top.x, cy: top.y, t: r.tension / T.ropeStrength };
      }),
      planks: this.planks.map(bt),
      ents: this.ents.map((e) => e.type === 'truck' ? { type: 'truck', cart: e.cart, ...bt(e.body), aside: e.aside, state: e.state, blink: e.honkAt > 0, goneT: e.goneT ?? 0 }
        : e.type === 'cow' ? { type: 'cow', x: e.x, y: e.y, state: e.state, leave: e.leave, look: e.look }
        : e.type === 'auto' ? { type: 'auto', bus: e.bus, x0: e.x0, ...bt(e.body), state: e.state, aside: e.aside, twitch: e.twitch, rider: e.rider, v: e.v, goneT: e.goneT ?? 0 }
        : e.type === 'baraat' ? { type: 'baraat', ganpati: e.ganpati, ...bt(e.body), state: e.state, len: e.len, gone: e.gone, near: e.near }
        : e.type === 'naka' ? { type: 'naka', x: e.x, y: e.y, state: e.state, open: e.open } : e),
      focus: this.hazardAhead(),
      thr: this.inputState.thr, brk: this.inputState.brk, mode: this.inputState.mode,
      forced: this.forcedBrake,
    };
  }
}

export function normAngle(a) { if (!Number.isFinite(a)) return 0; return a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI)); }
function cap(s) { return s[0].toUpperCase() + s.slice(1); }
export function fmtT(s) { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; }
