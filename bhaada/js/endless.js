// Khula rasta, the open road: once every job in a city has a star, the city's road keeps going.
// You pick one of three loads; the road for each load is always the same, so a best distance
// means something. It starts gentle and gets harder the further you go. The tank drains while
// you drive, and the boy with a can at each milestone tops it up; the milestones get further
// apart. The run ends when the tempo turns over, half the load is gone or the diesel runs out,
// and the distance is what counts.
import { SHAKERS, HOLDERS } from './daily.js';

function seeded(n) {
  let a = n >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const LOADS = {
  kesarpur: [
    { type: 'can', n: 10, ropes: 3, one: 'can', many: 'milk cans', from: 'Yadav Dairy' },
    { type: 'egg', n: 12, ropes: 3, sack: 3, one: 'crate', many: 'egg crates', from: 'Pinky Poultry Farm' },
    { type: 'matka', n: 14, ropes: 3, sack: 4, one: 'pot', many: 'clay pots', from: 'Kalu the potter' },
  ],
  mumbai: [
    { type: 'mango', n: 12, ropes: 3, sack: 3, one: 'peti', many: 'mango petis', from: 'Crawford Market' },
    { type: 'dabba', n: 10, ropes: 3, one: 'crate', many: 'dabba crates', from: 'the dabbawalas at Dadar' },
    { type: 'cement', n: 10, ropes: 3, one: 'bag', many: 'cement bags', from: 'the cement godown, Sewri' },
  ],
};
const SKY = { kesarpur: 'noon', mumbai: 'overcast' };
const N = 72;   // stretches: about four kilometres, further than anyone's load lasts

// Kesarpur's open road: kachha and tar, hills, and the village's hold-ups, coming closer together
function kesarpurRoad(r, pick, d, i, last) {
  const st = { len: 50 + Math.floor(r() * 3) * 10, put: [] };
  if (r() < 0.25 + d * 0.2) { st.surf = 'kachha'; st.rough = 0.01 + r() * 0.01 * (1 + d); }
  if (r() < 0.3 + d * 0.2) st.hills = { amp: 0.4 + r() * (0.4 + d * 0.6), wl: 30 + Math.floor(r() * 3) * 5 };
  else if (r() < 0.4) st.grade = pick([0.03, 0.05, -0.03, -0.05]);
  if (!last.held && r() < 0.25 + d * 0.35) {
    const h = pick(HOLDERS); st.len = Math.max(st.len, h.len ?? 0); st.held = true;
    st.put.push({ ...h.make(), at: 18 + Math.floor(r() * 10) });
  } else {
    const k = 1 + Math.floor(r() * (1.6 + d * 2.4));
    for (let j = 0; j < k; j++) st.put.push({ ...pick(SHAKERS)(r), at: 12 + j * Math.floor((st.len - 20) / k) + Math.floor(r() * 5) });
  }
  return [st];
}

// Mumbai's: standing water that gets deeper, potholes under it, flyovers with the wind on them,
// a railway gate, the bus, handcarts
function mumbaiRoad(r, pick, d, i, last) {
  const roll = r();
  if (i % 9 === 4) {
    // a flyover: up, along with the sea wind on it, and down again
    return [{ len: 40, grade: 0.07, deck: true, put: [] }, { len: 60 + Math.floor(r() * 3) * 10, deck: true, gust: Math.round(8 + d * 9), put: [] }, { len: 40, grade: -0.07, deck: true, put: [] }];
  }
  const st = { len: 50 + Math.floor(r() * 3) * 10, put: [] };
  if (!last.held && roll < 0.12 + d * 0.12) { st.len = 60; st.held = true; st.put.push({ type: 'gate', at: 30, period: 28 + Math.floor(r() * 6), offset: Math.floor(r() * 20) }); return [st]; }
  if (!last.held && roll < 0.24 + d * 0.2) { st.len = 100; st.held = true; st.put.push({ type: 'auto', bus: true, at: 16, until: 95, first: 16, stops: 2 }); return [st]; }
  if (!last.held && roll < 0.34 + d * 0.24) { st.held = true; st.put.push({ type: 'truck', cart: true, at: 18 + Math.floor(r() * 8), until: 30 + Math.floor(r() * 20) }); return [st]; }
  if (r() < 0.45 + d * 0.3) {
    const fl = 16 + Math.floor(r() * (10 + d * 20)), at = 10;
    st.len = Math.max(st.len, at + fl + 12);
    st.put.push({ type: 'flood', at, len: fl, depth: +(0.14 + d * 0.2 + r() * 0.06).toFixed(2) });
    st.put.push({ type: 'pothole', at: at + Math.floor(fl * (0.3 + r() * 0.4)), w: 1.2, d: 0.15 });
  } else {
    const k = 1 + Math.floor(r() * (1.5 + d * 2));
    for (let j = 0; j < k; j++) st.put.push({ ...pick(SHAKERS)(r), at: 12 + j * Math.floor((st.len - 20) / k) + Math.floor(r() * 5) });
  }
  return [st];
}

export const KHULA_LOADS = LOADS;

export function khulaJob(city, k) {
  const L = LOADS[city][k], r = seeded(city.length * 7919 + k * 104729 + 17), pick = (a) => a[Math.floor(r() * a.length)];
  const road = [{ len: 30, put: [{ type: 'sign', at: 12, text: 'Khula rasta' }] }];
  let last = {}, since = 0;
  for (let i = 0; i < N; i++) {
    const d = Math.min(1, i / 44);
    const part = (city === 'mumbai' ? mumbaiRoad : kesarpurRoad)(r, pick, d, i, last);
    // a milestone with diesel every so often, further apart as the road goes on; never on a flyover
    if (since >= (i < 3 ? 90 : 150 + 130 * d) && !part[0].deck) { part[0].put.unshift({ type: 'check', at: 4 }); since = 0; }
    since += part.reduce((a, st) => a + st.len, 0);
    road.push(...part);
    last = part.at(-1);
  }
  road.push({ len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 20, len: 14, name: 'Where the road ends' }] });
  for (const st of road) delete st.held;
  const cargo = { [L.type]: L.n }; if (L.sack) cargo.sack = L.sack;
  return {
    id: `khula-${city}-${L.type}`, endless: { city, k, stars: [600, 1400, 2600], tank: 60, refill: 30 }, tier: 'Khula', title: 'Khula rasta', city,
    saying: ['Manzil se behtar lagne lage hain yeh raaste.', 'The road itself has started to feel better than getting there.'],
    from: L.from, to: 'as far as the load lasts',
    brief: `${L.n} ${L.many} and a road that does not end. The tank runs down as you drive, and at every milestone a boy with a can tops it up, but the milestones get further apart and the road gets worse. The run is over when the diesel runs out, the tempo turns over or half of what you loaded is gone. It is the same road every time, so your best means something.`,
    sky: SKY[city], wet: city === 'mumbai', cargo, ropes: L.ropes, rated: L.n,
    fare: { [L.type]: 0 }, penalty: { [L.type]: 0 }, diesel: 0, target: 36000,
    road, load: L,
    lines(res) { return khulaLine(res, L); },
  };
}

// what the dhaba at the roadside says about how far you got, and how it ended
export function khulaLine(res, L) {
  const m = Math.round(res.dist), why = res.why;
  if (why === 'over') {
    if (m < 300) return ['Itni jaldi? Chai bhi thandi nahi hui.', `Over at ${m} m. Your chai has not even gone cold.`];
    return ['Tempo palat gaya. Par door tak aaye the.', `The tempo went over at ${m} m. Further than most get.`];
  }
  if (why === 'dry') {
    if (m < 600) return ['Diesel khatam? Itna dheere toh bail gaadi chalti hai.', `Dry at ${m} m. A bullock cart keeps a better pace than that.`];
    return ['Tanki khaali, par maal poora. Agli baar thoda tez.', `Dry at ${m} m with ${res.delivered} ${res.delivered === 1 ? L.one : L.many} still on. A little quicker next time.`];
  }
  if (why === 'stop') return ['Yahin tak? Theek hai, chai pi lo.', `You stopped at ${m} m. Fair enough. Have some chai.`];
  if (why === 'end') return ['Sadak khatam, maal salamat. Ab kya, udna hai?', `${m} m and the road ran out before your load did. There is nowhere further to go.`];
  const kept = res.delivered;
  if (m < 300) return [`Aadhe ${L.many} toh gali mein hi reh gaye.`, `Half the ${L.many} were gone by ${m} m.`];
  if (m > 2000) return ['Do kilometre se upar! Yeh tempo nahi, Rajdhani hai.', `${m} m, with ${kept} ${kept === 1 ? L.one : L.many} still on. That is a long way on this road.`];
  return [`${m} metre, aur ${kept} ${kept === 1 ? L.one : L.many} abhi bhi saath.`, `${m} m before half the load was gone. ${kept} ${kept === 1 ? L.one : L.many} made it that far with you.`];
}
