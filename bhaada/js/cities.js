// The places the tempo works. Kesarpur is home: a made-up district of a dairy, a potter's
// yard, a ghat and a nala. Each city after it opens on the total stars earned anywhere,
// so the way to the next city is to go back for better runs, not just more of them.
// Inside a city, each job opens when the one before it has a star; each riddle opens
// after a star on the job named in its `after`.
import { JOBS, PAHELI, SECRET_JOBS } from './jobs.js';
import { MUMBAI_JOBS, MUMBAI_GULLIES, MUMBAI_SECRETS } from './mumbai.js';

export const CITIES = [
  {
    id: 'kesarpur', name: 'Kesarpur', hi: 'केसरपुर', need: 0,
    line: 'Home. A dairy, a potter’s yard, the ghat road and a nala that floods.',
    jobs: JOBS, riddles: PAHELI.map((p, k) => ({ ...p, after: k === 0 ? 'eggs' : PAHELI[k - 1].id })),
    riddleHead: ['Paheli', 'the nala is in flood: get everything across'], secrets: SECRET_JOBS,
  },
  {
    id: 'mumbai', name: 'Mumbai', hi: 'मुंबई', need: 16,
    line: 'The sea, the monsoon and the flyovers. One shower and the roads go under.',
    jobs: MUMBAI_JOBS, riddles: MUMBAI_GULLIES, riddleHead: ['Paheli', 'the gully is jammed: get the tempo out'], secrets: MUMBAI_SECRETS,
  },
  {
    id: 'shimla', name: 'Shimla', hi: 'शिमला', need: 40,
    line: 'Grades, hairpins and one-lane roads. Going down is about your brakes.',
    jobs: [], riddles: [], riddleHead: ['Paheli', 'one lane, two convoys, one passing bay'],
  },
  {
    id: 'jaisalmer', name: 'Jaisalmer', hi: 'जैसलमेर', need: 70,
    line: 'Sand that holds you if you stop, heat that cooks the engine, and the fort.',
    jobs: [], riddles: [], riddleHead: ['Paheli', 'the village is beyond one tank of diesel'],
  },
];

// The Ustaad goal: one extra bar on a job, shown once the job has its first star. It is the
// same road and the same load; the goal asks for the run a master driver would make of it.
// test(r) reads the result: r.stats holds the top speed on a bridge, the longest time in the
// air, hard stops for a cow and the ropes used.
const whole = (r) => !r.lost && !r.broken && !r.spilled;
export const USTAAD = {
  milk: { text: 'Every can to the station inside 1:08, and not one rope', test: (r) => whole(r) && r.stats.ropes === 0 && r.delivered >= 6 && r.clock <= 68 },
  school: { text: 'Ten pots to the school, every one whole', test: (r) => whole(r) && r.delivered >= 10 },
  eggs: { text: 'At the dhaba inside 1:20, not one egg broken', test: (r) => whole(r) && r.clock <= 80 },
  goats: { text: 'All three goats, and no cow makes you stand on the brake', test: (r) => whole(r) && r.delivered >= 3 && r.stats.cowBrakes === 0 },
  matka: { text: 'Every pot whole at the fair, inside 1:35', test: (r) => whole(r) && r.delivered >= 8 && r.clock <= 95 },
  cyl: { text: 'Ten cylinders up the ghat, none lost', test: (r) => whole(r) && r.delivered >= 10 },
  eggs2: { text: 'Down the ghat with every wheel on the road, every egg whole', test: (r) => whole(r) && r.stats.maxAir < 0.25 },
  'paar-bakri': { text: 'The fewest crossings, and never above 15 km/h on the bridge', test: (r) => r.trips <= r.par && r.delivered === r.loaded && r.stats.bridgeKmh <= 15 },
  'paar-baraat': { text: 'The fewest crossings, and not one guest complains', test: (r) => r.trips <= r.par && r.delivered === r.loaded && !r.gripes },
  // Mumbai
  machhi: { text: 'At the hotel inside 0:52, before the ice starts to go', test: (r) => whole(r) && r.clock <= 52 },
  aam: { text: 'Ten petis to Joshi Mithai, not one bruised', test: (r) => whole(r) && r.delivered >= 10 && !r.dented },
  chawl: { text: 'Everything whole, and no rope on the fridge', test: (r) => whole(r) && !r.dented && !r.stats.roped.includes('fridge') },
  pao: { text: 'Not one tray squashed', test: (r) => whole(r) && !r.dented },
  dabba: { text: 'At the station inside 1:08', test: (r) => whole(r) && r.clock <= 68 },
  cement: { text: 'Twelve bags to the site', test: (r) => whole(r) && r.delivered >= 12 },
  board: { text: 'No board leans past 25°', test: (r) => whole(r) && r.stats.maxLean <= 25 },
  ganpati: { text: 'Not one jolt past the line on the dash', test: (r) => !r.faults && r.stats.maxShock < 1 },
  phatak: { text: 'Never stopped by a gate', test: (r) => whole(r) && r.stats.gateStops === 0 },
  dadar: { text: 'Three stars, and not one word from the band', test: (r) => r.stars === 3 && !r.gripes },
  mithi: { text: 'Twelve loads to the camp, and the engine never drowns', test: (r) => whole(r) && r.delivered >= 12 && !r.faults },
  raat: { text: 'At the hospital inside 1:28, every box dry and whole', test: (r) => whole(r) && r.clock <= 88 },
  'gully-lalbaug': { text: 'Out in the fewest moves, without the paanwala’s help', test: (r) => r.moves <= r.par && !r.hints },
  'gully-mahim': { text: 'Out in the fewest moves, and never once taken back', test: (r) => r.moves <= r.par && !r.undos },
  'gully-kurla': { text: 'Out in the fewest moves, no help and nothing taken back', test: (r) => r.moves <= r.par && !r.hints && !r.undos },
};
// all the Ustaad goals in a city open this job
export const CITY_SECRET = { kesarpur: 'ghar', mumbai: 'filmcity' };

// each job knows its city, so the renderer can dress the road for it
for (const c of CITIES) for (const j of [...c.jobs, ...c.riddles, ...(c.secrets ?? [])]) { j.city = c.id; if (USTAAD[j.id]) j.ustaad = USTAAD[j.id]; }

export function addCity(id, { jobs, riddles }) {
  const c = CITIES.find((q) => q.id === id);
  c.jobs = jobs; c.riddles = riddles;
  for (const j of [...jobs, ...riddles]) { j.city = id; if (USTAAD[j.id]) j.ustaad = USTAAD[j.id]; }
}
