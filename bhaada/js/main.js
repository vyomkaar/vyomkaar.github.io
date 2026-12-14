import { Game, fmtT, BED } from './world.js';
import { JOBS, tripRoad } from './jobs.js';
import { khulaJob, KHULA_LOADS } from './endless.js';
import { CITIES, CITY_SECRET } from './cities.js';
import { PARTS, kitOf } from './garage.js';
import { dailyJob, dayLabel, shareText } from './daily.js';
import { CrossingRun, setLabels } from './crossing.js';
import { GullyRun } from './gully.js';
import { GullyView } from './gully-ui.js';
import { ITEMS, T } from './tuning.js';
import { Renderer } from './draw.js';
import { Dash } from './dash.js';
import { Sound } from './audio.js';
import { Bot, autoLoad, simulate } from './bot.js';
setLabels(ITEMS);

// the game's name, as the clip end card and the share sheet say it (the page carries it too)
const GAME_NAME = 'Bhaada';
const $ = (id) => document.getElementById(id);
const R = new Renderer($('c'));
const dash = new Dash($('hDash'));
R.touchLift = matchMedia('(pointer: coarse)').matches;
const S = new Sound();
// Saves are versioned. A save from the prototype carries over: stars, best pay, the wallet.
const SAVE_KEY = 'overload.save.v1', OLD_KEYS = ['overload.proto.v1'];
const FRESH = () => ({ v: 1, stars: {}, best: {}, wallet: 0, seen: {}, settings: {} });
function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) ?? OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    const s = Object.assign(FRESH(), raw ? JSON.parse(raw) : {});
    s.v = 1; return s;
  } catch { return FRESH(); }   // a damaged save, or storage switched off: start clean rather than not at all
}
const save = readSave();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ } };
// a player who has asked their device for less motion starts with the screen shake off
const SET = save.settings = Object.assign({ vol: 85, music: true, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches }, save.settings);

let mode = 'title';       // title | load | drive | results | replay
let paused = false;
let game = null, jobIdx = 0, bot = null;
let cross = null;          // a river-crossing riddle in progress: banks, trips, rules
let gully = null, gview = null;   // a jammed-gully riddle in progress, and the lane drawn from above
let acc = 0, last = performance.now();
let frames = [];          // recorded views for the replay
let replay = null;
let stepN = 0;
function snapView() {
  const v = game.view(); v.speedX = game.speed();
  let top = 0; for (const it of v.items) if (!it.lost) top = Math.max(top, it.y - v.chassis.y);
  v.extraTop = Math.max(0, top - 0.8);
  return v;
}
const keys = new Set();
const touch = { gas: false, brake: false, horn: false };
const hintOnce = (id, text, sec = 5) => { if (save.seen[id]) return; save.seen[id] = 1; persist(); showHint(text, sec); };

// ------------------------------------------------------------------------------- title
// The register has a page per city. Cities open on the total stars earned anywhere; inside a
// city each job opens when the one before it has a star, each riddle after the job it names.
// (?all in the address opens everything, for testing.)
// test hooks (?all, window.__ov) exist only on a local machine, never on the public site
const DEV = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const openAll = DEV && new URLSearchParams(location.search).has('all');
const ALL = CITIES.flatMap((c) => [...c.jobs, ...c.riddles, ...(c.secrets ?? [])]);
const INFO = ALL.map((j) => {
  for (const c of CITIES) {
    let k = c.jobs.indexOf(j); if (k >= 0) return { city: c, kind: 'job', k };
    k = c.riddles.indexOf(j); if (k >= 0) return { city: c, kind: 'riddle', k };
    k = (c.secrets ?? []).indexOf(j); if (k >= 0) return { city: c, kind: 'secret', k };
  }
});
// today's route rides at the end of the list: always open, never counted toward a city
const DAILY = dailyJob(); ALL.push(DAILY); INFO.push({ city: CITIES[0], kind: 'daily', k: 0 });
// Khula rasta: three open roads per city, one per load, opened by a star on every job in the city
for (const c of CITIES) (KHULA_LOADS[c.id] ?? []).forEach((_, k) => { ALL.push(khulaJob(c.id, k)); INFO.push({ city: c, kind: 'khula', k }); });
const idxOf = (j) => ALL.indexOf(j);
const starsOf = (j) => save.stars[j.id] ?? 0;
function totalStars() { return ALL.reduce((s, j) => s + (['secret', 'daily', 'khula'].includes(INFO[idxOf(j)].kind) ? 0 : starsOf(j)), 0); }
function cityOpen(c) { return openAll || totalStars() >= c.need; }
function unlocked(i) {
  const j = ALL[i], { city, kind, k } = INFO[i];
  if (kind === 'daily') return true;
  if (kind === 'secret') return !!save.secrets?.[j.id];
  if (!cityOpen(city)) return false;
  if (openAll) return true;
  if (kind === 'khula') return city.jobs.every((q) => starsOf(q) > 0);
  if (kind === 'job') return k === 0 || starsOf(city.jobs[k - 1]) > 0;
  return (save.stars[j.after] ?? 0) > 0;
}
function nextOf(i) {
  const { city, kind, k } = INFO[i];
  const list = kind === 'job' ? city.jobs : kind === 'riddle' ? city.riddles : [];
  const nx = list[k + 1];
  if (!nx) return -1;
  const n = idxOf(nx);
  return unlocked(n) ? n : -1;
}
let selCity = CITIES.find((c) => c.id === save.city) ?? CITIES[0];
function starRow(j, open) {
  const st = starsOf(j), best = save.best[j.id];
  return open ? `${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i>${best != null ? `<small>best ₹${best}</small>` : ''}` : '<i class="lock">Locked</i>';
}
function nope(row) { S.play({ type: 'ui' }); row.classList.remove('nope'); void row.offsetWidth; row.classList.add('nope'); }
function renderJobs() {
  // today's route, above the cities
  { const d = save.daily?.[DAILY.daily], el = $('daily');
    el.innerHTML = `<span class="dn">आज</span><span class="jt"><b>Aaj ka maal <em>${dayLabel(DAILY.daily)}</em></b><small>${DAILY.from} → ${DAILY.to} · the same road for everyone today</small></span><span class="js">${d ? `${'★'.repeat(d.stars)}<i>${'★'.repeat(3 - d.stars)}</i><small>₹${d.pay}</small>` : '<small>not driven yet</small>'}</span>`;
    el.onclick = () => startJob(idxOf(DAILY)); }
  // the tabs: one page of the register per city
  const tabs = $('cityTabs'), have = totalStars();
  tabs.innerHTML = '';
  for (const c of CITIES) {
    const open = cityOpen(c), got = [...c.jobs, ...c.riddles].reduce((s, j) => s + starsOf(j), 0), max = (c.jobs.length + c.riddles.length) * 3;
    const b = document.createElement('button'); b.className = 'tab' + (c === selCity ? ' on' : '') + (open ? '' : ' locked');
    b.innerHTML = `<b>${c.name}</b><small>${open ? (max ? `${got} of ${max} ★` : 'coming') : `opens at ${c.need} ★`}</small>`;
    b.onclick = () => { selCity = c; save.city = c.id; persist(); S.play({ type: 'ui' }); renderJobs(); };
    tabs.appendChild(b);
  }
  const c = selCity, open = cityOpen(c);
  $('cityLine').innerHTML = `<b>${c.hi}</b> ${c.line}${open ? '' : ` <em>Opens when you have ${c.need} stars in all. You have ${have}.</em>`}`;
  const list = $('jobList'); list.innerHTML = '';
  list.classList.toggle('closed', !open);
  if (!c.jobs.length) { list.innerHTML = `<p class="soon">The jobs here are still being written.</p>`; }
  c.jobs.forEach((j, k) => {
    const i = idxOf(j), o = unlocked(i);
    const row = document.createElement('button'); row.className = 'jobrow' + (o ? '' : ' locked');
    const tier = `<em class="tier tier-${j.tier.toLowerCase()}">${j.tier}</em>`, us = save.ustaad?.[j.id] ? '<em class="ust" title="Ustaad goal met">उ</em>' : '';
    const why = !open ? `Opens with the city` : `Opens after a star on “${c.jobs[k - 1]?.title}”`;
    row.innerHTML = `<span class="jn">${k + 1}</span><span class="jt"><b>${j.title} ${tier}${us}</b><small>${o ? `${j.from} → ${j.to}` : why}</small></span><span class="js">${starRow(j, o)}</span>`;
    row.onclick = () => { if (o) startJob(i); else nope(row); };
    list.appendChild(row);
  });
  if (c.riddles.length) list.insertAdjacentHTML('beforeend', `<div class="jobhead">${c.riddleHead[0]}<small>${c.riddleHead[1]}</small></div>`);
  c.riddles.forEach((j, k) => {
    const i = idxOf(j), o = unlocked(i), after = ALL.find((q) => q.id === j.after);
    const row = document.createElement('button'); row.className = 'jobrow paheli' + (o ? '' : ' locked');
    const sub = j.banks ? `${j.banks[0].name} → ${j.banks[1].name}` : j.sub ?? '';
    row.innerHTML = `<span class="jn">P${k + 1}</span><span class="jt"><b>${j.title} <em class="tier tier-paheli">Paheli</em></b><small>${o ? sub : `Opens after a star on “${after?.title}”`}</small></span><span class="js">${starRow(j, o)}</span>`;
    row.onclick = () => { if (o) startJob(i); else nope(row); };
    list.appendChild(row);
  });
  (c.secrets ?? []).forEach((j) => {
    if (!save.secrets?.[j.id]) return;
    const i = idxOf(j), st = starsOf(j);
    const row = document.createElement('button'); row.className = 'jobrow secret';
    row.innerHTML = `<span class="jn">S</span><span class="jt"><b>${j.title} <em class="tier tier-secret">Secret</em></b><small>${j.from} → ${j.to}</small></span><span class="js">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span>`;
    row.onclick = () => startJob(i);
    list.appendChild(row);
  });
  // the open road: shown once the city is open, opened by a star on every job in it
  const khula = ALL.filter((q, i) => INFO[i].kind === 'khula' && INFO[i].city === c);
  if (khula.length && open && c.jobs.length) {
    const on = unlocked(idxOf(khula[0]));
    list.insertAdjacentHTML('beforeend', `<div class="jobhead">Khula rasta<small>${on ? 'the road does not end: see how far the load lasts' : 'opens when every job here has a star'}</small></div>`);
    khula.forEach((j, k) => {
      const i = idxOf(j), L = j.load, best = save.khula?.[j.id];
      const row = document.createElement('button'); row.className = 'jobrow khula' + (on ? '' : ' locked');
      row.innerHTML = `<span class="jn">K${k + 1}</span><span class="jt"><b>${L.n} ${L.many} <em class="tier tier-khula">Khula</em></b><small>${on ? `from ${L.from}, as far as they last` : 'Opens when every job here has a star'}</small></span><span class="js">${on && best != null ? `<small>best ${Math.round(best)} m</small>` : on ? '' : '<i class="lock">Locked</i>'}</span>`;
      row.onclick = () => { if (on) startJob(i); else nope(row); };
      list.appendChild(row);
    });
  }
  $('title').querySelector('.foot').textContent = save.wallet || save.parts ? `In hand: ₹${save.wallet}. Stars in all: ${have}. Press Enter for the next job.` : 'Best with sound. Press Enter to start.';
}
// the Ustaad goal is shown once the job has its first star
function showUstaad(j) { return !!j.ustaad && (save.stars[j.id] ?? 0) > 0; }
function ustaadLine(el, j) {
  const on = showUstaad(j);
  el.classList.toggle('hidden', !on);
  if (on) { const met = !!save.ustaad?.[j.id]; el.classList.toggle('met', met); el.innerHTML = `<b>उस्ताद</b> ${j.ustaad.text}${met ? '. Done.' : '.'}`; }
}
// the job Enter starts: the first open job in this city without a star, else the first
function enterJob() {
  const c = cityOpen(selCity) && selCity.jobs.length ? selCity : CITIES[0];
  const j = c.jobs.find((q) => unlocked(idxOf(q)) && !starsOf(q)) ?? c.jobs[0];
  return idxOf(j);
}

function show(id, on) { $(id).classList.toggle('hidden', !on); }

// Behind the title, a tempo is always out on one of the roads, driven well.
let showcase = null, showIdx = Math.floor(Math.random() * 6);
function startShowcase() {
  const pool = cityOpen(selCity) && selCity.jobs.length ? selCity.jobs : JOBS;
  showIdx = (showIdx + 1) % pool.length;
  T.g = 9.8; R.shaadi = false;
  const j = pool[showIdx], sg = new Game(j);
  sg.setVehicleStatic(true);
  const [type, n] = Object.entries(j.cargo)[0];
  autoLoad(sg, type, Math.min(n, j.rated), { ropes: j.ropes, sacks: j.cargo.sack ? 2 : 0 });
  sg.startDrive();
  showcase = { game: sg, bot: new Bot(sg, 0.95), t: 0, acc: 0 };
  R.parts = []; R.inset = $('title').getBoundingClientRect().right;
  R.follow(sg.view(), 'snap', 0);
  S.setScene('title', j.sky);
}
function tickShowcase(dt) {
  if (!showcase) startShowcase();
  const sc = showcase, g = sc.game, h = 1 / T.hz;
  sc.t += dt; sc.acc += dt;
  while (sc.acc >= h) { sc.acc -= h; g.step(h, sc.bot.input(h)); }
  g.events.length = 0;
  if (g.state === 'done' || sc.t > 75) { startShowcase(); return; }
  const v = g.view(Math.min(1, sc.acc * T.hz)); v.speedX = g.speed();
  let top = 0; for (const it of v.items) if (!it.lost) top = Math.max(top, it.y - v.chassis.y);
  v.extraTop = Math.max(0, top - 0.8);
  R.inset = window.innerWidth > 900 ? $('title').getBoundingClientRect().right : 0;
  R.follow(v, 'title', dt, v.extraTop);
  R.draw(g, v, { dt });
  if (g.road.surfAt(v.rear.x) === 'kachha' && Math.abs(v.speedX) > 2.5 && Math.random() < 0.5) R.burst(v.rear.x - 0.3, v.rear.y - 0.25, 'dust', 1, -v.speedX * 0.15);
  if (Math.random() < 0.25) exhaust(g, v);
  S.update({ on: false });
}

function startJob(i) {
  S.init();
  jobIdx = i;
  const job = ALL[i];
  // the moon number turns gravity down for this run; moon runs never count for stars
  T.g = save.mods?.moon ? 1.62 : 9.8;
  R.shaadi = !!save.mods?.shaadi;
  showcase = null;
  gully = null; gview = null; show('gully', false);
  if (job.gully) { startGully(job); return; }
  cross = job.crossing ? new CrossingRun(job, tripRoad) : null;
  crossNews = null;
  startLeg(cross ? cross.tripJob() : job);
}

// ------------------------------------------------------------------------------- the jammed gully
// what each owner does when asked, and what they say when asked again
const SHIFT = {
  cart: 'pulls the thela over', auto: 'starts the auto and creeps it along', taxi: 'folds the newspaper and moves the taxi',
  lorry: 'backs the van up, horn going all the way', scooter: 'lifts the scooter off its stand and wheels it', tempo: '',
};
const AGAIN = [
  ['Arre, abhi toh hataya tha.', 'I only just moved it.'],
  ['Ek kaam karo, chaabi hi le lo.', 'Here, just take the keys.'],
  ['Main yahin khada rehta hoon, bol dena.', 'I’ll stand right here. Say when.'],
];
function startGully(job) {
  T.g = 9.8;   // nothing falls in a riddle of the lane: the moon number does not touch its stars
  gully = new GullyRun(job); frames = []; replay = null; paused = false;
  mode = 'gully'; S.setScene('load', job.sky);
  for (const id of ['title', 'results', 'pause', 'hud', 'loadPanel', 'touch']) show(id, false);
  show('gully', true);
  $('gRoute').textContent = job.sub; $('gTitle').textContent = job.title; $('gBrief').textContent = job.brief;
  $('gSay').innerHTML = `<b>${job.saying[0]}</b>${job.saying[1]}`;
  show('gWait', !!job.gully.cow); $('gWait').textContent = job.waitLabel ?? 'Wait';
  // the first time anyone opens the first gully, a hand shows one shift, then leaves it to you
  const demo = INFO[jobIdx].k === 0 && !save.stars[job.id];
  gview = new GullyView($('gc'), gully, { demo, onMove: gullyMoved, onStall: gullyStall,
    onOut: () => { gully.clock = gview.T; S.play({ type: 'horn' }); finishJob(); } });
  $('gLog').innerHTML = job.opening;
  gullyStats();
}
function gullyStats() {
  const j = gully.job, now = j.fee - gully.moves * j.idle;
  $('gMoves').textContent = gully.moves;
  $('gPar').textContent = gully.par;
  $('gPay').innerHTML = `₹${now}${gully.moves < gully.par ? `<small>₹${j.parBonus} more in the fewest moves</small>` : ''}`;
  $('gUndo').disabled = !gully.hist.length;
}
function gullyMoved(i) {
  const s = gully.s, j = gully.job;
  if (i === null) { $('gLog').innerHTML = gully.moves ? 'Taken back. Everyone shuffles to where they were.' : j.opening; }
  else if (i < 0) {
    const moved = gully.hist.length && gully.G.cowCell(gully.hist[gully.hist.length - 1]) !== gully.G.cowCell(s);
    $('gLog').innerHTML = moved ? `You wait. <b>${j.cowName}</b> takes one slow step on.` : `You wait. <b>${j.cowName}</b> stays put: something is in her way.`;
    if (moved && Math.random() < 0.4) S.play({ type: 'moo' });
  } else {
    const p = s.pieces[i], n = gully.asked[p.id] ?? 1;
    if (p.kind === 'tempo') $('gLog').innerHTML = 'You edge the tempo along.';
    else if (n >= 2) { const a = AGAIN[Math.min(AGAIN.length - 1, n - 2)]; $('gLog').innerHTML = `<b>${p.who}</b>, again: “${a[0]}” <i>${a[1]}</i>`; }
    else $('gLog').innerHTML = `<b>${p.who}</b> ${SHIFT[p.kind]}.`;
    S.play({ type: p.kind === 'cart' || p.kind === 'scooter' ? 'knock' : 'thud', v: 0.6 });
  }
  gullyStats();
}
// stuck for a while: the paanwala at the corner, who has seen this lane jam every day, says who to ask
function gullyStall() {
  const m = gview.showHint(); if (!m) return;
  const p = m.i >= 0 ? gully.s.pieces[m.i] : null;
  $('gLog').innerHTML = p ? `The paanwala leans out of his stall: “<b>${p.who}</b> ko bolo.” <i>Ask ${p.who}. The blue line is where.</i>` : `The paanwala leans out: “Ruko zara. Gai ko jaane do.” <i>Wait a moment. Let the cow go by.</i>`;
}
$('gWait').onclick = () => gview?.wait();
$('gUndo').onclick = () => gview?.undo();
$('gRestart').onclick = () => gview?.restart();
$('gBack').onclick = () => toTitle();

// one drive: a whole job, or one crossing of a riddle
function startLeg(job) {
  game = new Game(job, kitOf(save.fit));
  bot = null; frames = []; replay = null; paused = false;
  game.setVehicleStatic(true);
  show('title', false); show('results', false); show('pause', false);
  R.parts = [];
  if (job.preload) {
    autoLoad(game, Object.keys(job.cargo)[0], Object.values(job.cargo)[0], { ropes: job.ropes });
    beginDrive();
  } else {
    mode = 'load'; S.setScene('load', game.job.sky);
    ropeMode = false; held = null; lastPlace = performance.now();
    setupLoadPanel();
    show('loadPanel', true); show('hud', false); show('touch', false);
    R.inset = $('loadPanel').getBoundingClientRect().right;
    R.follow(game.view(), 'load', 100);   // a long dt settles the camera at once
    if (!save.seen.demo) { save.seen.demo = 1; persist(); runDemo(); }
  }
}

// ------------------------------------------------------------------------------- loading
let ropeMode = false, held = null, heldAngle = 0, pointer = { x: 0, y: 0, sx: 0, sy: 0 }, lastPlace = 0, demo = null;

function setupLoadPanel() {
  const j = game.job;
  $('lRoute').textContent = `${j.from} → ${j.to}`;
  $('lTitle').textContent = j.title;
  $('lBrief').textContent = j.brief;
  $('lSay').innerHTML = j.saying ? `<b>${j.saying[0]}</b> ${j.saying[1]}` : '';
  ustaadLine($('lUst'), cross ? cross.job : j);
  { const on = PARTS.filter((p) => save.fit?.[p.id]); $('lKit').innerHTML = on.length ? `Fitted at Pappu's: <b>${on.map((p) => p.name.toLowerCase()).join(', ')}</b>` : ''; }
  $('loadPanel').classList.toggle('crossing', !!cross);
  show('lCross', !!cross);
  if (cross) {
    // after the first crossing the brief has done its work: what matters is the banks
    if (cross.trips > 0) $('lBrief').textContent = '';
    $('lCross').innerHTML = crossPanel();
    $('lGo').textContent = 'Cross';
  } else $('lGo').textContent = 'Drive';
  const tiles = $('lTiles'); tiles.innerHTML = '';
  for (const [type, n] of Object.entries(j.cargo)) {
    if (cross && n <= 0) continue;
    const d = ITEMS[type];
    const t = document.createElement('div'); t.className = 'tile'; t.dataset.type = type;
    const money = d.free ? 'Padding · no fare' : j.endless ? 'Lose half of what you load and the run ends' : d.sacred ? `₹${j.fare[type]} dakshina · less ₹20 for every hard jolt` : cross ? `₹${j.fare[type]} across · lost, −₹${j.penalty[type]}` : `₹${j.fare[type]} each · lose one, pay ₹${j.penalty[type]}`;
    t.innerHTML = `<i class="sw sw-${d.kind}${d.side ? ' side-' + d.side : ''}"></i><b>${d.label}</b><span class="left" data-left></span><small>${money}</small>`;
    t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (left(type) <= 0) return;
      const w = R.toWorld(e.clientX, e.clientY);
      held = game.addItem(type, w.x, w.y, 0); heldAngle = 0;
      ropeMode = false; updateRopeBtn();
      pointer = { x: w.x, y: w.y, sx: e.clientX, sy: e.clientY };
    });
    tiles.appendChild(t);
  }
  updateRopeBtn();
}

function left(type) { return game.job.cargo[type] - game.items.filter((i) => i.type === type).length; }

function updateLoadPanel() {
  for (const t of document.querySelectorAll('#lTiles .tile')) {
    const n = left(t.dataset.type);
    t.querySelector('[data-left]').textContent = `${n} left`;
    t.classList.toggle('empty', n <= 0);
    t.classList.toggle('pulse', performance.now() - lastPlace > 9000 && n > 0);
  }
  const st = game.loadStats(), j = game.job;
  const over = st.count - j.rated;
  $('lCount').innerHTML = `${st.count} <small>of ${j.rated} rated</small>${over > 0 ? ` <em>+${Math.round(over / j.rated * 100)}%</em>` : ''}`;
  $('lKg').textContent = `${st.kg} kg`;
  let fares = 0; for (const [type, n] of Object.entries(st.by)) fares += n * (j.fare[type] ?? 0);
  if (cross) {
    const C = cross.C, n = st.count;
    $('lCount').innerHTML = `${n} <small>of ${C.carry} the ${C.carry === 1 ? 'bridge takes' : 'tempo seats'}</small>${n > C.carry ? ' <em>too many</em>' : ''}`;
    $('lPay').innerHTML = n < (C.min ?? 0) ? `<em>${C.minWhy}</em>` : n > C.carry ? `<em>${C.carry === 1 ? 'One at a time. The planks will not take more.' : `Only ${C.carry} fit in the back.`}</em>` : n ? `Diesel ₹${j.diesel} this crossing` : `Going back empty · diesel ₹${j.diesel}`;
    $('lGo').disabled = n > C.carry || n < (C.min ?? 0) || !!held;
    return st;
  }
  $('lPay').innerHTML = st.count ? `₹${fares - j.diesel} <small>fares ₹${fares} − diesel ₹${j.diesel}</small>` : '—';
  $('lGo').disabled = st.count === 0 || !!held;
  return st;
}

function updateRopeBtn() {
  $('lRopes').textContent = `${game.ropesLeft} left`;
  $('lRope').classList.toggle('on', ropeMode);
  $('lRope').disabled = game.ropesLeft <= 0 && !ropeMode && !game.ropes.length;
}

$('lRope').onclick = () => { ropeMode = !ropeMode; updateRopeBtn(); };
$('lGo').onclick = () => beginDrive();

function runDemo() {
  // Show it once: a pot is carried from the yard onto the bed and set down.
  const from = R.toWorld((R.inset ?? 0) + 40, R.H * 0.3);
  const it = game.addItem(Object.keys(game.job.cargo)[0], from.x, from.y, 0);
  demo = { it, t: 0, from, to: game.chassis.getWorldPoint({ x: BED.x0 + 0.3, y: 0.35 }) };
  showHint('Drag cargo onto the tempo, like this.', 4);
}

function loadStep(dt) {
  if (demo) {
    demo.t += dt;
    const k = Math.min(1, demo.t / 1.8), e = k * k * (3 - 2 * k);
    const x = demo.from.x + (demo.to.x - demo.from.x) * e, y = demo.from.y + (demo.to.y - demo.from.y) * e + Math.sin(e * Math.PI) * 1.0;
    game.drag(demo.it, x, y, 0); demo.ghost = { x, y };
    if (k >= 1) { game.release(demo.it); demo = null; lastPlace = performance.now(); setTimeout(() => showHint('Q / E or the wheel turns what you hold. Right-click takes a piece off. Ropes are on the left.', 6), 600); }
  }
  if (held) {
    game.drag(held, pointer.x, pointer.y, heldAngle);
  }
  game.step(dt);
  // anything dropped on the ground goes back to the yard
  for (const it of [...game.items]) {
    if (it === held || (demo && it === demo.it)) continue;
    const p = it.body.getPosition();
    if (!game.onBoard(it) && p.y < game.road.heightAt(p.x) + 0.7) game.removeItem(it);
  }
}

// ------------------------------------------------------------------------------- driving
function beginDrive() {
  if (held) { game.release(held); held = null; }
  game.startDrive();
  if (cross) cross.depart({ ...game.loadedByType });
  mode = 'drive'; S.setScene('drive', game.job.sky);
  show('loadPanel', false); show('hud', true);
  show('touch', matchMedia('(pointer: coarse)').matches);
  const j = game.job;
  $('hJob').innerHTML = `<b>${j.title}</b><small>${j.from} → ${j.to}</small>`;
  $('hTarget').textContent = cross ? `Crossing ${cross.trips + 1} · the fewest is ${cross.par}` : j.endless ? khulaHud(game) : `Due in ${fmtT(j.target)}`;
  R.follow(game.view(), 'snap', 0);
  // milestones and the finish on the route bar
  const end = game.finish ? game.finish.x + game.finish.len / 2 : game.road.x1;
  $('hTrack').querySelectorAll('.mark').forEach((m) => m.remove());
  const mark = (cls, left) => { const b = document.createElement('b'); b.className = cls; b.style.left = left; $('hTrack').appendChild(b); };
  for (const e of game.ents) if (e.type === 'check') mark('mark', `${(e.x / end * 100).toFixed(1)}%`);
  mark('mark fin', '100%');
  if (j.preload) showHint(showUstaad(j) && !save.ustaad?.[j.id] ? `Ustaad: ${j.ustaad.text}.` : '→ or D to drive. ← or A to brake. The cans are already on.', 0, 'drive');
}

function khulaHud(g) {
  const best = save.khula?.[g.job.id];
  return `diesel for ${Math.max(0, Math.ceil(g.diesel ?? 0))} s${best ? ` · best ${Math.round(best)} m` : ''}`;
}

function input() {
  if (bot) return bot.input(1 / T.hz);
  return {
    gas: keys.has('ArrowRight') || keys.has('KeyD') || touch.gas,
    brake: keys.has('ArrowLeft') || keys.has('KeyA') || touch.brake,
    horn: keys.has('Space') || keys.has('KeyH') || touch.horn,
  };
}

const splashed = new Set();
function exhaust(g, v) {
  const ch = v.chassis, lx = -1.25, ly = -0.42;
  const x = ch.x + Math.cos(ch.a) * lx - Math.sin(ch.a) * ly, y = ch.y + Math.sin(ch.a) * lx + Math.cos(ch.a) * ly;
  R.burst(x, y, 'smoke', 1, -0.6 - Math.abs(g.speed()) * 0.1);
}
let spinT = 0;
function driveEffects(v) {
  // wheels spinning and going nowhere: say once how to get out
  spinT = game.inputState.mode === 'gas' && game.inputState.thr > 0.9 && game.speed() < 0.25 && game.state === 'drive' ? spinT + 1 / 60 : 0;
  if (spinT > 2.5) { spinT = -30; showHint('The wheels are spinning. Hold ← to roll back a few metres, then take it with speed.', 6); }
  const g = game, sp = g.speed();
  if (Math.random() < 0.12 + (g.inputState.thr ?? 0) * 0.5) exhaust(g, v);
  // dust off the rear wheel on kachha, spray through water
  const rw = v.rear;
  if (g.road.surfAt(rw.x) === 'kachha' && Math.abs(sp) > 2.5 && Math.random() < Math.min(0.9, Math.abs(sp) / 12)) R.burst(rw.x - 0.3, rw.y - 0.25, 'dust', 1, -sp * 0.15);
  for (const e of g.road.feats) {
    if (e.type !== 'pothole' && e.type !== 'puddle') continue;
    if (!e.water && e.type !== 'puddle') continue;
    for (const w of [v.rear, v.front]) {
      const key = e.x + ':' + (w === v.rear ? 'r' : 'f');
      if (Math.abs(w.x - e.x) < (e.w ?? 1.5) / 2 && Math.abs(sp) > 1 && !splashed.has(key)) {
        splashed.add(key); R.burst(w.x, w.y - 0.2, 'water', 8 + Math.abs(sp) * 2, -sp * 0.2); S.play({ type: 'splash' });
      }
    }
  }
}

function handleEvents() {
  for (const e of game.events) {
    S.play(e);
    if (e.type === 'flash') flash(e.text, e.sub, e.bad);
    if (e.type === 'crack') R.burst(e.x, e.y, 'shard', 12);
    if (e.type === 'spill') R.burst(e.x, e.y + 0.3, 'milk', 16);
    if (e.type === 'lost') R.burst(e.x, e.y - 0.2, 'dust', 6);
    if (e.type === 'thud' && e.v > 0.35) { const v = game.view(); for (const w of [v.rear, v.front]) R.burst(w.x, w.y - 0.3, 'dust', 3 + Math.round(e.v * 5)); R.shake = Math.max(R.shake ?? 0, e.v * 0.12); }
    if (e.type === 'bang') R.shake = 0.3;
    if (e.type === 'crack' || e.type === 'snap') R.shake = Math.max(R.shake ?? 0, 0.08);
    if (e.type === 'done') { if (cross) endCrossing(); else finishJob(); }
  }
  game.events.length = 0;
}

// the instrument cluster: what the tempo would show its driver
let hornLamp = 0, liftT = 0;
function updateDash(v, dt) {
  const g = game, s = g.inputState;
  const held = !bot && (keys.has('Space') || keys.has('KeyH') || touch.horn);   // not input(): that steps the bot
  if (held) hornLamp = 0.25; else hornLamp = Math.max(0, hornLamp - dt);
  const jolt = g.shock ?? 0; g.shock = 0;
  let onBoard = 0, fragile = null;
  for (const it of g.items) {
    if (it.def.free || it.lost || !g.onBoard(it)) continue;
    onBoard++;
    const lim = it.def.live ? 0.85 : it.def.crack;
    if (lim && !it.broken && (!fragile || lim < fragile.lim)) fragile = { lim, d: it.def };
  }
  const word = fragile ? (fragile.d.say ?? (fragile.d.kind === 'person' ? 'they complain' : null) ?? (fragile.d.live ? `${fragile.d.plural} panic` : fragile.d.kind === 'egg' ? 'eggs break' : `${fragile.d.plural} crack`)) : '';   // "past the line, eggs break"
  dash.update({
    kmh: s.kmh ?? 0, rpm: s.rpm ?? 900, gear: s.gear ?? 1, tilt: -normDeg(v.chassis.a),
    jolt, fragile: word, onBoard, rated: g.job.rated,
    braking: v.mode === 'brake' || v.forced, horn: hornLamp > 0,
  }, dt);
}
function normDeg(a) { a = a % (2 * Math.PI); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return a * 180 / Math.PI; }

// the HUD is touched only when what it shows has changed: writing the same markup every frame
// makes the browser restyle and lay out the page sixty times a second
const hudCache = {}; let hudLate = null, hudMe = '';
function setHtml(id, html) { if (hudCache[id] !== html) { hudCache[id] = html; $(id).innerHTML = html; } }
function setText(id, text) { if (hudCache[id] !== text) { hudCache[id] = text; $(id).textContent = text; } }
function updateHud(v) {
  const g = game, j = g.job;
  const by = {};
  for (const it of g.items) {
    if (it.def.free) continue;
    const b = (by[it.type] ??= { ok: 0, lost: 0, bad: 0 });
    if (it.lost) b.lost++; else if (it.broken || it.spilled) b.bad++; else b.ok++;
  }
  setHtml('hCargo', Object.entries(by).map(([type, b]) => {
    const d = ITEMS[type];
    return `<span class="chip">${b.ok === 1 && d.chip ? `<b>${d.chip}</b>` : `<b>${b.ok}</b> ${b.ok === 1 ? d.label.toLowerCase() : d.plural}`} on board${b.bad ? ` · <em>${b.bad} ${d.kind === 'matka' ? 'broken' : d.kind === 'egg' ? 'smashed' : 'spoilt'}</em>` : ''}${b.lost ? ` · <em>${b.lost} ${d.live ? 'in the fields' : 'on the road'}</em>` : ''}</span>`;
  }).join('') + (g.ropes.length || g.job.ropes ? `<span class="chip dim">${g.ropes.length} rope${g.ropes.length === 1 ? '' : 's'} holding</span>` : ''));
  setText('hClock', j.endless ? `${Math.round(Math.max(0, (g.maxX ?? 0) - (g.startX ?? 0)))} m` : fmtT(g.clock + (cross?.clock ?? 0)));
  if (j.endless) setText('hTarget', khulaHud(g));
  const late = !cross && !j.endless && g.clock > j.target;
  if (late !== hudLate) { hudLate = late; $('hClock').classList.toggle('late', late); }
  const x = g.chassis.getPosition().x, end = g.finish ? g.finish.x + g.finish.len / 2 : g.road.x1;
  const left = `${(Math.max(0, Math.min(1, x / end)) * 100).toFixed(1)}%`;
  if (left !== hudMe) { hudMe = left; $('hMe').style.left = left; }
  // teaching moments, once each
  const fx = g.frontX();
  if (g.air.on && g.air.t > 0.3) hintOnce('air', 'In the air, → lifts the nose and ← drops it. Land flat and the load stays put.', 5);
  for (const e of g.ents) {
    if (e.type === 'auto' && e.state === 'twitch') hintOnce('auto', 'See the twitch and the blinker? An auto is about to stop dead for a fare. Brake now.', 5);
    if (e.type === 'auto' && e.state === 'stopped' && e.x - fx < 12) hintOnce('autoPass', 'While it waits for the fare, one honk and the driver waves you past.', 5);
    if (e.type === 'naka' && e.state === 'closed' && e.x - fx < 40 && e.x - fx > 0) hintOnce('naka', 'Overload check ahead. Stop at the boom. Every piece over the rated load is fined.', 5);
    if (e.type === 'baraat' && e.state === 'march' && e.x - e.len - fx < 25) hintOnce('baraat', 'A baraat owns the road. Follow at its pace; it turns off soon. Honking will not help.', 5);
    if (e.type === 'truck' && e.state === 'lane' && e.x - 3 - fx < 30 && e.x - 3 - fx > 0) hintOnce('horn', 'Space for the horn. One honk and a truck moves over. Lean on it and he stops listening.', 6);
  }
  if (g.finish && g.finish.x - fx < 35 && g.finish.x - fx > 0) hintOnce('stop', 'Stop between the white marks to deliver.', 4);
  if (hintKind === 'drive' && g.clockOn) hideHint();
}

// ------------------------------------------------------------------------------- paheli
let crossNews = null;
const pieceName = (t, n) => { const d = ITEMS[t]; return d.kind === 'person' ? `${n} ${d.plural}` : n === 1 ? d.label : `${n} ${d.plural}`; };
const bankList = (b) => Object.entries(b).filter(([, n]) => n > 0).map(([t, n]) => pieceName(t, n)).join(', ');

function crossPanel() {
  const C = cross.C, j = cross.job;
  let news = '';
  if (crossNews) {
    const bad = crossNews.said.map((r) => r.says[1]);
    const lost = bankList(crossNews.lost);
    if (lost) bad.push(`Lost off the bridge: ${lost}.`);
    news = bad.length ? `<p class="news bad">${bad.join(' ')}</p>` : '';
  }
  const left = cross.max - cross.trips;
  const bank = (k) => `<div><small>${cross.side === k ? 'Here' : 'Across'} · ${j.banks[k].name}</small>${bankList(cross.banks[k]) || '<i>nothing yet</i>'}</div>`;
  // stuck: a word from whoever is waiting on the bank, only once the player has wandered
  const hints = C.hints ?? [], hk = Math.min(hints.length - 1, cross.offPath - 2);
  if (hk >= 0 && !cross.done) news += `<p class="news hint"><b>${hints[hk][0]}</b> ${hints[hk][1]}</p>`;
  return `${news}<div class="trip">Crossing ${cross.trips + 1}<span>fewest ${cross.par} · ${left <= 3 ? `<em>the water closes the bridge in ${left}</em>` : `the water closes the bridge in ${left}`}</span></div>
    ${cross.trips ? `<details class="rulebox"${matchMedia('(max-height: 520px)').matches ? '' : ' open'}><summary>The rules</summary><ul class="rules"><li>${C.carryText}</li>${C.rules.map((r) => `<li>${r.text}</li>`).join('')}</ul></details>` : ''}
    <div class="banks">${bank(0)}${bank(1)}</div>`;
}

// a crossing is over: what arrived joins the far bank, and the banks settle their quarrels
function endCrossing() {
  const g = game, delivered = {}, lost = {};
  for (const it of g.items) { if (it.def.free) continue; const m = it.lost ? lost : delivered; m[it.type] = (m[it.type] ?? 0) + 1; }
  cross.clock += g.clock; cross.faults += g.faults; cross.tips.push(...g.tips); cross.penalties.push(...g.penalties); cross.gripes += g.gripes ?? 0; cross.mergeStats(g.stats);
  const said = cross.arrive(delivered, lost);
  crossNews = { said, lost };
  said.forEach((r, k) => setTimeout(() => flash(r.says[0], r.says[1], true), 300 + k * 900));
  mode = 'results';    // the tempo sits with its brakes on while the news comes in
  const wait = said.length ? 2600 : 900;
  setTimeout(() => {
    if (!cross || game !== g) return;
    if (cross.done || cross.stranded) finishJob();
    else startLeg(cross.tripJob());
  }, wait);
}

function riddleSaying(r) {
  if (r.gully) {
    if (r.moves <= r.par) return ['Akalmand ko ishara kaafi.', 'For the wise, a hint is enough.'];
    if (r.moves <= r.par + 6) return ['Ant bhala to sab bhala.', 'All is well that ends well.'];
    return ['Der aaye, durust aaye.', 'Took a while, but the tempo is out and nothing is scratched.'];
  }
  if (r.stranded) return ['Paani sar se upar ho gaya.', 'The water is over our heads now, in every sense.'];
  if (r.ruleLost) return ['Jaisi karni, waisi bharni.', 'As you sow, so you reap.'];
  if (r.lost) return ['Jo beet gayi, so baat gayi.', 'What is gone is gone.'];
  if (r.trips <= r.par) return ['Akalmand ko ishara kaafi.', 'For the wise, a hint is enough.'];
  return ['Ant bhala to sab bhala.', 'All is well that ends well.'];
}

// a saying of the road, picked by what actually happened on this run
function roadSaying(r) {
  const fined = r.rows.some((x) => /^Overload fine/.test(x.label));
  const damage = r.lost + r.broken + r.spilled;
  if (fined) return ['Lalach buri bala hai.', 'Greed is a curse. The havaldar agrees.'];
  if (r.faults) return ['Saavdhani hati, durghatna ghati.', 'Look away for a moment, and the accident happens.'];
  if (damage >= Math.max(2, r.loaded * 0.3) && r.late <= 0) return ['Jaldi ka kaam shaitan ka.', 'Haste is the devil\'s work. The road took its share.'];
  if (r.late > 0 && damage === 0) return ['Der aaye, durust aaye.', 'Late, but every piece arrived whole.'];
  if (r.stars === 3) return ['Mehnat rang laati hai.', 'Hard work shows its colour.'];
  if (damage > 0) return ['Jo beet gayi, so baat gayi.', 'What\'s gone is gone. The next load is a fresh start.'];
  return ['Dheere chalo, ghar pe koi intezaar kar raha hai.', 'Drive slow. Someone is waiting at home.'];
}

function finishJob() {
  const r = cross ? cross.score() : gully ? gully.score() : game.result, j = cross ? cross.job : gully ? gully.job : game.job;
  mode = 'results'; S.setScene('results'); newCity = null; newRiddle = -1;
  const openWas = ALL.map((_, i) => unlocked(i)), citiesWas = CITIES.map(cityOpen), wasStarred = (save.stars[j.id] ?? 0) > 0;
  save.wallet += Math.max(0, r.pay);
  if (j.daily) {
    // the day's first finished run is the one on the card
    save.daily ??= {};
    if (T.g > 9 && !save.daily[j.daily]) save.daily[j.daily] = { stars: r.stars, pay: r.pay, text: shareText(j.daily, INFO[idxOf(j)].city.name, game, r, SHARE_URL) };
    for (const k of Object.keys(save.daily).sort().slice(0, -30)) delete save.daily[k];   // keep a month
  } else if (j.endless) {
    save.khula ??= {};
    var khulaWas = save.khula[j.id];
    if (T.g > 9) save.khula[j.id] = Math.max(khulaWas ?? 0, r.dist);
  } else {
    if (T.g > 9) save.stars[j.id] = Math.max(save.stars[j.id] ?? 0, r.stars);
    save.best[j.id] = Math.max(save.best[j.id] ?? -1e9, r.pay);
  }
  // the Ustaad goal: shown once a job has a star, so the first runs are about the road
  let ust = null, secretNews = null;
  if (j.ustaad && wasStarred) {
    const met = T.g > 9 && j.ustaad.test(r);
    save.ustaad ??= {};
    ust = { met, first: met && !save.ustaad[j.id] };
    if (met) save.ustaad[j.id] = 1;
    const c = INFO[idxOf(j)]?.city, sid = c && CITY_SECRET[c.id];
    if (ust.first && sid && !save.secrets?.[sid] && [...c.jobs, ...c.riddles].every((q) => !q.ustaad || save.ustaad[q.id])) {
      save.secrets ??= {}; save.secrets[sid] = true; secretNews = ALL.find((q) => q.id === sid);
    }
  }
  persist();
  setTimeout(() => {
    $('rTo').textContent = j.endless ? `${Math.round(r.dist)} m${khulaWas == null ? '' : r.dist > khulaWas ? ` · a new best, ${Math.round(khulaWas)} m before` : ` · your best is ${Math.round(khulaWas)} m`}` : gully ? `${j.to} · ${r.moves} moves, the fewest is ${r.par}` : cross ? `${j.banks[1].name} · ${r.trips} crossings${r.delivered < r.loaded ? `, ${r.loaded - r.delivered} of ${r.loaded} missing` : `, the fewest is ${r.par}`}` : `${j.to} · ${fmtT(r.clock)}${r.late > 0 ? ` (due ${fmtT(j.target)})` : ''}`;
    $('rLine').querySelector('.hi').textContent = `“${r.line[0]}”`;
    $('rLine').querySelector('.en').textContent = r.line[1];
    const say = j.endless ? null : cross || gully ? riddleSaying(r) : roadSaying(r);
    $('rSay').innerHTML = say ? `<b>${say[0]}</b> ${say[1]}` : '';
    { const el = $('rUst'); if (ust) { el.className = 'ustaad' + (ust.met ? ' met' : ''); el.innerHTML = ust.met ? `<b>उस्ताद</b> ${ust.first ? 'Goal met' : 'Met again'}: ${j.ustaad.text}.` : `<b>उस्ताद</b> Not yet: ${j.ustaad.text}.`; } else el.className = 'ustaad hidden'; }
    $('rStars').innerHTML = [0, 1, 2].map((i) => `<span class="st${i < r.stars ? ' on' : ''}">★</span>`).join('');
    $('rStars').querySelectorAll('.st.on').forEach((el, i) => { el.style.animationDelay = `${0.9 + i * 0.38}s`; });
    for (let i = 0; i < r.stars; i++) setTimeout(() => S.play({ type: 'star', n: i }), 900 + i * 380);
    $('rRows').innerHTML = r.rows.map((row) => `<tr><td>${row.label}</td><td class="${row.amount < 0 ? 'neg' : ''}">${row.amount < 0 ? '−' : '+'}₹${Math.abs(row.amount)}</td></tr>`).join('');
    { const el = $('rPay'), t0 = performance.now(), dur = 1100;
      const stepPay = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) ** 3, val = Math.round(r.pay * e);
        el.textContent = `${val < 0 ? '−' : ''}₹${Math.abs(val)}`; if (k < 1) requestAnimationFrame(stepPay); };
      stepPay(); }
    $('rPay').classList.toggle('neg', r.pay < 0);
    const nx = nextOf(jobIdx);
    $('rNext').textContent = nx >= 0 ? (INFO[nx].kind === 'riddle' ? 'Next paheli' : `Next: ${ALL[nx].tier.toLowerCase()} job`) : 'All jobs';
    $('rReplay').textContent = pickReplay() ? (game?.lossLog.length ? 'Watch it fall' : 'Watch it again') : 'Watch it again';
    $('rReplay').disabled = !frames.length;
    $('rClip').disabled = !frames.length || typeof MediaRecorder === 'undefined';
    $('rClip').textContent = game?.lossLog.length ? 'Save the fall as a clip' : 'Save a clip';
    show('rShare', !!j.daily && !!save.daily?.[j.daily]);
    if (j.daily) $('rNext').textContent = 'Register';
    if (j.daily) $('rShare').textContent = save.daily[j.daily] && r.pay === save.daily[j.daily].pay ? 'Share today’s run' : 'Share your first run';
    show('results', true); show('hud', false); show('touch', false);
    // something new opened: a city, or a riddle
    const city = CITIES.find((c, k) => !citiesWas[k] && cityOpen(c));
    const riddle = ALL.findIndex((q, i) => !openWas[i] && unlocked(i) && INFO[i].kind === 'riddle');
    if (secretNews) showHint(`Every Ustaad goal in ${INFO[idxOf(secretNews)].city.name} is met. Pappu has a job he only gives to people like you: “${secretNews.title}” is on the list.`, 10);
    else if (city) { newCity = city; $('rNext').textContent = `Go to ${city.name}`; showHint(`${city.name} is open. ${city.line}`, 9); }
    else if (riddle >= 0) { newRiddle = riddle; $('rNext').textContent = 'Try a paheli'; if (INFO[riddle].city === CITIES[0] && INFO[riddle].k === 0) showHint('Word has come from Kesarpur: the nala is in flood, and Bhola needs things carried across. A new kind of job is open on the list, Paheli.', 9);
      if (INFO[riddle].city.id === 'mumbai' && INFO[riddle].k === 0) showHint('While you were carrying the fridge up, the gully behind Kamble chawl filled up. A Mumbai paheli is open on the list.', 9); }
  }, 900);
}

$('rAgain').onclick = () => startJob(jobIdx);

// ------------------------------------------------------------------------------- settings
function applySettings() {
  S.setVolume(SET.vol / 100); S.setMusic(SET.music); R.noShake = !SET.shake;
}
let resetArmed = 0;
function renderSettings() {
  const html = `<label>Sound <input type="range" min="0" max="100" step="5" value="${SET.vol}" data-set="vol"></label>
    <label>Music <input type="checkbox" ${SET.music ? 'checked' : ''} data-set="music"></label>
    <label>Screen shake on hard hits <input type="checkbox" ${SET.shake ? 'checked' : ''} data-set="shake"></label>
    <button class="btn ghost reset" data-reset>Erase my stars and earnings</button>`;
  for (const id of ['settings', 'settings2']) {
    const box = $(id); box.innerHTML = html;
    box.querySelectorAll('[data-set]').forEach((el) => el.addEventListener('input', () => {
      const k = el.dataset.set; SET[k] = el.type === 'checkbox' ? el.checked : +el.value;
      applySettings(); persist();
    }));
    box.querySelector('[data-reset]').addEventListener('click', (e) => {
      // two presses, so nobody loses a week of stars to a stray click
      const b = e.currentTarget;
      if (performance.now() - resetArmed > 4000) { resetArmed = performance.now(); b.classList.add('armed'); b.textContent = 'Press again to erase. This cannot be undone.'; return; }
      Object.assign(save, FRESH(), { settings: SET, seen: { demo: 1 } }); persist(); resetArmed = 0;
      b.classList.remove('armed'); b.textContent = 'Erased. A fresh start.';
      renderJobs();
    });
  }
}
applySettings(); renderSettings();
$('aboutBtn').onclick = () => { renderSettings(); show('about', true); show('title', false); };
$('aboutClose').onclick = () => { show('about', false); show('title', true); };
$('pauseBtn').onclick = () => { if (mode === 'drive' || mode === 'load') setPause(true); };
$('lBack').onclick = () => { held = null; toTitle(); };
$('restart').onclick = () => { setPause(false); startJob(jobIdx); };
let newCity = null, newRiddle = -1;
$('rNext').onclick = () => {
  if (newCity) { selCity = newCity; save.city = newCity.id; persist(); show('results', false); toTitle(); return; }
  const nx = newRiddle >= 0 ? newRiddle : nextOf(jobIdx);
  if (nx >= 0) startJob(nx); else { show('results', false); toTitle(); }
};
$('rReplay').onclick = () => startReplay();
$('resume').onclick = () => setPause(false);
$('toJobs').onclick = () => { setPause(false); toTitle(); };

function toTitle() { gully = null; gview = null; show('gully', false); mode = 'title'; startShowcase(); show('hud', false); show('loadPanel', false); show('touch', false); show('results', false); renderJobs(); show('title', true); }
function setPause(p) { paused = p; if (p) renderSettings(); show('pause', p); }
// landscape only: turning the phone upright pauses the drive, so nothing happens unseen
const upright = matchMedia('(orientation: portrait) and (pointer: coarse)');
upright.addEventListener('change', () => { if (upright.matches && mode === 'drive' && !paused) setPause(true); });

// ------------------------------------------------------------------------------- replay
function pickReplay() {
  if (!frames.length) return null;
  const t0 = frames[0].t, t1 = frames[frames.length - 1].t;
  const loss = game.lossLog.find((l) => l.t >= t0);
  if (loss) return { a: Math.max(t0, loss.t - 3.2), b: Math.min(t1, loss.t + 2.2) };
  return { a: Math.max(t0, t1 - 7), b: t1 };
}

function startReplay() {
  const w = pickReplay(); if (!w) return;
  replay = { t: w.a, a: w.a, b: w.b };
  mode = 'replay'; S.setScene('replay');
  show('results', false); show('hud', true); show('replayTag', true);
  const f = frameAt(w.a); R.follow(f, 'snap', 0);
}

function frameAt(t) {
  let lo = 0, hi = frames.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (frames[m].t <= t) lo = m; else hi = m; }
  const A = frames[lo], B = frames[hi];
  if (!B || B === A || B.t <= A.t) return A;
  // the replay runs at a third of real speed, so each recorded frame would show three times
  // over: blend every moving thing between the two frames either side of this instant
  const u = Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t)));
  const L = (p, q) => p + (q - p) * u;
  const LA = (p, q) => { let d = q - p; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; return p + d * u; };
  const pose = (p, q) => (q ? { ...p, x: L(p.x, q.x), y: L(p.y, q.y), a: LA(p.a, q.a) } : p);
  const byId = new Map(B.items.map((it) => [it.id, it]));
  return {
    ...A, t,
    chassis: pose(A.chassis, B.chassis), rear: pose(A.rear, B.rear), front: pose(A.front, B.front),
    susp: A.susp.map((s, i) => L(s, B.susp[i] ?? s)),
    items: A.items.map((it) => pose(it, byId.get(it.id))),
    ropes: A.ropes.length === B.ropes.length ? A.ropes.map((r, i) => { const q = B.ropes[i]; return { ...r, ax: L(r.ax, q.ax), ay: L(r.ay, q.ay), bx: L(r.bx, q.bx), by: L(r.by, q.by), cx: L(r.cx, q.cx), cy: L(r.cy, q.cy) }; }) : A.ropes,
    planks: A.planks.map((p, i) => pose(p, B.planks[i])),
    ents: A.ents.map((e, i) => { const q = B.ents[i]; return q && q.type === e.type && e.x != null ? { ...e, x: L(e.x, q.x), y: L(e.y, q.y), a: e.a != null ? LA(e.a, q.a) : e.a } : e; }),
    speedX: L(A.speedX ?? 0, B.speedX ?? 0), extraTop: L(A.extraTop ?? 0, B.extraTop ?? 0),
  };
}

function endReplay() { replay = null; mode = 'results'; S.setScene('results'); show('replayTag', false); show('hud', false); show('results', true); }

// ------------------------------------------------------------------------------- HUD bits
let hintTimer = 0, hintKind = '';
function showHint(text, sec, kind = '') { const h = $('hint'); h.textContent = text; h.classList.add('on'); hintKind = kind; clearTimeout(hintTimer); if (sec) hintTimer = setTimeout(hideHint, sec * 1000); }
function hideHint() { $('hint').classList.remove('on'); hintKind = ''; }
function flash(text, sub, bad) {
  const box = $('flashes'), el = document.createElement('div');
  el.className = 'flash' + (bad ? ' bad' : '');
  el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, 2600);
}

// ------------------------------------------------------------------------------- loop
// a local-only frame meter: where each frame's time goes (window.__ov.perf())
const PF = { n: 0, step: 0, draw: 0, hud: 0, dash: 0, snd: 0, gap: [] };
const pt = () => performance.now();
function tick() {
  const now = performance.now();
  if (DEV && mode === 'drive') PF.gap.push(now - last);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (mode === 'drive' || mode === 'load') R.adapt(dt * 1000);
  if (mode === 'title') { tickShowcase(dt); return; }
  if (gview && (mode === 'gully' || mode === 'results')) { gview.tick(dt); return; }
  if (paused || !game) { if (game) draw(0); return; }
  const h = 1 / T.hz;
  if (mode === 'replay') {
    replay.t += dt / 3;
    if (replay.t >= replay.b) { endReplay(); return; }
    const f = frameAt(replay.t);   // blended between the two recorded frames either side
    R.follow(f, 'drive', dt / 3, f.extraTop);
    R.draw(game, f, { dt: dt / 3 });
    return;
  }
  acc += dt;
  while (acc >= h) {
    acc -= h;
    if (mode === 'load') loadStep(h);
    else if (mode === 'drive' || mode === 'results') {
      const t0 = pt(); game.step(h, mode === 'drive' ? input() : { brake: true }); PF.step += pt() - t0;
      // record the run at 60 Hz for the replay, from the physics loop so dropped frames don't matter
      if (mode === 'drive' && (stepN++ & 1)) { frames.push(snapView()); if (frames.length > 2400) frames.splice(0, 600); }
    }
  }
  if (mode === 'drive') handleEvents();
  draw(dt);
}

function draw(dt) {
  // draw the world at this instant, between the last physics step and the next
  const v = game.view(mode === 'drive' || mode === 'results' ? Math.min(1, acc * T.hz) : 1);
  v.speedX = game.speed();
  if (mode === 'load') {
    const st = updateLoadPanel();
    R.follow(v, 'load', dt);
    const hover = ropeMode || !held ? game.pick(pointer.x, pointer.y)?.id : null;
    R.draw(game, v, { dt, hover, loadOverlay: { stats: st, ropeMode, ghost: demo?.ghost } });
    updateRopeBtn();
    return;
  }
  // how tall is the load, to pull the camera back
  let top = 0;
  for (const it of v.items) if (!it.lost) top = Math.max(top, it.y - v.chassis.y);
  v.extraTop = Math.max(0, top - 0.8);
  // measured twice a second, not every frame: reading layout each frame forces a reflow
  if ((liftT -= dt) <= 0) {
    liftT = 0.5;
    const bl = document.querySelector('#hud .bl');
    R.hudLift = bl && innerHeight > 0 && !R.touchLift && !$('hud').classList.contains('hidden') ? Math.max(0, bl.offsetHeight + 18 - innerHeight * 0.12) / innerHeight * 0.9 : 0;
  }
  R.follow(v, 'drive', dt, v.extraTop);
  let t0 = pt(); R.draw(game, v, { dt }); PF.draw += pt() - t0;
  if (mode === 'drive') {
    PF.n++;
    driveEffects(v);
    t0 = pt(); updateHud(v); PF.hud += pt() - t0;
    t0 = pt(); updateDash(v, dt); PF.dash += pt() - t0;
    t0 = pt(); S.update({ on: true, rpm: game.inputState.rpm, thr: game.inputState.thr, kmh: game.inputState.kmh, kachha: game.road.surfAt(v.rear.x) === 'kachha', airborne: game.air.on, rain: ['monsoon', 'surge', 'storm'].includes(game.job.sky), band: Math.max(R.shaadi ? 0.45 : 0, game.ents.reduce((m, e) => e.type === 'baraat' ? Math.max(m, e.near ?? 0) : m, 0)) }); PF.snd += pt() - t0;
  } else S.update({ on: false });
}

function frame() { tick(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
// keep the simulation running in a hidden tab (playtest bots run there)
setInterval(() => { if (document.hidden) tick(); }, 16);

// ------------------------------------------------------------------------------- input
addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  S.init();
  if (e.code === 'Enter') {
    if (mode === 'title' && !$('phone').classList.contains('on') && !$('shop').classList.contains('on')) startJob(enterJob());
    else if ($('phone').classList.contains('on')) $('pCall').click();
    else if (mode === 'results') $('rNext').click();
    else if (mode === 'load' && !$('lGo').disabled) beginDrive();
  }
  if (e.code === 'Escape') {
    if ($('shop').classList.contains('on')) shopShow(false);
    else if (!$('about').classList.contains('hidden')) $('aboutClose').click();
    else if (mode === 'replay') endReplay();
    else if (mode === 'drive' || mode === 'load') setPause(!paused);
  }
  if (mode === 'gully' && gview) {
    if (gview.key(e.code)) e.preventDefault();
    if (e.code === 'KeyU' || (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey))) gview.undo();
    if (e.code === 'KeyW') gview.wait();
  }
  if (e.code === 'KeyM') S.setMuted(!S.muted);
  if (e.code === 'KeyR' && mode === 'drive' && !paused) game.resetToCheckpoint();
  if (mode === 'load' && held && (e.code === 'KeyQ' || e.code === 'KeyE')) heldAngle += (e.code === 'KeyQ' ? 1 : -1) * Math.PI / 2;
});
addEventListener('keyup', (e) => keys.delete(e.code));

document.addEventListener('click', (e) => { if (e.target.closest('button')) { S.init(); S.play({ type: 'ui' }); } });
const cv = $('c');
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  S.init();
  if (mode !== 'load' || demo) return;
  const w = R.toWorld(e.clientX, e.clientY);
  pointer = { x: w.x, y: w.y, sx: e.clientX, sy: e.clientY };
  const it = game.pick(w.x, w.y);
  if (!it) return;
  if (e.button === 2) { game.removeItem(it); return; }
  if (ropeMode) {
    const r = game.ropes.find((q) => q.item === it);
    if (r) game.untie(r, true); else if (game.onBoard(it)) game.tie(it);
    if (game.ropesLeft <= 0) ropeMode = false;
    updateRopeBtn();
    return;
  }
  held = it; heldAngle = Math.round(it.body.getAngle() / (Math.PI / 2)) * Math.PI / 2;
});
addEventListener('pointermove', (e) => {
  if (mode !== 'load') return;
  const w = R.toWorld(e.clientX, e.clientY);
  pointer = { x: w.x, y: w.y, sx: e.clientX, sy: e.clientY };
});
addEventListener('pointerup', () => {
  if (held) { game.release(held); held = null; lastPlace = performance.now(); }
});
cv.addEventListener('wheel', (e) => { if (mode === 'load' && held) { heldAngle += Math.sign(e.deltaY) * Math.PI / 2; e.preventDefault(); } }, { passive: false });

for (const el of document.querySelectorAll('#touch [data-k]')) {
  const k = el.dataset.k;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; el.classList.add('on'); S.init(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { touch[k] = false; el.classList.remove('on'); });
}

renderJobs();
requestAnimationFrame(() => startShowcase());

// ------------------------------------------------------------------------------- test hooks
// the loading screen goes once everything above has run; offline play is set up on the public site
$('boot').classList.add('gone'); setTimeout(() => $('boot').remove(), 500);
if (!DEV && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
// on a local machine an old worker would serve yesterday's files beside today's: drop it
else if (DEV && 'serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});

if (DEV) window.__ov = {
  gully: () => ({ run: gully, view: gview }),
  Game, JOBS, simulate, autoLoad, Bot,
  start: (i) => startJob(i),
  load: (type, count, opts) => { autoLoad(game, type, count, opts); },
  drive: () => beginDrive(),
  bot: (skill = 0.6) => { bot = new Bot(game, skill); },
  R, dash,
  perf: (reset) => { const n = PF.n || 1, g = PF.gap.slice().sort((a, b) => a - b), q = (f) => g.length ? +g[Math.floor(f * (g.length - 1))].toFixed(1) : 0;
    const out = { frames: PF.n, msPerFrame: { step: +(PF.step / n).toFixed(2), draw: +(PF.draw / n).toFixed(2), hud: +(PF.hud / n).toFixed(2), dash: +(PF.dash / n).toFixed(2), sound: +(PF.snd / n).toFixed(2) }, frameGap: { p50: q(0.5), p90: q(0.9), p99: q(0.99), over20ms: g.filter((x) => x > 20).length }, quality: R.q };
    if (reset) Object.assign(PF, { n: 0, step: 0, draw: 0, hud: 0, dash: 0, snd: 0, gap: [] }); return out; },
  state: () => ({ mode, x: game?.chassis.getPosition().x, clock: game?.clock, gstate: game?.state, result: game?.result && { pay: game.result.pay, stars: game.result.stars, line: game.result.line } }),
  get game() { return game; },
};

// ------------------------------------------------------------------------------- the garage phone
// Pappu's garage has a phone. The right number gets you something you will not find in the job list.
// New numbers go out over time, in the Shorts and on the poster at the dhaba.
const NUMBERS = {
  '2580': { id: 'ghar', kind: 'job', name: 'Ghar shift', said: 'Haan, Pappu bol raha hoon. Rana sahab ka ghar shift hona hai, poora ek tempo mein. Job list mein daal diya.', en: 'Pappu here. The Rana family is moving house, all of it in one tempo. It is in your job list.' },
  '7777': { id: 'shaadi', kind: 'mod', name: 'Shaadi wala tempo', said: 'Shaadi ka season hai, bhai. Lights laga di, band bhi baj raha hai. Phir se dabao toh utaar dunga.', en: 'Wedding season. Lights on, and the band plays while you drive. Dial again to take them off.' },
  '0022': { id: 'filmcity', kind: 'job', name: 'Lights for the shoot', said: 'Bambai se phone? Haan, Pappu. Ek film unit ki gaadi band pad gayi, aaj gaana shoot hai. Lights Worli se Goregaon jaani hain. Job list mein daal diya.', en: 'A call from Bombay? Yes, Pappu here. A film unit’s truck has broken down and they shoot a song today. The lights go from Worli to Goregaon. It is in your job list.' },
  '1969': { id: 'moon', kind: 'mod', name: 'Chand ka ghat', said: 'Chand pe delivery? Gravity ek-chhatha. Stars nahi milenge, mazaa milega. Phir se dabao toh wapas dharti pe.', en: 'A delivery on the moon: one-sixth gravity. No stars, just fun. Dial again to come back to earth.' },
};
const WRONG = [
  ['Galat number. Yeh garage hai, pizza nahi milta.', 'Wrong number. This is a garage. No pizza.'],
  ['Hello? Hello? Network nahi hai, ghat pe ho kya?', 'Hello? Hello? No network. Are you on the ghat?'],
  ['Pappu abhi tyre badal raha hai. Baad mein try karo.', 'Pappu is changing a tyre. Try later.'],
  ['Yeh number band hai. Naya number Shorts mein milega.', 'This number is not in service. The new ones are in the Shorts.'],
];
save.secrets ??= {}; save.mods ??= {};
let dialed = '', wrongN = 0;
function phoneShow(on) { $('phone').classList.toggle('on', on); if (on) { dialed = ''; phoneDraw(); phoneSay('Pappu Auto Garage. Number dabao.', 'Pappu Auto Garage. Dial a number.'); } }
function phoneDraw() {
  $('pDisplay').textContent = dialed.padEnd(4, '·');
  $('pFound').innerHTML = Object.entries(NUMBERS).filter(([, n]) => save.secrets[n.id]).map(([num, n]) => `<li><b>${num}</b> ${n.name}${n.kind === 'mod' ? ` <em>${save.mods[n.id] ? 'on' : 'off'}</em>` : ''}</li>`).join('') || '<li class="none">No numbers yet.</li>';
}
function phoneSay(hi, en) { $('pSay').innerHTML = `<span class="hi">“${hi}”</span><span class="en">${en}</span>`; }
function phoneCall() {
  S.init();
  const n = NUMBERS[dialed];
  if (!n) { const w = WRONG[wrongN++ % WRONG.length]; phoneSay(w[0], w[1]); S.play({ type: 'ui' }); }
  else {
    save.secrets[n.id] = true;
    if (n.kind === 'mod') save.mods[n.id] = !save.mods[n.id];
    persist(); S.play({ type: 'tip' });
    phoneSay(n.kind === 'mod' && !save.mods[n.id] ? 'Theek hai, wapas normal kar diya.' : n.said, n.kind === 'mod' && !save.mods[n.id] ? 'Done. Back to normal.' : n.en);
    renderJobs();
  }
  dialed = ''; phoneDraw();
}
for (const k of '123456789*0#') {
  const b = document.createElement('button'); b.textContent = k; b.className = 'pk';
  b.onclick = () => { S.init(); if (dialed.length < 4 && /\d/.test(k)) { dialed += k; S.play({ type: 'ui' }); phoneDraw(); } if (k === '*') { dialed = ''; phoneDraw(); } };
  $('pKeys').appendChild(b);
}
$('pCall').onclick = phoneCall;
$('pClose').onclick = () => phoneShow(false);
$('phoneBtn').onclick = () => phoneShow(true);

// ------------------------------------------------------------------------------- workshop
// parts bought stay in the shed; fitted ones go on the tempo for every job until taken off
function shopShow(on) { $('shop').classList.toggle('on', on); show('title', !on); if (on) { S.play({ type: 'ui' }); shopDraw(); } }
function shopDraw() {
  save.parts ??= {}; save.fit ??= {};
  $('shopCash').textContent = `₹${save.wallet}`;
  const list = $('shopList'); list.innerHTML = '';
  for (const p of PARTS) {
    const city = p.city && CITIES.find((c) => c.id === p.city), sale = !city || cityOpen(city), own = !!save.parts[p.id];
    const row = document.createElement('div'); row.className = 'part' + (sale ? '' : ' off');
    let act;
    if (own) act = `<button class="fit${save.fit[p.id] ? ' on' : ''}">${save.fit[p.id] ? 'Fitted' : 'In the shed'}</button><small>${save.fit[p.id] ? 'tap to take it off' : 'tap to fit it'}</small>`;
    else if (!sale) act = `<small>On sale when ${city.name} opens</small>`;
    else if (save.wallet >= p.price) act = `<button class="btn buy">Buy ₹${p.price}</button>`;
    else act = `<button class="btn buy" disabled>₹${p.price}</button><small>₹${p.price - save.wallet} short</small>`;
    row.innerHTML = `<h3>${p.name}<em>${p.hi}</em></h3><p class="gives">${p.gives}</p><p class="costs">${p.costs}</p><div class="act">${act}</div>`;
    const b = row.querySelector('.buy:not([disabled])');
    if (b) b.onclick = () => { save.wallet -= p.price; save.parts[p.id] = 1; save.fit[p.id] = true; persist(); S.play({ type: 'tip' }); shopDraw(); renderJobs(); };
    const f = row.querySelector('.fit');
    if (f) f.onclick = () => { save.fit[p.id] = !save.fit[p.id]; persist(); S.play({ type: 'ui' }); shopDraw(); };
    list.appendChild(row);
  }
}
$('shopBtn').onclick = () => shopShow(true);
$('shopClose').onclick = () => shopShow(false);
addEventListener('keydown', (e) => {
  if (!$('phone').classList.contains('on')) return;
  if (/^Digit\d$/.test(e.code) && dialed.length < 4) { dialed += e.code.slice(5); S.play({ type: 'ui' }); phoneDraw(); }
  if (e.code === 'Backspace') { dialed = dialed.slice(0, -1); phoneDraw(); }
  if (e.code === 'Escape') phoneShow(false);
});

// ------------------------------------------------------------------------------- the clip
// The best moment of the run, rebuilt as a vertical clip for Reels, Shorts and WhatsApp:
// the fall (or the last stretch) at half speed, then a card with the client's line and the pay.
let clipBusy = false;
async function makeClip() {
  if (clipBusy || !frames.length || typeof MediaRecorder === 'undefined') return;
  const w = pickReplay(); if (!w) return;
  clipBusy = true;
  const btn = $('rClip'), label = btn.textContent; btn.disabled = true;
  const W = 720, H = 1280, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const CR = new Renderer(cv, { w: W, h: H }); CR.shaadi = R.shaadi;
  const r = game.result, j = game.job;
  const vstream = cv.captureStream(30), tracks = [...vstream.getVideoTracks()];
  const as = S.streamOut(); if (as) tracks.push(...as.getAudioTracks());
  const stream = new MediaStream(tracks);
  const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 }), chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((res) => { rec.onstop = res; });
  const ctx = CR.ctx;
  const top = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, 'rgba(30,14,6,0.85)'); g.addColorStop(1, 'rgba(30,14,6,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 220);
    ctx.fillStyle = '#ffb627'; ctx.font = '400 64px "Rozha One", serif'; ctx.textAlign = 'left'; ctx.fillText(GAME_NAME, 40, 96);
    ctx.font = '400 44px "Rozha One", serif'; ctx.fillText('ओवरलोड', 330, 94);
    ctx.fillStyle = '#f4efe3'; ctx.font = '600 30px "Mukta", sans-serif'; ctx.fillText(`${j.title} · ${r.loaded} ${ITEMS[Object.keys(j.cargo)[0]].plural} loaded`, 40, 146);
  };
  const wrap = (text, x, y, maxW, lh) => { const words = text.split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = wd; } else line = t; } ctx.fillText(line, x, y); return y; };
  rec.start(250);
  const t0 = performance.now(), slow = 0.5, runT = (w.b - w.a) / slow, cardT = 2.8;
  let lastNow = t0;
  await new Promise((res) => {
    const frame = () => {
      const now = performance.now(), el = (now - t0) / 1000, dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
      if (el < runT) {
        const f = frameAt(w.a + el * slow);
        CR.follow(f, el < 0.05 ? 'snap' : 'drive', dt * slow, f.extraTop);
        CR.draw(game, f, { dt: dt * slow });
        top();
      } else {
        // the end card over the last frame
        const k = Math.min(1, (el - runT) / 0.4);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = `rgba(30,14,6,${0.08 + 0.1 * k})`; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f4efe3'; ctx.font = '400 46px "Rozha One", serif';
        const y = wrap(`“${r.line[0]}”`, W / 2, 420, W - 100, 56);
        ctx.fillStyle = 'rgba(244,239,227,0.75)'; ctx.font = '400 30px "Mukta", sans-serif'; const y2 = wrap(r.line[1], W / 2, y + 60, W - 120, 40);
        ctx.fillStyle = '#ffb627'; ctx.font = '700 72px sans-serif'; ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), W / 2, y2 + 130);
        ctx.font = '600 104px "Khand", sans-serif'; ctx.fillText(`${r.pay < 0 ? '−' : ''}₹${Math.abs(r.pay)}`, W / 2, y2 + 250);
        ctx.fillStyle = '#f4efe3'; ctx.font = '600 32px "Mukta", sans-serif'; ctx.fillText('How much would you load?', W / 2, H - 170);
        ctx.fillStyle = 'rgba(244,239,227,0.7)'; ctx.font = '400 26px "Mukta", sans-serif'; ctx.fillText(`${GAME_NAME} · free in your browser · Vyomkaar Labs`, W / 2, H - 120);
      }
      btn.textContent = `Making the clip… ${Math.min(99, Math.round(el / (runT + cardT) * 100))}%`;
      if (el < runT + cardT) setTimeout(frame, 1000 / 30); else res();
    };
    frame();
  });
  rec.stop(); await done;
  const type = rec.mimeType || mime || 'video/webm', ext = type.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type }), name = `overload-${j.id}-${r.stars}star.${ext}`;
  const file = new File([blob], name, { type });
  window.__lastClip = { size: blob.size, type, name };
  btn.textContent = label; btn.disabled = false; clipBusy = false;
  if (window.__clipNoSave) return;   // test runs check the clip without saving it
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: GAME_NAME }); return; } catch { /* fall through to download */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
$('rClip').onclick = () => makeClip();
// today's card: the share sheet on a phone, the clipboard elsewhere
const SHARE_URL = location.origin + location.pathname.replace(/index\.html$/, '');
$('rShare').onclick = async () => {
  const d = save.daily?.[DAILY.daily]; if (!d) return;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text: d.text }); return; } catch { /* closed, or not allowed: copy instead */ } }
  try { await navigator.clipboard.writeText(d.text); flash('Copied', 'Paste it in the group', false); } catch { flash('Could not copy', 'Your browser kept the clipboard closed', true); }
};
