// Mumbai: the sea, the monsoon and the flyovers. Twelve jobs in four groups of three: the
// first of each group brings one new thing, the second mixes it with what you know, the
// third is the spike. Water on the road, a flyover's joints, the wind off the sea, a railway
// gate on a timer, a BEST bus that owns its stops, handcarts, and Ganpati coming home.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const num = (k) => ['', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das', 'gyarah', 'barah'][k] ?? String(k);

export const MUMBAI_JOBS = [
  // ---------------------------------------------------------------- 1 · water on the road
  {
    saying: ['Mumbai ki baarish aur sarkari kaam, dono ka bharosa nahi.', 'Mumbai rain and government work: you cannot count on either.'],
    marks: [['gateway', 0.1], ['clock', 0.65]],
    id: 'machhi', tier: 'Easy', places: { from: 'dock', to: 'hotel' },
    title: 'Fish from Sassoon Dock',
    from: 'Sassoon Dock, Colaba', to: 'Hotel Sagar, Fort',
    brief: 'The boats came in at five. Ten crates of pomfret and bombil on ice, for a kitchen in Fort that opens at noon. The rated load is six. Last night’s rain is still standing on the road, and the ice will not wait for you.',
    sky: 'overcast', wet: true, floodHint: false,
    cargo: { fish: 10 }, ropes: 2, rated: 6,
    fare: { fish: 42 }, penalty: { fish: 140 }, diesel: 60, target: 66,
    fresh: { type: 'fish', after: 52, per: 0.012 },
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Fort 1 km' }] },
      { len: 60, put: [{ type: 'pothole', at: 22, w: 1.2, d: 0.14 }, { type: 'flood', at: 34, len: 16, depth: 0.16 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'truck', cart: true, at: 22, until: 50 }] },
      { len: 60, put: [{ type: 'flood', at: 12, len: 22, depth: 0.24 }, { type: 'breaker', at: 46, marked: true }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'auto', at: 12, until: 80, first: 10, stops: 1 }] },
      { len: 60, put: [{ type: 'pothole', at: 18, w: 1.3, d: 0.15, water: true }, { type: 'puddle', at: 34, w: 1.8 }, { type: 'breaker', at: 50 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Hotel Sagar' }] },
    ],
    lines(r) {
      if (r.lost) return [`${cap(num(r.lost))} peti sadak pe? Woh machhi ab billiyon ki hai.`, `${r.lost === 1 ? 'A crate' : r.lost + ' crates'} on the road? That fish belongs to the cats now.`];
      if (r.faults) return ['Paani mein band pad gaya? Bambai mein naye ho kya?', 'You stalled in the water? New to Bombay, are you?'];
      if (r.late > 15) return ['Barf pani ho gayi, machhi naram. Aaj ka special cancel.', 'The ice is water and the fish has gone soft. Today’s special is off.'];
      if (r.clock > 52) return ['Barf thodi pighli hai, par chalega. Agli baar seedha aana.', 'The ice has started to go, but it will do. Come straight here next time.'];
      return ['Barf abhi bhi kadak hai! Aaj pomfret fry sabse pehle bikega.', 'The ice is still hard! The pomfret fry will sell out first today.'];
    },
  },
  {
    saying: ['Jahan chaah, wahan raah.', 'Where there is a will, there is a way.'],
    marks: [['csmt', 0.3], ['clock', 0.85]],
    id: 'aam', tier: 'Easy', places: { from: 'market', to: 'mithai' },
    title: 'Mangoes from Crawford Market',
    from: 'Crawford Market', to: 'Joshi Mithai, Girgaum',
    brief: 'Fourteen petis of Alphonso for the aamras at Joshi Mithai. The rated load is eight, and mangoes bruise if you look at them hard. The water on this road hides potholes. You cannot see a hole under brown water, but the water moving over it can.',
    sky: 'surge', floodHint: true,
    cargo: { mango: 14, sack: 3 }, ropes: 3, rated: 8,
    fare: { mango: 30 }, penalty: { mango: 90 }, diesel: 70, target: 72,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Girgaum 1 km' }] },
      { len: 60, put: [{ type: 'flood', at: 14, len: 28, depth: 0.2 }, { type: 'pothole', at: 26, w: 1.2, d: 0.15 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'breaker', at: 26, marked: true }, { type: 'breaker', at: 30, marked: true }] },
      { len: 70, put: [{ type: 'flood', at: 10, len: 40, depth: 0.22 }, { type: 'pothole', at: 20, w: 1.3, d: 0.16 }, { type: 'pothole', at: 38, w: 1.1, d: 0.14 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'truck', cart: true, at: 20, until: 40 }] },
      { len: 60, put: [{ type: 'flood', at: 8, len: 24, depth: 0.18 }, { type: 'pothole', at: 22, w: 1.2, d: 0.16 }, { type: 'hump', at: 46, h: 0.34, w: 4 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Joshi Mithai' }] },
    ],
    lines(r) {
      if (r.lost) return [`${cap(num(r.lost))} peti raste mein? Hapus sadak pe, yeh toh paap hai.`, `${r.lost === 1 ? 'A peti' : r.lost + ' petis'} on the road? Alphonso on the tar. That is a sin.`];
      if (r.faults) return ['Tempo palta aur aam bache? Ganpati ki kripa hai.', 'The tempo went over and the mangoes survived? That is Ganpati’s grace.'];
      if (r.wear > 0.2) return ['Itne daag? Aamras banega, display mein nahi rakhenge.', 'This many bruises? They go into the aamras, not the window.'];
      if (r.delivered >= 10) return [`${cap(num(r.delivered))} peti, ek bhi daag nahi? Joshi ji khud bahar aaye hain.`, `${r.delivered} petis without a mark? Joshi ji has come out to see for himself.`];
      return ['Hapus sahi salamat. Ek aam tumhare liye, rakh lo.', 'The Alphonso is safe and sound. One is for you. Keep it.'];
    },
  },
  {
    saying: ['Ghar ek mandir hai, aur shift karna ek yudh.', 'A home is a temple, and moving it is a war.'],
    marks: [['chimney', 0.25], ['chimney', 0.72]],
    id: 'chawl', tier: 'Medium', places: { from: 'chawl', to: 'tower' },
    title: 'Chawl shift, Lalbaug',
    from: 'Kamble chawl, Lalbaug', to: 'New building, Parel',
    brief: 'The Kambles are leaving the chawl after forty years for a flat in the new building. A fridge, two steel trunks, Aai’s sewing machine and the mattresses. The rated load is all of it. The lane outside floods knee deep, and there is a bus that stops wherever it likes.',
    sky: 'surge',
    cargo: { fridge: 1, trunk: 2, sewing: 1, gadda: 2 }, ropes: 3, rated: 6,
    fare: { fridge: 90, trunk: 40, sewing: 70, gadda: 15 }, penalty: { fridge: 300, trunk: 90, sewing: 250, gadda: 30 }, diesel: 70, target: 84,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Parel 1 km' }] },
      { len: 50, put: [{ type: 'pothole', at: 16, w: 1.2, d: 0.15 }, { type: 'breaker', at: 34 }] },
      { len: 70, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 16, len: 36, depth: 0.38 }, { type: 'pothole', at: 34, w: 1.2, d: 0.15 }] },
      { len: 110, put: [{ type: 'check', at: 4 }, { type: 'auto', bus: true, at: 16, until: 105, first: 22, stops: 2 }] },
      { len: 60, put: [{ type: 'flood', at: 10, len: 26, depth: 0.3 }, { type: 'hump', at: 46, h: 0.36, w: 4 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'truck', cart: true, at: 18, until: 30 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'New building, Parel' }] },
    ],
    lines(r) {
      if (r.lost) return ['Aai ka saaman sadak pe? Chaalis saal ka ghar, aur tum ek ghante mein gira aaye.', 'Aai’s things on the road? Forty years of a home, and you dropped it in an hour.'];
      if (r.faults) return ['Fridge ulta ho gaya tha? Ab do ghante seedha khada rakhna padega.', 'The fridge went over? Now it has to stand upright for two hours before it runs.'];
      if (r.wear > 0.15) return ['Silai machine thodi hil gayi hai. Aai khud theek kar legi, pachaas saal se chala rahi hai.', 'The sewing machine took a knock. Aai will fix it herself; she has run it for fifty years.'];
      return ['Sab kuch waisa hi, jaisa chawl mein tha. Aai ne pehli chai tumhe pilayi.', 'Everything just as it was in the chawl. Aai made the first tea in the new flat for you.'];
    },
  },

  // ---------------------------------------------------------------- 2 · the flyover
  {
    saying: ['Upar jaana aasaan, utarna mushkil.', 'Going up is easy. Coming down is the hard part.'],
    marks: [['skyline', 0.6]],
    id: 'pao', tier: 'Easy', places: { from: 'bakery', to: 'cafe' },
    title: 'Pao over the flyover',
    from: 'Rustom Bakery, Andheri', to: 'Irani cafe, Andheri East',
    brief: 'Twelve trays of fresh pao for the cafe’s bun maska. The rated load is eight. The way is over the flyover, and a flyover has expansion joints, a hard little lip every nine metres. Light trays jump on every one of them.',
    sky: 'overcast', wet: true,
    cargo: { pao: 12, sack: 2 }, ropes: 2, rated: 8,
    fare: { pao: 22 }, penalty: { pao: 60 }, diesel: 70, target: 67,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Flyover' }] },
      { len: 40, put: [{ type: 'pothole', at: 20, w: 1.1, d: 0.13 }] },
      { len: 60, grade: 0.07, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 80, deck: true },
      { len: 60, grade: -0.07, deck: true },
      { len: 50, put: [{ type: 'check', at: 6 }, { type: 'auto', at: 14, until: 70, first: 8, stops: 1 }] },
      { len: 50, put: [{ type: 'flood', at: 10, len: 20, depth: 0.16 }, { type: 'breaker', at: 40, marked: true }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Irani cafe' }] },
    ],
    lines(r) {
      if (r.lost) return ['Pao ki trey flyover se neeche? Kisi ka nashta muft ho gaya.', 'Trays of pao off the flyover? Someone down there got breakfast free.'];
      if (r.wear > 0.18) return ['Pao chapte ho gaye hain. Bun maska nahi, toast banega.', 'The pao are squashed flat. It will have to be toast, not bun maska.'];
      if (r.dented) return ['Kuch pao dab gaye hain. Chalega, maska sab chhupa deta hai.', 'A few are squashed. It will do; butter hides everything.'];
      return ['Ekdum phoole hue, garam garam. Pehla bun maska tumhara, chai ke saath.', 'Puffed and still warm. The first bun maska is yours, with chai.'];
    },
  },
  {
    saying: ['Dabbawala kabhi late nahi hota.', 'A dabbawala is never late.'],
    marks: [['chimney', 0.2], ['dhobi', 0.55]],
    id: 'dabba', tier: 'Medium', places: { from: 'chawl2', to: 'station' },
    title: 'Dabbas to the station',
    from: 'Dabbawala collection point, Dadar', to: 'Dadar station, platform 1',
    brief: 'The dabbawalas’ cycle broke, so thirty lunches ride with you in ten crates. The rated load is six. They have to make the local, and the local does not wait. Over the flyover, then down into the water by the station.',
    sky: 'surge',
    cargo: { dabba: 10, sack: 3 }, ropes: 3, rated: 6,
    fare: { dabba: 40 }, penalty: { dabba: 120 }, diesel: 70, target: 83,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Dadar station' }] },
      { len: 50, put: [{ type: 'truck', cart: true, at: 20, until: 26 }] },
      { len: 50, grade: 0.07, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 60, deck: true },
      { len: 50, grade: -0.07, deck: true },
      { len: 60, put: [{ type: 'check', at: 6 }, { type: 'flood', at: 14, len: 30, depth: 0.28 }, { type: 'pothole', at: 28, w: 1.2, d: 0.15 }] },
      { len: 100, put: [{ type: 'check', at: 4 }, { type: 'auto', bus: true, at: 14, until: 95, first: 18, stops: 2 }] },
      { len: 50, put: [{ type: 'flood', at: 8, len: 18, depth: 0.2 }, { type: 'breaker', at: 38, marked: true }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Dadar station' }] },
    ],
    lines(r) {
      if (r.lost) return ['Ek dabba gum? Kisi ka pati aaj bhookha rahega, aur shaam ko sunega.', 'A dabba gone? Somebody’s husband goes hungry today, and hears about it tonight.'];
      if (r.late > 0) return ['Local chali gayi. Ab yeh dabbe agle wali mein, aur sab late.', 'The local has gone. These ride the next one, and every lunch is late.'];
      if (r.wear > 0.15) return ['Dal thodi chhalak gayi hai. Kaun bataye ghar pe?', 'Some dal has slopped over. Who is going to tell them at home?'];
      return ['Waqt pe, ek bhi dabba idhar udhar nahi. Tum toh hum mein se ho.', 'On time, and not one dabba out of place. You are one of us.'];
    },
  },
  {
    saying: ['Neev pakki ho, toh imarat khadi rehti hai.', 'Lay the foundation right, and the building stands.'],
    marks: [['hajiali', 0.3], ['sealink', 0.62], ['skyline', 0.9]],
    id: 'cement', tier: 'Hard', places: { from: 'godown', to: 'site' },
    title: 'Cement for the redevelopment',
    from: 'Cement godown, Sewri', to: 'Redevelopment site, Worli',
    brief: 'Fourteen bags of cement, fifty kilos each, for the building that will replace the chawl. The rated load is eight, and eight is already four hundred kilos. Up the flyover with that weight, a check at the bottom, and a site road that is all wet mud.',
    sky: 'surge',
    cargo: { cement: 14 }, ropes: 2, rated: 8,
    fare: { cement: 30 }, penalty: { cement: 80 }, diesel: 110, target: 86,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Worli 1.5 km' }] },
      { len: 50, put: [{ type: 'pothole', at: 22, w: 1.2, d: 0.15 }] },
      { len: 60, grade: 0.08, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 60, deck: true },
      { len: 60, grade: -0.08, deck: true },
      { len: 50, put: [{ type: 'check', at: 6 }, { type: 'naka', at: 30 }] },
      { len: 60, put: [{ type: 'flood', at: 12, len: 28, depth: 0.3 }, { type: 'pothole', at: 26, w: 1.3, d: 0.16 }] },
      { len: 60, surf: 'kachha', rough: 0.018, grade: 0.05, put: [{ type: 'check', at: 4 }, { type: 'pothole', at: 30, w: 1.3, d: 0.17 }] },
      { len: 50, surf: 'kachha', rough: 0.015, put: [{ type: 'finish', at: 22, len: 14, name: 'Redevelopment site' }] },
    ],
    lines(r) {
      if (r.lost) return ['Bori phat gayi sadak pe? Ab woh sadak bhi pakki ho jayegi.', 'A bag burst on the road? Well, that bit of road is concrete now.'];
      if (r.faults) return ['Tempo palta? Cement ke saath bhagwan bhi bhaari hai.', 'The tempo went over? With cement, even God is heavy.'];
      if (r.delivered >= 12) return [`${cap(num(r.delivered))} bori ek baar mein? Supervisor ne tumhara naam likh liya hai.`, `${r.delivered} bags in one go? The supervisor has written your name down.`];
      return ['Sab bori sookhi aur sahi. Kal ka slab tumhari wajah se.', 'Every bag dry and whole. Tomorrow’s slab goes up because of you.'];
    },
  },

  // ---------------------------------------------------------------- 3 · the wind off the sea
  {
    saying: ['Hawa ka rukh dekh ke chalo.', 'Go the way the wind blows.'],
    marks: [['hajiali', 0.12], ['skyline', 0.92]],
    id: 'board', tier: 'Medium', places: { from: 'paint', to: 'shop' },
    title: 'Sign boards over the sea link',
    from: 'Painters’ workshop, Mahim', to: 'New shop, Bandra',
    brief: 'Six painted boards for a shop opening tomorrow. The rated load is four. They stand on edge, tall as a man, and the sea link is open to the wind off the Arabian Sea. A tall board is a sail. Rope them, and give the gusts time.',
    sky: 'overcast', wet: true,
    cargo: { board: 6, sack: 2 }, ropes: 3, rated: 4,
    fare: { board: 55 }, penalty: { board: 160 }, diesel: 90, target: 75,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Sea link' }] },
      { len: 50, put: [{ type: 'breaker', at: 24, marked: true }] },
      { len: 40, grade: 0.08, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 90, deck: true, gust: 13 },
      { len: 90, deck: true, gust: 15, put: [{ type: 'check', at: 4 }] },
      { len: 40, grade: -0.08, deck: true },
      { len: 50, put: [{ type: 'check', at: 6 }, { type: 'truck', cart: true, at: 22, until: 22 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'New shop, Bandra' }] },
    ],
    lines(r) {
      if (r.lost) return ['Board samundar mein? Ab machhliyan padhengi humari dukaan ka naam.', 'A board in the sea? Now the fish can read the name of our shop.'];
      if (r.wear > 0.15) return ['Rang chhil gaya hai kinare pe. Painter ko phir bulana padega.', 'The paint has chipped at the edges. The painter will have to come back.'];
      return ['Sab board seedhe aur saaf. Kal udghatan mein tum bhi aana.', 'Every board straight and clean. Come to the opening tomorrow.'];
    },
  },
  {
    saying: ['Ganpati Bappa Morya, mangal murti Morya.', 'Glory to Ganpati, the auspicious one.'],
    marks: [['chimney', 0.3], ['chimney', 0.78]],
    id: 'ganpati', tier: 'Medium', places: { from: 'murtikar', to: 'pandal' },
    title: 'Ganpati comes home',
    from: 'Murtikar’s workshop, Lalbaug', to: 'Patil family, Parel',
    brief: 'The Patils’ Ganpati is ready, draped for the road the way every family brings him home. He rides alone with sacks around him. He will not fall and he will not break, but every hard jolt, the family will tell you about it. Another mandal’s procession is out on the same road.',
    sky: 'dusk', wet: true,
    cargo: { murti: 1, sack: 4 }, ropes: 3, rated: 1,
    fare: { murti: 260 }, penalty: { murti: 0 }, diesel: 60, target: 76,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Parel 1 km' }] },
      { len: 50, put: [{ type: 'pothole', at: 18, w: 1.1, d: 0.13 }, { type: 'breaker', at: 36, marked: true }] },
      { len: 80, put: [{ type: 'check', at: 4 }, { type: 'baraat', ganpati: true, at: 34, until: 22 }] },
      { len: 60, put: [{ type: 'check', at: 6 }, { type: 'flood', at: 16, len: 20, depth: 0.18 }, { type: 'breaker', at: 46 }, { type: 'breaker', at: 50 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'pothole', at: 14, w: 1.1, d: 0.13 }, { type: 'pothole', at: 19, w: 1.2, d: 0.15 }, { type: 'hump', at: 32, h: 0.36, w: 4 }, { type: 'pothole', at: 48, w: 1.2, d: 0.14, water: true }] },
      { len: 50, put: [{ type: 'breaker', at: 20 }, { type: 'breaker', at: 24 }, { type: 'pothole', at: 38, w: 1.2, d: 0.15 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Patil family' }] },
    ],
    lines(r) {
      if (r.faults) return ['Bappa ghar aa gaye. Raste mein jo hua, woh unke aur tumhare beech.', 'Bappa is home. What happened on the way stays between him and you.'];
      if (r.gripes > 2) return ['Pahunch gaye, par Aaji ne har gaddhe pe aankh band ki.', 'He is home, but Aaji shut her eyes at every pothole.'];
      if (r.gripes) return ['Ek do jhatke, par Bappa muskura rahe hain. Aarti mein ruk jao.', 'A jolt or two, but Bappa is smiling. Stay for the aarti.'];
      return ['Ek bhi jhatka nahi. Aaji ne tumhare liye pehla modak alag rakha hai.', 'Not one jolt. Aaji has set aside the first modak for you.'];
    },
  },
  {
    saying: ['Phatak band ho toh ruk jao. Train kisi ka intezaar nahi karti.', 'When the gate is down, wait. A train waits for nobody.'],
    marks: [['skyline', 0.5]],
    id: 'phatak', tier: 'Medium', places: { from: 'gas', to: 'canteen' },
    title: 'Railway crossing, Kurla',
    from: 'Gas agency, Kurla West', to: 'Factory canteen, Kurla East',
    brief: 'Ten cylinders to a factory canteen on the other side of the tracks. The rated load is six. There is one way across, a level crossing, and the gate comes down every half minute for a local. Read the gate, and time it so you never have to stop.',
    sky: 'overcast', wet: true,
    cargo: { cyl: 10, sack: 3 }, ropes: 3, rated: 6,
    fare: { cyl: 45 }, penalty: { cyl: 250 }, diesel: 70, target: 72,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Kurla East' }] },
      { len: 50, put: [{ type: 'pothole', at: 18, w: 1.2, d: 0.15 }, { type: 'breaker', at: 38, marked: true }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'gate', at: 40, period: 30, offset: 0 }] },
      { len: 60, put: [{ type: 'flood', at: 12, len: 22, depth: 0.22 }, { type: 'truck', cart: true, at: 44, until: 24 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'gate', at: 40, period: 30, offset: 13 }] },
      { len: 50, put: [{ type: 'hump', at: 24, h: 0.34, w: 4 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Factory canteen' }] },
    ],
    lines(r) {
      if (r.lost) return ['Cylinder patri ke paas? Railway police ab mujhse poochh rahi hai.', 'A cylinder by the tracks? The railway police are asking me about it now.'];
      if (r.late > 10) return ['Phatak pe kitni der khade rahe? Daal ab thandi pakegi.', 'How long did you stand at the gate? Lunch is going to be late.'];
      return ['Do phatak, aur tum ek baar bhi nahi ruke? Chai pakki.', 'Two gates, and you barely stopped? Tea is on me.'];
    },
  },

  // ---------------------------------------------------------------- 4 · everything at once
  {
    saying: ['Shaadi mein sab chalta hai, sirf band late nahi chalta.', 'Anything goes at a wedding, except a late band.'],
    marks: [['dhobi', 0.3], ['chimney', 0.75]],
    id: 'dadar', tier: 'Hard', places: { from: 'band', to: 'hall' },
    title: 'Wedding at Dadar',
    from: 'Bandwala’s room, Matunga', to: 'Wedding hall, Dadar',
    brief: 'The band missed its tempo, so you are taking four of the band and their three tasha drums to the hall. The rated load is all of them. Every hard bump, the band lets you know. Over the flyover, through the water and across the gate, and they have to play the groom in.',
    sky: 'dusk', wet: true,
    cargo: { band: 4, tasha: 3 }, ropes: 2, rated: 7,
    fare: { band: 40, tasha: 25 }, penalty: { band: 60, tasha: 80 }, diesel: 80, target: 90,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Dadar' }] },
      { len: 50, put: [{ type: 'breaker', at: 22, marked: true }] },
      { len: 50, grade: 0.07, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 50, deck: true },
      { len: 50, grade: -0.07, deck: true },
      { len: 60, put: [{ type: 'check', at: 6 }, { type: 'flood', at: 16, len: 26, depth: 0.28 }, { type: 'pothole', at: 30, w: 1.2, d: 0.14 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'gate', at: 40, period: 32, offset: 6 }] },
      { len: 100, put: [{ type: 'check', at: 4 }, { type: 'auto', bus: true, at: 14, until: 95, first: 16, stops: 2 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Wedding hall' }] },
    ],
    lines(r) {
      if (r.lost) return ['Ek bandwala raste mein utar gaya? Ab trumpet kaun bajayega?', 'One of the band got off on the way? Who plays the trumpet now?'];
      if (r.gripes > 2) return ['Pahunch gaye, par sab ki kamar akadi hui hai. Aaj dhol dheere bajega.', 'We made it, but every back is stiff. The drums will be slow tonight.'];
      if (r.late > 0) return ['Dulha ghodi pe baitha intezaar kar raha tha. Bina band ke!', 'The groom sat on his horse waiting. Without a band!'];
      return ['Waqt pe aur aaram se. Aaj band tumhare naam ki dhun bajayega.', 'On time and smooth. Tonight the band plays one for you.'];
    },
  },
  {
    saying: ['Musibat mein jo kaam aaye, wahi apna.', 'The one who comes in trouble is your own.'],
    marks: [['skyline', 0.45], ['sealink', 0.85]],
    id: 'mithi', tier: 'Hard', places: { from: 'depot', to: 'camp' },
    title: 'Mithi river flood',
    from: 'Ward office relief depot, Kurla', to: 'Relief camp, the school at Kranti Nagar',
    brief: 'The Mithi has come over its banks. Rice and drinking water for the families in the school. Eight sacks and six crates, and the rated load is eight. The water here is the deepest you will drive. Too deep, or too fast, and the engine drowns.',
    sky: 'surge',
    cargo: { rice: 8, water: 6 }, ropes: 3, rated: 8,
    fare: { rice: 30, water: 30 }, penalty: { rice: 60, water: 60 }, diesel: 80, target: 88,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Kranti Nagar' }] },
      { len: 60, put: [{ type: 'flood', at: 14, len: 30, depth: 0.3 }, { type: 'pothole', at: 30, w: 1.2, d: 0.15 }] },
      { len: 70, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 12, len: 44, depth: 0.44 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'truck', cart: true, at: 26, until: 24 }] },
      { len: 80, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 12, len: 54, depth: 0.47 }, { type: 'pothole', at: 40, w: 1.3, d: 0.16 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 8, len: 22, depth: 0.26 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Relief camp' }] },
    ],
    lines(r) {
      if (r.faults) return ['Engine doob gaya tha, par tum phir bhi aaye. Yahan sab ne dekha.', 'The engine drowned once, and you still came. Everyone here saw.'];
      if (r.lost) return [`${cap(num(r.lost))} bori paani mein gayi. Jo aaya, woh bhi bahut hai.`, `${r.lost === 1 ? 'One' : r.lost} went into the water. What came is still a lot.`];
      return ['Sab kuch sukha aur poora. Aaj raat school mein sab ka pet bhara rahega.', 'All of it, all dry. Nobody in the school sleeps hungry tonight.'];
    },
  },
  {
    saying: ['Andhera kitna bhi ho, ek diya kaafi hai.', 'However dark the night, one lamp is enough.'],
    marks: [['necklace', 0.35], ['clock', 0.8]],
    id: 'raat', tier: 'Hard', places: { from: 'chemist', to: 'hospital' },
    title: 'The monsoon’s worst night',
    from: 'Chemist, Sion', to: 'Hospital, Parel',
    brief: 'The hospital’s stores have gone under and the wards need medicines tonight. Eight boxes, and the rated load is six. Every road you know is out there tonight: water, the flyover in the wind, the gate and the buses. Get them there, and get them there dry.',
    sky: 'storm',
    cargo: { medic: 8, sack: 3 }, ropes: 3, rated: 6,
    fare: { medic: 50 }, penalty: { medic: 160 }, diesel: 90, target: 98,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Parel 2 km' }] },
      { len: 60, put: [{ type: 'flood', at: 14, len: 30, depth: 0.24 }, { type: 'pothole', at: 28, w: 1.2, d: 0.15 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'gate', at: 32, period: 28, offset: 4 }] },
      { len: 50, grade: 0.07, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 70, deck: true, gust: 12 },
      { len: 50, grade: -0.07, deck: true },
      { len: 100, put: [{ type: 'check', at: 6 }, { type: 'auto', bus: true, at: 16, until: 95, first: 16, stops: 2 }] },
      { len: 70, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 12, len: 40, depth: 0.42 }, { type: 'pothole', at: 30, w: 1.3, d: 0.16 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Hospital, Parel' }] },
    ],
    lines(r) {
      if (r.lost) return ['Kuch dabbe raste mein reh gaye. Jo aaye, woh abhi ward mein ja rahe hain.', 'Some boxes stayed on the road. The ones that came are going up to the wards now.'];
      if (r.late > 0) return ['Der hui, par aaye. Sister ne kaha, aaj raat ki dawai ho gayi.', 'Late, but here. Sister says tonight’s medicines are covered.'];
      return ['Itni raat, itna paani, aur sab kuch waqt pe. Doctor sahab khud lene aaye.', 'This night, this much water, and everything on time. The doctor came down himself.'];
    },
  },
];

// ------------------------------------------------------------------------------- paheli
// Jammed gullies: the tempo is boxed in a chawl lane and has to get out to the main road.
// Every layout here was searched for and checked by the solver in gully.js; `par` is the
// fewest moves it found, and the tests check it again.
const who = (kind, name, extra = {}) => ({ kind, who: name, ...extra });
const piece = (id, base, x, y, dir) => ({ id, ...base, x, y, dir: base.kind === 'scooter' ? 'free' : dir, len: { tempo: 2, cart: 2, auto: 2, taxi: 2, lorry: 3, scooter: 1 }[base.kind] });

export const MUMBAI_GULLIES = [
  {
    id: 'gully-lalbaug', tier: 'Paheli', after: 'chawl', sky: 'overcast',
    title: 'Boxed in at Kamble chawl',
    sub: 'The gully behind Kamble chawl, Lalbaug',
    to: 'the main road',
    brief: 'While you carried the Kambles’ fridge up four floors, the gully filled in behind the tempo: Shinde’s milk cart, the kabadiwala’s thela, an auto waiting for a fare, a taxi on its lunch break and Pinto’s scooter. Get the tempo out to the main road. Each person you ask to shift is one move, and the engine idles all the while.',
    saying: ['Jahaan chaah, wahaan raah.', 'Where there is a will, there is a way.'],
    opening: 'Drag anything that is in the way along the way it rolls. A scooter can be wheeled any way. The yellow arrow is the lane mouth.',
    fee: 140, feeLabel: 'Waiting charge from Kamble saab', idle: 4, parBonus: 60,
    gully: {
      w: 6, h: 5, exit: 2, par: 6,
      walls: [[0, 0, 'steps'], [0, 4, 'pump'], [5, 0, 'stall']],
      pieces: [
        piece('tempo', who('tempo', 'You'), 0, 2, 'h'),
        piece('shinde', who('cart', 'Shinde the dudhwala', { load: 'milk' }), 4, 3, 'h'),
        piece('raju', who('auto', 'Raju, the auto driver'), 5, 1, 'v'),
        piece('fernandes', who('taxi', 'Fernandes'), 3, 2, 'v'),
        piece('kabadi', who('cart', 'The kabadiwala'), 2, 2, 'v'),
        piece('pinto', who('scooter', 'Pinto', { colour: '#7aa3b8' }), 3, 0),
      ],
      cow: null,
    },
    lines: (r) => r.moves <= r.par ? ['Ekdum makkhan, bhau.', 'Smooth as butter. Nobody was asked twice.']
      : r.most && r.most.n >= 3 ? [`${r.most.who} ko ${r.most.n} baar hilaya?`, `You had ${r.most.who} move ${r.most.n} times. Next time, the chai is on you.`]
      : ['Nikal gaye. Kal phir aana.', 'Out at last. Come again tomorrow; it will be jammed again.'],
  },
  {
    id: 'gully-mahim', tier: 'Paheli', after: 'board', sky: 'overcast',
    title: 'Gauri’s lane, Mahim',
    sub: 'The painters’ lane off Mahim Causeway, Sunday morning',
    to: 'the main road',
    brief: 'On a Sunday everything in the painters’ lane is parked for the day: two autos, two taxis, three handcarts and Fatima’s scooter, all of it around your tempo. And Gauri, the lane’s cow, walks her beat across the lane mouth, one slow step each time anything moves. Nobody shifts Gauri. Work round her, or wait for her to pass.',
    saying: ['Sabr ka phal meetha hota hai.', 'The fruit of patience is sweet.'],
    opening: 'Gauri takes a step every time you make a move. If you wait for her, that counts as a move too.',
    waitLabel: 'Wait for Gauri', cowName: 'Gauri',
    fee: 180, feeLabel: 'Waiting charge from the painters', idle: 4, parBonus: 80,
    gully: {
      w: 7, h: 5, exit: 2, par: 12,
      walls: [[0, 0, 'steps'], [1, 0, 'tulsi'], [6, 4, 'pump'], [3, 4, 'drain']],
      pieces: [
        piece('tempo', who('tempo', 'You'), 0, 2, 'h'),
        piece('abdul', who('cart', 'Abdul the thelawala'), 1, 3, 'v'),
        piece('fatima', who('scooter', 'Fatima', { colour: '#c0603a' }), 4, 2),
        piece('salim', who('auto', 'Salim, the auto driver'), 3, 1, 'v'),
        piece('nariyal', who('cart', 'The coconut seller'), 2, 0, 'h'),
        piece('dsouza', who('taxi', 'D’Souza'), 5, 3, 'h'),
        piece('rangari', who('cart', 'The painters’ boy'), 2, 3, 'v'),
        piece('ravi', who('auto', 'Ravi, the auto driver'), 3, 3, 'h'),
        piece('pereira', who('taxi', 'Pereira'), 4, 0, 'v'),
      ],
      cow: { beat: [[5, 1], [5, 2], [5, 3]] },
    },
    lines: (r) => r.moves <= r.par ? ['Gauri ko pata bhi nahi chala.', 'Gauri never even noticed you. That is how it is done.']
      : r.waits >= 3 ? ['Gai ke saath intezaar karna bhi ek kala hai.', `You waited for Gauri ${r.waits} times. Waiting is a skill too, but so is going round.`]
      : r.most && r.most.n >= 3 ? [`${r.most.who} ka Sunday kharab kar diya.`, `You spoiled ${r.most.who}’s Sunday: ${r.most.n} times out of the chair.`]
      : ['Nikal gaye, Gauri ko salaam karke.', 'Out, with a nod to Gauri on the way.'],
  },
  {
    id: 'gully-kurla', tier: 'Paheli', after: 'mithi', sky: 'overcast',
    title: 'Relief lane, Kurla',
    sub: 'The lane behind the municipal school, Kurla, the morning after the flood',
    to: 'the LBS road',
    brief: 'The rice is down at the relief camp, and the lane behind the school has filled up while you unloaded: the tanker, the relief lorry from Ghatkopar, three taxis, an auto, two handcarts and two scooters, every driver inside helping. Lakshmi walks up and down the mouth of the lane, right across your way out, one step for every move you make. It is the tightest lane in the city. Everyone will have to shift, some of them twice.',
    saying: ['Ek aur ek gyarah.', 'One and one make eleven: together, people are more than their count.'],
    opening: 'Lakshmi walks across the way out. Time your last move for when she is clear.',
    waitLabel: 'Wait for Lakshmi', cowName: 'Lakshmi',
    fee: 220, feeLabel: 'Waiting charge from the relief camp', idle: 5, parBonus: 100,
    gully: {
      w: 7, h: 6, exit: 3, par: 17,
      walls: [[0, 0, 'steps'], [0, 1, 'stall'], [6, 0, 'pump'], [3, 5, 'drain'], [6, 5, 'tulsi']],
      pieces: [
        piece('tempo', who('tempo', 'You'), 0, 3, 'h'),
        piece('shaikh', who('taxi', 'Shaikh'), 4, 3, 'v'),
        piece('anil', who('auto', 'Anil, the auto driver'), 5, 4, 'h'),
        piece('philomena', who('scooter', 'Sister Philomena', { colour: '#2f6fb3' }), 5, 3),
        piece('balwinder', who('lorry', 'Balwinder, the relief lorry driver'), 3, 1, 'v'),
        piece('mascarenhas', who('taxi', 'Mascarenhas'), 4, 0, 'v'),
        piece('imran', who('scooter', 'Imran', { colour: '#7a4a8a' }), 6, 1),
        piece('murugan', who('lorry', 'Murugan, the tanker driver', { load: 'tank' }), 1, 4, 'h'),
        piece('yadav', who('taxi', 'Yadav'), 2, 2, 'v'),
        piece('ramesh', who('cart', 'Ramesh the bhajiyawala'), 4, 2, 'h'),
        piece('sakhubai', who('cart', 'Sakhubai, the vegetable seller'), 1, 1, 'h'),
      ],
      cow: { beat: [[6, 2], [6, 3], [6, 4]] },
    },
    lines: (r) => r.moves <= r.par ? ['Sab ne milke nikaala. Ek aur ek gyarah.', 'Everyone shifted once and only once. That is how a lane like this gets cleared.']
      : r.most && r.most.n >= 3 ? [`${r.most.who} ko teen baar uthaya. Camp mein chai unhi ke naam.`, `You had ${r.most.who} out ${r.most.n} times. The tea at the camp is on you.`]
      : r.waits >= 4 ? ['Lakshmi ko poora raasta de diya.', `You waited for Lakshmi ${r.waits} times. She was in no hurry, and neither, it turns out, were you.`]
      : ['Nikal gaye. Camp waale haath hila rahe hain.', 'Out on the LBS road. The camp volunteers wave you off.'],
  },
];

// Mumbai's secret job: it opens when every Ustaad goal in the city is met, or with Mumbai's number on Pappu's phone.
// Everything the city does to a load, in one run, with the most fragile load in the city and a call time.
export const MUMBAI_SECRETS = [
  {
    saying: ['Picture abhi baaki hai, mere dost.', 'The picture is not over yet, my friend.'],
    marks: [['sealink', 0.28], ['skyline', 0.7]],
    id: 'filmcity', tier: 'Secret', secret: true, places: { from: 'godown', to: 'studio' },
    title: 'Lights for the shoot',
    from: 'Lighting hire godown, Worli', to: 'Stage 4, Goregaon',
    brief: 'The unit’s own truck has broken down, and the song is shot today. Ten lamps in their cases and three bundles of stands, from Worli over the sea link and up the highway to Stage 4. The rated load is six. A cracked lens is a lamp they cannot use, and the call time is the call time: the dancers are already in costume.',
    sky: 'surge',
    cargo: { filmlight: 10, stand: 3 }, ropes: 3, rated: 6,
    fare: { filmlight: 60, stand: 15 }, penalty: { filmlight: 220, stand: 30 }, diesel: 110, target: 118,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Sea link 1 km' }] },
      { len: 60, put: [{ type: 'flood', at: 12, len: 26, depth: 0.22 }, { type: 'pothole', at: 24, w: 1.2, d: 0.15 }] },
      { len: 40, grade: 0.08, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 90, deck: true, gust: 14 },
      { len: 40, grade: -0.08, deck: true },
      { len: 60, put: [{ type: 'check', at: 6 }, { type: 'truck', cart: true, at: 24, until: 30 }, { type: 'breaker', at: 50, marked: true }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'gate', at: 30, period: 30, offset: 8 }] },
      { len: 50, grade: 0.07, deck: true, put: [{ type: 'check', at: 2 }] },
      { len: 60, deck: true },
      { len: 50, grade: -0.07, deck: true },
      { len: 100, put: [{ type: 'check', at: 6 }, { type: 'auto', bus: true, at: 16, until: 95, first: 16, stops: 2 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'flood', at: 10, len: 30, depth: 0.3 }, { type: 'pothole', at: 22, w: 1.3, d: 0.16 }, { type: 'hump', at: 50, h: 0.34, w: 4 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'finish', at: 22, len: 14, name: 'Stage 4' }] },
    ],
    lines(r) {
      if (r.lost) return [`${r.lost} light kam? Ab gaana ek hi spot mein shoot hoga, aur heroine naraz.`, `${r.lost === 1 ? 'A lamp' : r.lost + ' lamps'} short? Now the song is shot in one spot, and the heroine is not pleased.`];
      if (r.broken) return [`${r.broken} lens toot gaye. Gaffer saab ne sirf ek baar dekha. Woh kaafi tha.`, `${r.broken === 1 ? 'One lens is' : r.broken + ' lenses are'} cracked. The gaffer looked at you once. Once was enough.`];
      if (r.faults) return ['Sea link pe palti? Yeh scene script mein nahi tha.', 'You went over on the sea link? That scene was not in the script.'];
      if (r.late > 20) return ['Dancers do ghante se baithe hain. Producer ne ghadi dekhi, phir tumhe.', 'The dancers have been sitting for two hours. The producer looked at his watch, then at you.'];
      if (r.late > 0) return ['Thoda late, par light lag gayi. Pack-up se pehle shot ho gaya.', 'A little late, but the lights went up and the shot was done before pack-up.'];
      return ['Call time se pehle! Director ne bola, tempo waale ka naam credits mein daalo.', 'Before call time! The director says to put the tempo driver’s name in the credits.'];
    },
  },
];
