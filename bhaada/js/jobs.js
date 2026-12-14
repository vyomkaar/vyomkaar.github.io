// The jobs, easiest first, and the roads they run on. Each job unlocks when the one before
// it earns a star. Inside a job, how much you load is your own risk.
// A road is a list of stretches. Each stretch sets a grade (rise over run), may roll in
// hills or roughness, and carries features placed relative to where it starts.

const N = ['zero', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
  'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah'];
const n = (k) => N[k] ?? String(k);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const JOBS = [
  {
    saying: ['Doodh ka jala chhaachh bhi phoonk phoonk ke peeta hai.', 'Burnt once by hot milk, you blow on the buttermilk too.'],
    id: 'milk', tier: 'Easy',
    title: 'Morning milk',
    from: 'Yadav Dairy', to: "Tiwari's tea stall, Station Chowk",
    brief: 'Six cans before the first train. The stall opens at six, and Tiwari starts boiling at quarter to.',
    sky: 'morning',
    cargo: { can: 6 }, preload: true, ropes: 1, rated: 6,
    fare: { can: 40 }, penalty: { can: 150 }, diesel: 60, target: 72,
    road: [
      { len: 30, put: [{ type: 'sign', at: 10, text: 'Station Chowk 0.4 km' }] },
      { len: 40, put: [{ type: 'breaker', at: 18, marked: true }] },
      { len: 70, hills: { amp: 0.7, wl: 35 }, put: [{ type: 'breaker', at: 58 }] },
      { len: 40, grade: 0.03, put: [{ type: 'check', at: 6 }, { type: 'pothole', at: 22, w: 1.3, d: 0.17, water: true }, { type: 'puddle', at: 33, w: 1.8 }] },
      { len: 30, grade: -0.02, put: [{ type: 'truck', at: 6, until: 150 }] },
      { len: 60, hills: { amp: 0.5, wl: 30 } },
      { len: 40, put: [{ type: 'hump', at: 22, h: 0.42, w: 4.0 }] },
      { len: 40, grade: 0.02, put: [{ type: 'check', at: 4 }, { type: 'breaker', at: 30, marked: true }] },
      { len: 70, put: [{ type: 'auto', at: 6, until: 34, first: 12, stops: 1 }, { type: 'cow', at: 58 }] },
      { len: 40, put: [{ type: 'finish', at: 12, len: 14, name: 'Tiwari Tea Stall' }] },
    ],
    lines(r) {
      if (r.lost) return [r.lost === 1 ? 'Ek dibba kam hai. Dairy waale ko main kya bolun?' : `${cap(n(r.lost))} dibbe kam hain. Dairy waale ko main kya bolun?`,
        `${r.lost === 1 ? 'One can' : r.lost + ' cans'} short. What do I tell the dairy?`];
      if (r.spilled) return [r.spilled === 1 ? 'Ek dibbe ka dhakkan khul gaya. Aadha doodh sadak pe hai, toh uska aadha paisa katega.' : `${cap(n(r.spilled))} dibbon ke dhakkan khul gaye. Aadha doodh sadak pe hai, toh unka aadha paisa katega.`,
        `${r.spilled === 1 ? 'One can' : r.spilled + ' cans'} lost the lid. Half that milk is on the road, so half that pay goes.`];
      if (r.faults) return ['Tempo palta tha kya? Dibbon pe mitti lagi hai.', 'Did the tempo go over? There is dirt on the cans.'];
      if (r.late > 15) return ['Pehli train nikal gayi. Chai ab kaun piyega?', 'The first train has gone. Who is drinking tea now?'];
      if (r.dented) return ['Doodh poora hai, par ek dibba pichka hai. Dairy waala dekh lega.', 'The milk is all here, but one can is dented. The dairy will notice.'];
      if (r.late > 0) return [`${cap(n(r.delivered))} ke ${n(r.delivered)}, train ke saath saath pahunche. Agli baar thoda pehle.`,
        `All ${r.delivered}, arriving with the train. A little earlier next time.`];
      return [`${cap(n(r.delivered))} ke ${n(r.delivered)}, aur train se pehle. Kal bhi tum hi aana.`,
        `All ${r.delivered}, and before the train. Come again tomorrow.`];
    },
  },
  {
    saying: ['Jal hi jeevan hai.', 'Water is life.'],
    id: 'school', tier: 'Easy', places: { from: 'matka-from', to: 'school' },
    title: 'Water pots for the school',
    from: "Kalu the potter's yard", to: 'Primary school, Dongri',
    brief: 'The handpump at Dongri school has turned salty, and the headmistress wants pots for drinking water. It rained all night. The kachha road is mud and the puddles hide what is under them.',
    sky: 'monsoon',
    cargo: { matka: 14, sack: 4 }, ropes: 3, rated: 8,
    fare: { matka: 28 }, penalty: { matka: 70 }, diesel: 90, target: 80,
    road: [
      { len: 30, surf: 'kachha', put: [{ type: 'sign', at: 12, text: 'Dongri 0.5 km' }] },
      { len: 70, surf: 'kachha', rough: 0.02, hills: { amp: 0.9, wl: 40 }, put: [{ type: 'puddle', at: 25, w: 2.2 }, { type: 'pothole', at: 50, w: 1.3, d: 0.18, water: true }] },
      { len: 40, surf: 'kachha', grade: 0.07, rough: 0.015 },
      { len: 40, surf: 'kachha', put: [{ type: 'check', at: 4 }, { type: 'bridge', at: 16, len: 12 }] },
      { len: 60, surf: 'kachha', grade: -0.06, rough: 0.015, put: [{ type: 'pothole', at: 30, w: 1.4, d: 0.19, water: true }, { type: 'puddle', at: 46, w: 2.0 }] },
      { len: 60, surf: 'kachha', hills: { amp: 1.0, wl: 35 }, put: [{ type: 'check', at: 6 }, { type: 'breaker', at: 40 }] },
      { len: 50, surf: 'kachha', put: [{ type: 'cow', at: 28 }] },
      { len: 50, surf: 'kachha', grade: 0.05, put: [{ type: 'check', at: 4 }, { type: 'pothole', at: 30, w: 1.3, d: 0.18, water: true }] },
      { len: 50, surf: 'kachha', put: [{ type: 'finish', at: 20, len: 14, name: 'Dongri school' }] },
    ],
    lines(r) {
      const bad = r.lost + r.broken;
      if (bad) return [bad === 1 ? 'Ek matka kam hai. Ek class ab bhi handpump ka khaara paani piyegi.' : `${cap(n(bad))} matke kam hain. Kuch classes ab bhi handpump ka khaara paani piyengi.`,
        `${bad === 1 ? 'One pot' : bad + ' pots'} short. ${bad === 1 ? 'One classroom' : 'Some classrooms'} will still drink the salty water.`];
      if (r.faults) return ['Keechad mein tempo palta, phir bhi matke bach gaye. Kismat hai tumhari.', 'The tempo went over in the mud and the pots still made it. That is luck.'];
      if (r.late > 20) return ['Chhutti ho gayi. Kal subah bharwa denge.', 'School is over for the day. We will fill them in the morning.'];
      if (r.delivered >= 12) return [`${cap(n(r.delivered))} matke, is keechad mein? Mujhe khud yakeen nahi ho raha.`, `${r.delivered} pots, through this mud? I can hardly believe it myself.`];
      return ['Har class mein ek matka. Bachchon ne taali bajayi, suna?', 'A pot in every classroom. The children clapped, did you hear?'];
    },
  },
  {
    saying: ['Sabr ka phal meetha hota hai.', 'Patience bears sweet fruit.'],
    id: 'eggs', tier: 'Medium', places: { from: 'poultry', to: 'dhaba' },
    title: 'Eggs for the dhaba',
    from: 'Pinky Poultry Farm', to: "Gurnam's dhaba, NH bypass",
    brief: 'Gurnam makes egg curry for every truck on the bypass. Twelve crates are packed and the rated load is six. Eggs hate speed breakers, and the bypass has three in a row.',
    sky: 'evening',
    cargo: { egg: 12, sack: 3 }, ropes: 3, rated: 6,
    fare: { egg: 38 }, penalty: { egg: 110 }, diesel: 80, target: 86,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'NH bypass 0.5 km' }] },
      { len: 50, put: [{ type: 'breaker', at: 20, marked: true }, { type: 'breaker', at: 23, marked: true }, { type: 'breaker', at: 26, marked: true }] },
      { len: 60, grade: 0.02, put: [{ type: 'pothole', at: 26, w: 1.2, d: 0.15 }, { type: 'naka', at: 46 }, { type: 'check', at: 52 }] },
      { len: 40, put: [{ type: 'truck', at: 10, until: 60 }] },
      { len: 60, hills: { amp: 0.5, wl: 30 }, put: [{ type: 'breaker', at: 40 }] },
      { len: 70, put: [{ type: 'check', at: 6 }, { type: 'auto', at: 16, until: 110, first: 12, stops: 2 }] },
      { len: 40, put: [{ type: 'hump', at: 26, h: 0.4, w: 4.0 }] },
      { len: 60, grade: -0.03, put: [{ type: 'pothole', at: 20, w: 1.3, d: 0.16, water: true }, { type: 'puddle', at: 34, w: 1.8 }, { type: 'breaker', at: 52, marked: true }] },
      { len: 50, put: [{ type: 'check', at: 6 }, { type: 'cow', at: 30 }] },
      { len: 50, put: [{ type: 'finish', at: 20, len: 14, name: "Gurnam's dhaba" }] },
    ],
    lines(r) {
      if (r.lost) return [r.lost === 1 ? 'Poori peti sadak pe? Aaj raat anda curry nahi, dal milegi.' : `${cap(n(r.lost))} petiyan sadak pe? Aaj raat anda curry nahi, dal milegi.`,
        `${r.lost === 1 ? 'A whole crate' : r.lost + ' crates'} on the road? Tonight it is dal, not egg curry.`];
      if (r.faults) return ['Palat gaye the? Ande ka kya hua, poochhna bhi nahi chahta.', 'You went over? I do not even want to ask about the eggs.'];
      if (r.wear > 0.25) return ['Itne toote ande? Aaj omelette banega, curry nahi.', 'This many cracked? It is omelettes tonight, not curry.'];
      if (r.late > 20) return ['Truck waale kha ke nikal gaye. Ande kal ke liye rakh leta hoon.', 'The truckers have eaten and gone. I will keep the eggs for tomorrow.'];
      if (r.dented) return ['Kuch ande toote hain. Chalta hai, bypass pe sab chalta hai.', 'A few are cracked. It happens. On the bypass everything happens.'];
      return ['Ek bhi anda nahi toota? Baith, pehli plate tumhari.', 'Not one egg cracked? Sit down, the first plate is yours.'];
    },
  },
  {
    saying: ['Jitni chaadar ho, utne hi pair phailao.', 'Stretch your legs only as far as the sheet goes.'],
    id: 'goats', tier: 'Medium', places: { from: 'pen', to: 'haat' },
    title: 'Goats for the Sunday haat',
    from: "Bhola's goat pen, Kesarpur", to: 'Sunday haat, Kesarpur',
    brief: 'Bhola is selling six goats at the Sunday haat. The rated load is three. Goats shift about, and a scared one jumps. A goat you tie stays on, but tie the wrong one and the loose ones jump anyway.',
    sky: 'morning',
    cargo: { goat: 6, sack: 2 }, ropes: 2, rated: 3,
    fare: { goat: 60 }, penalty: { goat: 200 }, diesel: 70, target: 76,
    road: [
      { len: 30, surf: 'kachha', put: [{ type: 'sign', at: 12, text: 'Haat 0.5 km' }] },
      { len: 70, surf: 'kachha', rough: 0.015, hills: { amp: 0.8, wl: 40 }, put: [{ type: 'breaker', at: 30 }, { type: 'pothole', at: 54, w: 1.2, d: 0.15 }] },
      { len: 40, surf: 'kachha', grade: 0.05, put: [{ type: 'check', at: 4 }, { type: 'hump', at: 24, h: 0.42, w: 4.0 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'baraat', at: 30, until: 14 }] },
      { len: 60, surf: 'kachha', rough: 0.02, hills: { amp: 1.0, wl: 35 }, put: [{ type: 'breaker', at: 40 }] },
      { len: 50, put: [{ type: 'check', at: 4 }, { type: 'auto', at: 4, until: 26, first: 8, stops: 1 }, { type: 'cow', at: 46 }] },
      { len: 40, surf: 'kachha', put: [{ type: 'pothole', at: 20, w: 1.3, d: 0.16 }] },
      { len: 50, surf: 'kachha', put: [{ type: 'finish', at: 20, len: 14, name: 'Sunday haat' }] },
    ],
    lines(r) {
      if (r.lost) return [r.lost === 1 ? 'Ek bakri kam hai? Woh khet mein chali gayi hogi. Main dhoondh lunga, paisa tum doge.' : `${cap(n(r.lost))} bakriyan kam hain? Main dhoondh lunga, paisa tum doge.`,
        `${r.lost === 1 ? 'One goat' : r.lost + ' goats'} short? ${r.lost === 1 ? 'It will be' : 'They will be'} in the fields. I will find ${r.lost === 1 ? 'it' : 'them'}, you will pay.`];
      if (r.faults) return ['Tempo palta aur bakriyan theek hain? Bakriyan tumse zyada samajhdaar hain.', 'The tempo went over and the goats are fine? The goats have more sense than you.'];
      if (r.late > 20) return ['Achhe daam subah lagte hain. Ab sab thake hue hain, bakriyan bhi.', 'The good prices are in the morning. Everyone is tired now, the goats too.'];
      if (r.delivered >= 5) return [`${cap(n(r.delivered))} bakriyan, ek tempo mein, sab khadi hui? Aaj Bhola ki chandi hai.`, `${r.delivered} goats in one tempo, all on their feet? Bhola has a good day today.`];
      return ['Sab bakriyan aa gayi, aur shaant hain. Kisi ne kuch kaha raste mein?', 'All the goats are here, and calm. Did anyone say anything on the way?'];
    },
  },
  {
    saying: ['Saavdhani hati, durghatna ghati.', 'Look away for a moment, and the accident happens.'],
    id: 'matka', tier: 'Medium',
    title: 'Pots for the fair',
    from: "Kalu the potter's yard", to: 'Ramdas, stall 14, Mela ground',
    brief: 'Kalu fired sixteen pots for the fair. The rated load is eight. Take more and you earn more, if they arrive whole.',
    sky: 'noon',
    cargo: { matka: 16, sack: 4 }, ropes: 3, rated: 8,
    fare: { matka: 25 }, penalty: { matka: 70 }, diesel: 90, target: 100,
    road: [
      { len: 30, surf: 'kachha', put: [{ type: 'sign', at: 12, text: 'Mela 0.6 km' }] },
      { len: 90, surf: 'kachha', rough: 0.02, hills: { amp: 1.1, wl: 45 }, put: [{ type: 'breaker', at: 30 }, { type: 'pothole', at: 64, w: 1.2, d: 0.16 }] },
      { len: 40, surf: 'kachha', grade: 0.06, rough: 0.015 },
      { len: 45, surf: 'kachha', grade: -0.05, rough: 0.015, put: [{ type: 'hump', at: 30, h: 0.45, w: 4.2 }] },
      { len: 40, surf: 'kachha', put: [{ type: 'check', at: 4 }, { type: 'bridge', at: 16, len: 12 }] },
      { len: 70, surf: 'kachha', rough: 0.02, hills: { amp: 0.8, wl: 35 } },
      { len: 40, put: [{ type: 'check', at: 4 }, { type: 'beam', at: 24, clear: 2.75 }] },
      { len: 90, surf: 'kachha', rough: 0.02, hills: { amp: 1.2, wl: 45 }, put: [{ type: 'cow', at: 50 }] },
      { len: 70, surf: 'kachha', put: [{ type: 'check', at: 4 }, { type: 'baraat', at: 30, until: 16 }] },
      { len: 40, surf: 'kachha', grade: 0.05, put: [{ type: 'check', at: 4 }, { type: 'pothole', at: 22, w: 1.3, d: 0.17, water: true }, { type: 'puddle', at: 34, w: 2.0 }] },
      { len: 50, surf: 'kachha', grade: -0.05, put: [{ type: 'hump', at: 26, h: 0.5, w: 4.4 }] },
      { len: 50, surf: 'kachha', put: [{ type: 'finish', at: 22, len: 14, name: 'Mela ground, stall 14' }] },
    ],
    lines(r) {
      const bad = r.lost + r.broken;
      if (bad && r.lost >= r.broken) return [r.lost === 1 ? 'Ek matka raste mein gir gaya? Mele mein bechna tha, sadak pe nahi.' : `${cap(n(r.lost))} matke raste mein gir gaye? Mele mein bechne the, sadak pe nahi.`,
        `${r.lost === 1 ? 'One pot' : r.lost + ' pots'} fell off on the way? They were for the fair, not the road.`];
      if (bad) return [r.broken === 1 ? 'Ek matka toota hai. Uska paisa Kalu tumse lega, mujhse nahi.' : `${cap(n(r.broken))} matke toote hain. Unka paisa Kalu tumse lega, mujhse nahi.`,
        `${r.broken === 1 ? 'One pot is' : r.broken + ' pots are'} broken. Kalu takes that from you, not from me.`];
      if (r.faults) return ['Sab sabut hai, par Kalu ne suna tum palat gaye the. Agli baar woh khud aayega.',
        'All whole, but Kalu heard you went over. Next time he is coming along.'];
      if (r.late > 20) return ['Mela khul gaya aur mera stall khaali tha. Phir bhi le leta hoon.', 'The fair opened with my stall empty. I will still take them.'];
      if (r.delivered >= 14) return [`${cap(n(r.delivered))} matke ek tempo mein, aur ek bhi nahi toota? Yeh Kalu ko khud batana.`,
        `${r.delivered} pots in one tempo and not one broken? Tell Kalu that yourself.`];
      return [`${cap(n(r.delivered))} ke ${n(r.delivered)} sabut. Kalu ka haath aur tumhari gaadi, dono pakke.`,
        `All ${r.delivered} whole. Kalu's hands and your driving, both solid.`];
    },
  },
  {
    saying: ['Jaan hai to jahaan hai.', 'Stay alive, and the world is still yours.'],
    id: 'cyl', tier: 'Hard',
    title: 'Cylinders up the ghat',
    from: 'Gas agency, taluka bazaar', to: "The sarpanch's house, Wadi",
    brief: 'Wadi has been cooking on wood for a week. Twelve cylinders are waiting at the agency. The rated load is six.',
    sky: 'monsoon',
    cargo: { cyl: 12, sack: 3 }, ropes: 3, rated: 6,
    fare: { cyl: 45 }, penalty: { cyl: 250 }, diesel: 140, target: 114,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Wadi 0.7 km · Ghat road' }] },
      { len: 50, grade: 0.08, put: [{ type: 'pothole', at: 30, w: 1.3, d: 0.16, water: true }] },
      { len: 30, put: [{ type: 'check', at: 4 }, { type: 'naka', at: 18 }] },
      { len: 70, grade: 0.13, rough: 0.01, put: [{ type: 'rocks', at: 30, k: 3 }, { type: 'puddle', at: 52, w: 1.8 }] },
      { len: 25, put: [{ type: 'check', at: 4 }, { type: 'truck', at: 12, until: 260, speed: 3.2 }] },
      { len: 80, grade: 0.11, rough: 0.012, put: [{ type: 'pothole', at: 40, w: 1.4, d: 0.15, water: true }] },
      { len: 30, put: [{ type: 'check', at: 6 }] },
      { len: 45, grade: 0.19, rough: 0.014, put: [{ type: 'rocks', at: 18, k: 4 }, { type: 'pothole', at: 34, w: 1.2, d: 0.14, water: true }] },
      { len: 40, grade: 0.15, rough: 0.012, put: [{ type: 'breaker', at: 20 }] },
      { len: 30, put: [{ type: 'check', at: 6 }, { type: 'cow', at: 22 }] },
      { len: 60, grade: -0.07, put: [{ type: 'pothole', at: 30, w: 1.3, d: 0.17, water: true }, { type: 'puddle', at: 44, w: 1.6 }] },
      { len: 60, grade: 0.10, put: [{ type: 'hump', at: 40, h: 0.4, w: 4.0 }] },
      { len: 50, put: [{ type: 'finish', at: 20, len: 14, name: "Sarpanch's house" }] },
    ],
    lines(r) {
      if (r.lost) return [r.lost === 1 ? 'Ek cylinder khaai mein? Agency ka bill tumhare naam aayega.' : `${cap(n(r.lost))} cylinder khaai mein? Agency ka bill tumhare naam aayega.`,
        `${r.lost === 1 ? 'A cylinder' : r.lost + ' cylinders'} down the ravine? The agency bills you.`];
      if (r.dented) return [r.dented === 1 ? 'Ek cylinder pichka hai. Agency wapas legi, paisa kaat ke.' : `${cap(n(r.dented))} cylinder pichke hain. Agency wapas legi, paisa kaat ke.`,
        `${r.dented === 1 ? 'One is' : r.dented + ' are'} dented. The agency takes ${r.dented === 1 ? 'it' : 'them'} back and cuts your pay.`];
      if (r.faults) return ['Ghat pe palat gaye the? Cylinder ke saath? Bhagwan ka shukar hai.', 'You went over on the ghat? With cylinders? Thank God.'];
      if (r.late > 25) return ['Andhera ho gaya. Ghat pe raat ko koi nahi aata. Tum aaye, theek hai.', 'It is dark. Nobody drives the ghat at night. You did, so fine.'];
      return [`${cap(n(r.delivered))} cylinder, ek bhi pichka nahi. Aaj poori Wadi mein chulha jalega.`,
        `${r.delivered} cylinders and not one dented. Every kitchen in Wadi is lit tonight.`];
    },
  },
  {
    saying: ['Der aaye, durust aaye.', 'Late is fine, if it arrives whole.'],
    id: 'eggs2', tier: 'Hard', places: { from: 'poultry', to: 'bazaar' },
    title: 'Eggs down the ghat',
    from: 'Hatchery, Wadi', to: 'Weekly bazaar, taluka',
    brief: 'Market day in the taluka. The hatchery has twelve crates and the ghat is wet all the way down. The rated load is six. Going up the ghat is about power. Coming down is about your brakes.',
    sky: 'monsoon',
    cargo: { egg: 12, sack: 3 }, ropes: 3, rated: 6,
    fare: { egg: 42 }, penalty: { egg: 120 }, diesel: 70, target: 96,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Taluka 0.6 km · Ghat road' }] },
      { len: 60, grade: -0.08, put: [{ type: 'pothole', at: 30, w: 1.3, d: 0.16, water: true }] },
      { len: 25, put: [{ type: 'check', at: 4 }] },
      { len: 70, grade: -0.14, rough: 0.014, put: [{ type: 'rocks', at: 28, k: 4 }, { type: 'breaker', at: 44 }, { type: 'puddle', at: 54, w: 1.8 }] },
      { len: 25, put: [{ type: 'check', at: 4 }, { type: 'truck', at: 12, until: 240, speed: 3.0 }] },
      { len: 80, grade: -0.11, rough: 0.012, put: [{ type: 'breaker', at: 30 }, { type: 'pothole', at: 55, w: 1.4, d: 0.17, water: true }] },
      { len: 30, put: [{ type: 'check', at: 6 }] },
      { len: 70, grade: -0.17, rough: 0.014, put: [{ type: 'rocks', at: 24, k: 4 }, { type: 'pothole', at: 38, w: 1.3, d: 0.17, water: true }, { type: 'breaker', at: 54, marked: true }] },
      { len: 30, put: [{ type: 'check', at: 6 }, { type: 'naka', at: 22 }] },
      { len: 50, grade: -0.10, put: [{ type: 'cow', at: 30 }] },
      { len: 60, grade: -0.05, put: [{ type: 'pothole', at: 26, w: 1.3, d: 0.17, water: true }, { type: 'puddle', at: 40, w: 1.6 }] },
      { len: 50, put: [{ type: 'finish', at: 20, len: 14, name: 'Weekly bazaar' }] },
    ],
    lines(r) {
      if (r.lost) return [r.lost === 1 ? 'Ek peti ghat se neeche lud gayi? Bazaar mein ab kya bechun?' : `${cap(n(r.lost))} petiyan ghat se neeche? Bazaar mein ab kya bechun?`,
        `${r.lost === 1 ? 'A crate' : r.lost + ' crates'} down the ghat? What do I sell at the bazaar now?`];
      if (r.faults) return ['Ghat pe palat gaye? Tum theek ho, bas yahi kaafi hai.', 'You went over on the ghat? You are all right, and that is enough.'];
      if (r.wear > 0.25) return ['Aadhe ande toote. Ghat pe brake dheere dabana padta hai, bhai.', 'Half the eggs are cracked. On the ghat you brake gently, brother.'];
      if (r.late > 20) return ['Aadha bazaar uth gaya. Jo bacha hai, bech dete hain.', 'Half the bazaar has packed up. We will sell what we can.'];
      if (r.dented) return ['Thode toote hain. Ghat se aaye ho, maaf hai.', 'A few are cracked. You came down the ghat, so it is forgiven.'];
      return [`${cap(n(r.delivered))} petiyan ghat se utaar laaye, ek anda nahi toota. Gaadi chalate ho ya hawa mein udte ho?`,
        `${r.delivered} crates down the ghat and not one egg cracked. Do you drive, or float?`];
    },
  },
];

// Jobs that only a number on the garage phone opens.
export const SECRET_JOBS = [
  {
    saying: ['Roti, kapda aur makaan.', 'Bread, clothes and a home: what everyone works for.'],
    id: 'ghar', tier: 'Secret', secret: true, places: { from: 'house', to: 'flat' },
    title: 'Ghar shift',
    from: 'The Rana house, Purana Bazaar', to: 'The new flat, Sector 9',
    brief: 'The Ranas are moving, and they would rather pay one tempo than two. A fridge, an almirah, the TV and two mattresses. Mrs Rana will be checking the fridge.',
    sky: 'noon',
    cargo: { fridge: 1, almirah: 1, tv: 1, gadda: 2 }, ropes: 3, rated: 3,
    fare: { fridge: 90, almirah: 70, tv: 80, gadda: 20 }, penalty: { fridge: 300, almirah: 200, tv: 260, gadda: 40 }, diesel: 60, target: 70,
    road: [
      { len: 30, put: [{ type: 'sign', at: 12, text: 'Sector 9 0.4 km' }] },
      { len: 50, put: [{ type: 'breaker', at: 18, marked: true }, { type: 'pothole', at: 36, w: 1.2, d: 0.15 }] },
      { len: 60, hills: { amp: 0.5, wl: 30 }, put: [{ type: 'check', at: 4 }, { type: 'auto', at: 20, until: 30, first: 8, stops: 1 }] },
      { len: 40, grade: 0.04, put: [{ type: 'hump', at: 24, h: 0.4, w: 4.0 }] },
      { len: 60, put: [{ type: 'check', at: 4 }, { type: 'baraat', at: 32, until: 10 }] },
      { len: 50, put: [{ type: 'breaker', at: 20 }, { type: 'cow', at: 40 }] },
      { len: 50, put: [{ type: 'finish', at: 20, len: 14, name: 'Sector 9, Tower B' }] },
    ],
    lines(r) {
      if (r.lost) return ['Kuch saaman sadak pe chhod aaye? Mrs Rana ne list banayi thi, ek-ek cheez ki.', 'Something got left on the road? Mrs Rana made a list, of every single thing.'];
      if (r.faults) return ['Tempo palta? Fridge ulta ho gaya hoga. Ab chaar ghante band rakhna padega.', 'The tempo went over? The fridge must have tipped. Now it stays off for four hours.'];
      if (r.dented) return ['Fridge pe ek nishaan hai. Mrs Rana ne dekh liya hai. Tum mat dekhna unki taraf.', 'There is a mark on the fridge. Mrs Rana has seen it. Do not look at her.'];
      return ['Ek tempo mein poora ghar, aur ek khaaroch nahi? Chai pi ke jaana.', 'A whole house in one tempo, and not a scratch? Have some tea before you go.'];
    },
  },
];

// ---------------------------------------------------------------------------------------
// Paheli: river-crossing riddles. The nala is in flood and the plank bridge is weak, so the
// tempo shuttles across it, a few pieces at a time. What is left behind on a bank matters:
//   pair rules (a with b, and you are not there): the victim is gone when you come back
//   outnumber rules (more of `many` than `few`, where `few` > 0), on any bank, you or not
// Par, the fewest crossings, is worked out by the solver in crossing.js, never typed in.

export const PAHELI = [
  {
    saying: ['Soch samajh kar kadam uthao.', 'Think it through before you take a step.'],
    id: 'paar-bakri', tier: 'Paheli',
    title: 'Kutta, bakri aur chara',
    brief: 'The nala is in flood and the plank bridge will take one passenger at a time. Bhola needs his dog Moti, his goat and a bundle of chara across to the haat road. Leave Moti with the goat and he chases her into the fields. Leave the goat with the chara and she eats it.',
    banks: [{ name: "Bhola's side of the nala", place: 'pen' }, { name: 'The haat road', place: 'haat' }],
    sky: 'monsoon',
    crossing: {
      carry: 1, carryText: 'The bridge takes one of them at a time, besides you and the tempo.',
      pieces: { dog: 1, goat: 1, chara: 1 },
      rules: [
        { type: 'pair', a: 'dog', b: 'goat', victim: 'goat', text: 'Moti and the goat cannot be left alone together.', says: ['Moti ne bakri ko khet mein bhaga diya.', 'While you were across, Moti chased the goat into the fields.'] },
        { type: 'pair', a: 'goat', b: 'chara', victim: 'chara', text: 'The goat and the chara cannot be left alone together.', says: ['Bakri saara chara kha gayi.', 'While you were across, the goat ate the whole bundle of chara.'] },
      ],
      spare: 8,       // crossings allowed beyond par before the water closes the bridge
      parBonus: 60,
      // said only when the player has wandered off the shortest way, one more each time
      hints: [
        ['Bhola: “Jo sabse zyada musibat hai, pehle usse le jao.”', 'Take the biggest trouble across first.'],
        ['Bhola: “Kabhi kabhi kuch wapas bhi laana padta hai.”', 'Sometimes something has to come back with you.'],
      ],
    },
    ropes: 1, rated: 1,
    fare: { dog: 40, goat: 120, chara: 40 }, penalty: { dog: 150, goat: 200, chara: 60 }, diesel: 10,
    lines(r) {
      if (r.stranded) return ['Paani pul ke upar aa gaya. Jo us paar reh gaya, kal aayega.', 'The water is over the bridge. Whatever is still on the far side waits for tomorrow.'];
      if (r.ruleLost) return ['Teeno mein se ek kam. Bhola ko pehle hi bata dena tha kaun kiske saath nahi reh sakta.', 'One of the three is missing. Bhola did say who cannot be left with whom.'];
      if (r.lost) return ['Nala sab kuch le gaya. Pul pe dheere chalna tha.', 'The nala took it. The bridge wanted a slower hand.'];
      if (r.trips <= r.par) return [`${cap(n(r.par))} chakkar, ek bhi faltu nahi. Bhola ne kaha, tumhe toh school mein padhana chahiye.`, `${r.par} crossings and not one wasted. Bhola says you should be teaching this at the school.`];
      return ['Sab paar, sab salaamat. Bas thode zyada chakkar lag gaye.', 'All across, all safe. Just a few more trips than it needed.'];
    },
  },
  {
    saying: ['Atithi devo bhava.', 'The guest is god. Both sides of the family expect it.'],
    id: 'paar-baraat', tier: 'Paheli',
    title: 'Ladkewale, ladkiwale',
    brief: 'The bus bringing both families broke down short of the nala, and the pheras are at nine. The tempo seats two in the back, and its headlight has died, so every crossing needs someone in the back holding a phone torch over the planks. Three of the groom\'s side, three of the bride\'s side. If the groom\'s side ever outnumbers the bride\'s side on either bank, they start on the arrangements, and one of the bride\'s side goes home offended.',
    banks: [{ name: 'Where the bus broke down', place: 'bus' }, { name: 'Shubh Vivah, Sharma Bhawan', place: 'mandap' }],
    sky: 'evening',
    crossing: {
      carry: 2, min: 1, minWhy: 'Someone has to hold the torch. The headlight is dead.', carryText: 'Two seats in the back, and never empty: someone holds the torch.',
      pieces: { guestG: 3, guestB: 3 },
      rules: [
        { type: 'outnumber', many: 'guestG', few: 'guestB', victim: 'guestB', text: "On either bank, the groom's side must never outnumber the bride's side. In the tempo too, when it pulls up.", says: ['Ladkewale zyada ho gaye aur hukum chalaane lage. Phoofa ji naraz hoke ghar chale gaye.', "The groom's side had the numbers and started giving orders. Phoofa ji took offence and went home."] },
      ],
      spare: 8,
      parBonus: 80,
      hints: [
        ['Pandit ji: “Ek ladkewala, ek ladkiwala, saath bhejo. Jhagda nahi hoga.”', 'Send one from each side together, and nobody quarrels.'],
        ['Pandit ji: “Kabhi do logon ko wapas bhi laana padta hai.”', 'Sometimes two have to ride back.'],
      ],
    },
    ropes: 0, rated: 2,
    fare: { guestG: 40, guestB: 40 }, penalty: { guestG: 100, guestB: 100 }, diesel: 10,
    lines(r) {
      if (r.stranded) return ['Pheron ka muhurat nikal gaya. Pandit ji ab kal subah ka time de rahe hain.', 'The auspicious hour has passed. The pandit is offering tomorrow morning.'];
      if (r.ruleLost) return ['Phoofa ji ke bina shaadi? Ab saal bhar yahi sunna padega.', 'A wedding without Phoofa ji? The family will hear about it for a year.'];
      if (r.lost) return ['Ek mehmaan raste mein gir gaye. Shaadi mein unki kahani sab sunenge.', 'A guest fell off on the way. Everyone at the wedding will hear that story.'];
      if (r.gripes > 2) return ['Sab pahunch gaye, par kamar pakad ke. Agli baar bus hi theek karwa lena.', 'Everyone made it, holding their backs. Next time, get the bus fixed.'];
      if (r.trips <= r.par) return ['Dono taraf ke log khush. Aaj tak aisa kisi shaadi mein nahi hua.', 'Both sides are happy. That has never happened at any wedding.'];
      return ['Sab pahunch gaye, pheron se pehle. Shagun ka lifafa bhi mila.', 'Everyone arrived before the pheras. There was even an envelope of shagun.'];
    },
  },
];

// one crossing: a short kachha run down to the plank bridge over the nala, then up the far bank.
// The water rises a little with every trip.
// The rain cuts the track up a little differently each time over.
export function tripRoad(rise, toName, k = 0) {
  const near = [{ type: 'sign', at: 9, text: 'Pul kamzor hai' }], far = [{ type: 'finish', at: 8, len: 12, name: toName }];
  if (k % 3 === 1) near.push({ type: 'pothole', at: 15 + (k % 4), w: 1.2, d: 0.14, water: true });
  if (k % 3 === 2) near.push({ type: 'breaker', at: 17, marked: k % 2 === 0 });
  if (k % 4 === 3) far.push({ type: 'pothole', at: 3, w: 1.0, d: 0.12 });
  return [
    { len: 24, surf: 'kachha', put: near },
    { len: 30, surf: 'kachha', put: [{ type: 'bridge', at: 6, len: 14, rise, flood: true }] },
    { len: 32, surf: 'kachha', put: far },
  ];
}

// ---------------------------------------------------------------------------------------
// Road geometry

function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; }

export function buildRoad(job) {
  const dx = 0.25;
  const base = []; // {x, y, surf, deck}
  const feats = [];
  const gusts = [];   // stretches open to the wind off the sea: { a, b, s }
  const stretches = [{ len: 40 }, ...job.road, { len: 40 }];
  let x = -40, y = 0, g = 0, start = -40;
  for (const st of stretches) {
    const steps = Math.round(st.len / dx), g0 = g, g1 = st.grade ?? 0;
    for (let i = 0; i < steps; i++) {
      const s = i * dx, k = Math.min(1, s / 7), e = k * k * (3 - 2 * k);
      g = g0 + (g1 - g0) * e;
      y += g * dx;
      let h = 0;
      if (st.hills) {
        const w = Math.max(0, Math.min(1, s / 12, (st.len - s) / 12));
        h = st.hills.amp * 0.5 * (1 - Math.cos(2 * Math.PI * s / st.hills.wl)) * w;
      }
      const r = st.rough ? st.rough * (vnoise(x / 1.3) * 0.7 + vnoise(x / 0.4) * 0.3) : 0;
      base.push({ x, y: y + h + r, surf: st.surf ?? 'tar', deck: !!st.deck });
      x += dx;
    }
    g = g1;
    for (const f of st.put ?? []) feats.push({ ...f, x: start + f.at });
    // a flyover deck: expansion joints every 9 m, each a small hard lip
    if (st.deck) for (let q = 6; q < st.len - 3; q += 9) feats.push({ type: 'joint', x: start + q });
    if (st.gust) gusts.push({ a: start, b: start + st.len, s: st.gust });
    start += st.len;
  }
  const x1 = x - dx;
  const baseAt = (q) => {
    const i = Math.max(0, Math.min(base.length - 2, Math.floor((q + 40) / dx)));
    const a = base[i], b = base[i + 1], t = (q - a.x) / dx;
    return a.y + (b.y - a.y) * Math.max(0, Math.min(1, t));
  };
  const surfAt = (q) => base[Math.max(0, Math.min(base.length - 1, Math.round((q + 40) / dx)))].surf;
  // under a flyover deck, the street it crosses: a straight line between where the deck leaves and meets the ground
  const decks = [];
  for (let i = 0, a = -1; i < base.length; i++) {
    if (base[i].deck && a < 0) a = i;
    if ((!base[i].deck || i === base.length - 1) && a >= 0) { const b = base[i].deck ? i : i - 1; decks.push({ a: base[a].x, b: base[b].x, ya: base[a].y, yb: base[b].y }); a = -1; }
  }
  const deckAt = (q) => decks.find((d) => q >= d.a && q <= d.b) ?? null;
  const underAt = (q) => { const d = deckAt(q); return d ? d.ya + (d.yb - d.ya) * (q - d.a) / Math.max(1e-6, d.b - d.a) : null; };
  // a waterlogged stretch: the road dips under brown water that stands level across it
  for (const f of feats) if (f.type === 'flood') f.level = Math.min(baseAt(f.x), baseAt(f.x + f.len)) - 0.03;

  // offsets cut into the base line
  const shapers = [];
  for (const f of feats) {
    if (f.type === 'breaker') {
      const w = 0.9, h = f.marked ? 0.11 : 0.13;
      shapers.push({ a: f.x - w / 2, b: f.x + w / 2, fn: (q) => h * Math.cos(Math.PI * (q - f.x) / w) ** 2 });
    } else if (f.type === 'pothole') {
      const hw = f.w / 2, lip = 0.2, d = f.water ? f.d * 1.2 : f.d;
      shapers.push({ a: f.x - hw, b: f.x + hw, fn: (q) => { const u = Math.abs(q - f.x); return u < hw - lip ? -d : -d * (hw - u) / lip; } });
    } else if (f.type === 'hump') {
      const hw = f.w / 2;
      shapers.push({ a: f.x - hw, b: f.x + hw, fn: (q) => { const u = (q - f.x) / hw; return f.h * Math.max(0, 1 - u * u) ** 1.6; } });
    } else if (f.type === 'bridge') {
      const bank = 1.0, depth = 2.6;
      shapers.push({ a: f.x, b: f.x + f.len, fn: (q) => { const u = Math.min(q - f.x, f.x + f.len - q); return -depth * Math.min(1, Math.max(0, u / bank)); } });
    } else if (f.type === 'flood') {
      // the road sinks under the water: a long shallow dip with gentle ends
      const ramp = Math.min(5, f.len / 3);
      shapers.push({ a: f.x, b: f.x + f.len, fn: (q) => { const u = Math.min(1, Math.min(q - f.x, f.x + f.len - q) / ramp); return -f.depth * u * u * (3 - 2 * u); } });
    } else if (f.type === 'joint') {
      shapers.push({ a: f.x - 0.08, b: f.x + 0.08, fn: (q) => 0.028 * Math.cos(Math.PI * (q - f.x) / 0.16) ** 2 });
    }
  }
  // sample finely around features, coarsely elsewhere
  const xs = new Set();
  for (let q = -40; q <= x1 + 1e-6; q += dx) xs.add(+q.toFixed(3));
  for (const s of shapers) for (let q = s.a - 0.1; q <= s.b + 0.1; q += 0.05) xs.add(+q.toFixed(3));
  const xsSorted = [...xs].sort((a, b) => a - b).filter((q) => q >= -40 && q <= x1);
  const points = xsSorted.map((q) => {
    let yy = baseAt(q);
    for (const s of shapers) if (q >= s.a && q <= s.b) { const o = s.fn(q); if (Number.isFinite(o)) yy += o; }
    return { x: q, y: yy };
  });
  const heightAt = (q) => {
    let lo = 0, hi = points.length - 1;
    if (q <= points[0].x) return points[0].y;
    if (q >= points[hi].x) return points[hi].y;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (points[m].x <= q) lo = m; else hi = m; }
    const a = points[lo], b = points[hi];
    return a.y + (b.y - a.y) * (q - a.x) / (b.x - a.x);
  };
  const slopeAt = (q) => Math.atan2(baseAt(q + 1.5) - baseAt(q - 1.5), 3);
  feats.sort((a, b) => a.x - b.x);
  // the verge behind the far lane, where everything at the roadside stands
  const vergeAt = (q) => baseAt(q) + 0.56;
  const floods = feats.filter((f) => f.type === 'flood');
  // how deep the standing water is over the road here (0 where it is dry)
  const waterAt = (q) => { for (const f of floods) if (q > f.x && q < f.x + f.len) return Math.max(0, f.level - heightAt(q)); return 0; };
  const gustAt = (q) => gusts.find((w) => q >= w.a && q <= w.b)?.s ?? 0;
  return { points, feats, baseAt, vergeAt, heightAt, slopeAt, surfAt, deckAt, underAt, decks, floods, waterAt, gustAt, x0: -40, x1, length: x1 };
}
