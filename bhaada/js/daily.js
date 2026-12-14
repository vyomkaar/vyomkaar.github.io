// Aaj ka maal: one route a day, the same for everyone, built from the date (India time) as a
// seed. The first finished run of the day is the one that goes on the share card; later runs
// only chase a better best. The card says how it went without saying what the road holds.

export function dayKey(d = new Date()) { return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10); }
export function dayLabel(key) {
  const [y, m, d] = key.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`;
}
function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// what can go out today, who sends it and who is waiting
const LOADS = [
  { type: 'can', n: 8, rated: 6, ropes: 2, fare: 40, pen: 150, one: 'can', many: 'cans',
    runs: [['Yadav Dairy', 'Tiwari’s tea stall'], ['Yadav Dairy', 'the mithai shop, Station Road'], ['Gaushala, Kesarpur', 'the paneer man at the haat']] },
  { type: 'matka', n: 14, rated: 8, ropes: 3, sack: 4, fare: 28, pen: 70, one: 'pot', many: 'pots',
    runs: [['Kalu the potter', 'the water stand at the bus stand'], ['Kalu the potter', 'Sharma ji’s new house'], ['the potters’ lane', 'the dhaba on the bypass']] },
  { type: 'egg', n: 12, rated: 6, ropes: 3, sack: 3, fare: 38, pen: 110, one: 'crate', many: 'crates',
    runs: [['Pinky Poultry Farm', 'the hostel mess'], ['Pinky Poultry Farm', 'the bakery behind the chowk'], ['Pinky Poultry Farm', 'Gurnam’s dhaba']] },
  { type: 'cyl', n: 12, rated: 6, ropes: 3, sack: 3, fare: 45, pen: 250, one: 'cylinder', many: 'cylinders',
    runs: [['the gas godown', 'the wedding kitchen'], ['the gas godown', 'the school canteen'], ['the gas godown', 'the halwai at the fair']] },
  { type: 'goat', n: 6, rated: 3, ropes: 2, sack: 2, fare: 60, pen: 200, one: 'goat', many: 'goats',
    runs: [['Bhola’s pen', 'the Sunday haat'], ['Bhola’s pen', 'the cattle fair at Rampur'], ['the haat', 'Bhola’s brother’s farm']] },
];
const SKIES = ['morning', 'noon', 'evening', 'monsoon'];

// a stretch carries at most one thing that holds you up, and a few things that shake the load
export const SHAKERS = [
  (r) => ({ type: 'pothole', w: 1.1 + r() * 0.3, d: 0.13 + r() * 0.04 }),
  (r) => ({ type: 'pothole', w: 1.2 + r() * 0.2, d: 0.15, water: true }),
  () => ({ type: 'breaker' }),
  () => ({ type: 'breaker', marked: true }),
  (r) => ({ type: 'hump', h: 0.32 + r() * 0.12, w: 4.0 }),
  (r) => ({ type: 'puddle', w: 1.6 + r() * 0.5 }),
];
export const HOLDERS = [
  { make: () => ({ type: 'cow' }), slow: 4 },
  { make: () => ({ type: 'truck', until: 60 }), slow: 8, len: 70 },
  { make: () => ({ type: 'auto', until: 90, first: 10, stops: 2 }), slow: 6, len: 100 },
  { make: () => ({ type: 'baraat', until: 14 }), slow: 9, len: 60 },
  { make: () => ({ type: 'naka' }), slow: 5 },
];

export function dailyJob(key = dayKey()) {
  const r = seeded('aaj-ka-maal/' + key), pick = (a) => a[Math.floor(r() * a.length)];
  const L = pick(LOADS), [from, to] = pick(L.runs), sky = pick(SKIES);
  const road = [{ len: 30, put: [{ type: 'sign', at: 12, text: 'Aaj ka maal' }] }];
  const n = 7 + Math.floor(r() * 3);
  let total = 30, slow = 0, holders = 0;
  for (let i = 0; i < n; i++) {
    const kachha = r() < 0.3, hilly = r() < 0.35;
    const st = { len: 50 + Math.floor(r() * 3) * 10, put: [] };
    if (kachha) { st.surf = 'kachha'; st.rough = 0.012 + r() * 0.01; }
    if (hilly) st.hills = { amp: 0.5 + r() * 0.6, wl: 30 + Math.floor(r() * 3) * 5 };
    else if (r() < 0.4) st.grade = pick([0.03, 0.05, -0.03, -0.05]);
    if (i % 2 === 1) st.put.push({ type: 'check', at: 4 });
    // one hold-up on about half the stretches, never two in a row
    if (i > 0 && r() < 0.5 && !road.at(-1).held && holders < 4) {
      const h = pick(HOLDERS);
      st.len = Math.max(st.len, h.len ?? 0); st.held = true; holders++; slow += h.slow;
      st.put.push({ ...h.make(), at: 18 + Math.floor(r() * 10) });
    } else {
      const k = 1 + Math.floor(r() * 3);
      for (let j = 0; j < k; j++) st.put.push({ ...pick(SHAKERS)(r), at: 14 + j * Math.floor((st.len - 22) / k) + Math.floor(r() * 6) });
    }
    total += st.len; road.push(st);
  }
  road.push({ len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 20, len: 14, name: to.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase()) }] });
  total += 50;
  for (const st of road) delete st.held;
  const cargo = { [L.type]: L.n }; if (L.sack) cargo.sack = L.sack;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const job = {
    id: 'daily', daily: key, tier: 'Daily', title: 'Aaj ka maal',
    saying: ['Aaj ka kaam aaj, kal ka kal.', 'Today’s work today; tomorrow’s, tomorrow.'],
    from: cap(from.replace(/^the /, '')), to: cap(to.replace(/^the /, '')),
    brief: `Today’s load: ${L.n} ${L.many} from ${from} to ${to}. The rated load is ${L.rated}. Everyone in the country is driving this same road today, so drive it like they are watching.`,
    sky, cargo, ropes: L.ropes, rated: L.rated,
    fare: { [L.type]: L.fare }, penalty: { [L.type]: L.pen }, diesel: Math.round(total / 7), target: Math.round((total / 6.1 + slow) * 0.9),
    road,
    lines(res) {
      const lost = res.lost + res.broken;
      if (res.faults) return ['Tempo palat gaya? Aaj ka maal kal ki khabar ban gaya.', `The tempo went over. ${cap(to)} will hear about today for a while.`];
      if (lost) return [`${lost} ${lost === 1 ? L.one : L.many} raste mein reh ${lost === 1 ? 'gaya' : 'gaye'}. Kal phir aana.`, `${lost} ${lost === 1 ? L.one : L.many} stayed on the road. Come back tomorrow.`];
      if (res.late > 0) return ['Der se aaye, par sab saath laaye.', `Late into ${to}, but everything came with you.`];
      if (res.dented || res.spilled) return ['Thoda hil-dul gaya, par pahunch gaya.', `A few knocks on the way to ${to}, but it arrived.`];
      return ['Ekdum saaf. Aaj ka maal, aaj hi pahuncha.', `Not a mark on any of it. ${cap(to)} got today’s load today.`];
    },
  };
  return job;
}

// the card for the family group: how it went, nothing about what the road holds
export function shareText(key, city, g, r, url) {
  const marks = g.items.filter((it) => !it.def.free).sort((a, b) => a.id - b.id)
    .map((it) => it.lost || it.broken ? '🟥' : it.spilled || it.cond < 0.92 ? '🟨' : '🟩').join('');
  const stars = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
  return `Aaj ka maal · ${dayLabel(key)} · ${city}\n🛺 ${r.delivered}/${r.loaded} delivered · ${stars} · ₹${r.pay}\n${marks}\n${url}`;
}
