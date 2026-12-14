// Every number that shapes how the tempo and its load behave lives here, so tuning
// happens in one place. Units are metres, kilograms and seconds.
export const T = {
  g: 9.8,
  hz: 120, velIt: 10, posIt: 6,

  // the tempo: a three-wheeled goods carrier, rear-wheel drive
  chassisMass: 430, wheelMass: 22,
  rearR: 0.33, frontR: 0.30,
  // Box2D scales a wheel spring by the wheel's own mass, so these look high: they give
  // about 8 cm of sag at the rear with a rated load, 5 cm at the front.
  rearHz: 8.4, frontHz: 6.6, rearDamp: 1.5, frontDamp: 1.1,
  bumpAt: 0.15, bumpK: 160000, bumpC: 5000,   // progressive bump stop past 15 cm of travel
  tyreFriction: 1.15, roadFriction: 0.95,
  torque: 1050,          // N·m at the rear wheel, full throttle, low speed
  vmax: 15.0,            // m/s, about 54 km/h
  power: 8000,           // W at the wheel: a small diesel. Above ~3 m/s the tempo is power-limited, so load costs speed on climbs
  // grip between tyre and surface (friction coefficient, set per contact)
  mu: { tar: 1.0, kachha: 0.72, wetTar: 0.66, wetKachha: 0.5, puddle: 0.58 },
  throttleRise: 0.35,    // seconds from nothing to full throttle
  brakeTorque: 1300,     // N·m per wheel at full pressure
  brakeRise: 0.55,       // seconds for brake pressure to build: tapping feathers it
  coastTorque: 30,
  revOmega: 6, revTorque: 560,
  airAccel: 3.4,         // rad/s² the pedals can tip the tempo in the air
  maxSpin: 4.0,

  // the load
  ropeK: 26000,          // N per metre of stretch: a jute rope pulled tight
  ropeC: 500,            // damping, N per m/s
  ropeStrength: 2400,    // N of held tension before a rope snaps
  ropeTension: 0.995,    // ropes are pulled tight to this share of their slack length
  padding: 0.45,         // a straw sack takes this share of a blow
  spillAngle: 1.05,      // a milk can tipped past this loses its lid…
  spillTime: 0.3,        // …if it stays there this long

  // the road
  cowDecel: 6.0,         // the driver slams the brakes when a cow is closer than this stop allows
  cowWait: 1.6,
  truckSpeed: 4.2,
  autoSpeed: 5.0,        // m/s, an auto in town traffic, about 18 km/h
  autoStopDecel: 7.5,    // how hard an auto stops for a fare: harder than you can
  baraatSpeed: 1.1,      // m/s, a baraat at dancing pace
  nakaFine: 25,          // ₹ per piece over the rated load, at the overload check
  hornReact: 0.9,
  lateRate: 2,           // ₹ per second late
  earlyRate: 1,          // ₹ per second early
  faultCost: 60,         // a tow and a dent, per turnover
  // Mumbai
  waterDrag: 680,        // N per (m/s · m of water over the road): standing water slows the tempo
  drownDepth: 0.52,      // m of water over the road that reaches the air filter at any speed
  waveDepth: 0.3,        // …or this much, taken fast enough to throw a bow wave over it
  waveSpeed: 5.2,        // m/s, about 19 km/h
  gustK: 0.6,            // N per (m/s)² per metre of height: wind on a load standing above the side boards
  busSpeed: 4.4, cartSpeed: 1.3,
  gateFine: 100,         // ₹ for crossing the line on the bell
};

// Cargo. Mass is real-world: a full 40-litre can, an empty clay pot, a full LPG cylinder.
// crack: the jolt (change in speed, m/s) the item takes without harm.
// fragility: how much of the item's condition each m/s beyond that costs.
export const ITEMS = {
  can: {
    label: 'Milk can', hi: 'doodh ka dibba', plural: 'cans', kind: 'can',
    w: 0.34, h: 0.62, mass: 46, friction: 0.42, crack: 4.0, fragility: 0.10,   // a full 40-litre can
  },
  matka: {
    label: 'Clay pot', hi: 'matka', plural: 'pots', kind: 'matka',
    r: 0.23, mass: 5, friction: 0.6, crack: 2.6, fragility: 0.45, angDamp: 3,   // an empty 46 cm pot
  },
  sack: {
    label: 'Straw sack', hi: 'pual ka bora', plural: 'sacks', kind: 'sack',
    w: 0.62, h: 0.30, mass: 14, friction: 1.0, padding: true, free: true,
  },
  egg: {
    // a crate of five 30-egg trays: light, and every hard knock cracks a few more
    label: 'Egg crate', hi: 'ande ki peti', plural: 'egg crates', kind: 'egg',
    w: 0.5, h: 0.3, mass: 9, friction: 0.75, crack: 1.25, fragility: 0.5,
  },
  goat: {
    // a live goat: shifts its weight, and jumps off if scared enough and not tied
    label: 'Goat', hi: 'bakri', plural: 'goats', kind: 'goat',
    w: 0.72, h: 0.66, mass: 26, friction: 1.1, live: true, angDamp: 4,   // a small desi goat, about 0.7 m tall
  },
  // a household on the move (a secret number)
  fridge: { label: 'Fridge', hi: 'fridge', plural: 'fridges', kind: 'house', w: 0.62, h: 1.4, mass: 55, friction: 0.5, crack: 3.6, fragility: 0.14 },
  almirah: { label: 'Steel almirah', hi: 'almari', plural: 'almirahs', kind: 'house', w: 0.8, h: 1.5, mass: 60, friction: 0.45, crack: 4.6, fragility: 0.06 },
  gadda: { label: 'Rolled mattress', hi: 'gadda', plural: 'mattresses', kind: 'house', w: 1.3, h: 0.32, mass: 11, friction: 0.9, padding: true },
  // the film unit's kit: a lamp in its case (the glass lens cracks on a hard knock), and the folded light stands, tall and light
  filmlight: { label: 'Film light in its case', hi: 'light', plural: 'film lights', kind: 'house', w: 0.62, h: 0.5, mass: 16, friction: 0.7, crack: 2.2, fragility: 0.34 },
  stand: { label: 'Bundle of light stands', hi: 'stand', plural: 'stand bundles', kind: 'house', w: 0.22, h: 1.5, mass: 10, friction: 0.6 },
  tv: { label: 'TV in its box', hi: 'TV', plural: 'TVs', kind: 'house', w: 0.56, h: 0.42, mass: 9, friction: 0.7, crack: 1.9, fragility: 0.42 },
  // the crossing riddles: Bhola's dog and a bundle of fodder; wedding guests from both families
  dog: {
    // a village dog: lies down and rides, but jumps if it is thrown about
    label: 'Moti the dog', one: 'Moti', hi: 'kutta', plural: 'dogs', kind: 'dog',
    w: 0.7, h: 0.5, mass: 18, friction: 1.1, live: true, nerve: 0.5, angDamp: 4,
  },
  chara: {
    label: 'Bundle of chara', hi: 'chara', plural: 'bundles', kind: 'chara',
    w: 0.9, h: 0.42, mass: 16, friction: 1.0,
  },
  guestG: {
    // seated on the bench along the side board; a hard knock and they let you hear it
    label: "Groom's side", hi: 'ladkewale', plural: "of the groom's side", kind: 'person', side: 'G',
    w: 0.46, h: 0.86, mass: 62, friction: 1.2, crack: 1.4,
  },
  guestB: {
    label: "Bride's side", hi: 'ladkiwale', plural: "of the bride's side", kind: 'person', side: 'B',
    w: 0.46, h: 0.86, mass: 60, friction: 1.2, crack: 1.4,
  },
  cyl: {
    label: 'Gas cylinder', hi: 'cylinder', plural: 'cylinders', kind: 'cyl',
    w: 0.32, h: 0.66, mass: 30, friction: 0.5, crack: 5.5, fragility: 0.08,
  },
  // Mumbai. Boxes share one shape and are told apart by how they are drawn (look).
  fish: {
    // a plastic crate of pomfret and bombil packed in crushed ice: wet, so it slides
    label: 'Fish crate', hi: 'machhi ki peti', plural: 'fish crates', kind: 'box', look: 'fish',
    w: 0.6, h: 0.32, mass: 24, friction: 0.32, crack: 3.2, fragility: 0.12,
  },
  mango: {
    label: 'Mango peti', hi: 'aam ki peti', plural: 'mango petis', kind: 'box', look: 'mango',
    w: 0.5, h: 0.26, mass: 11, friction: 0.8, crack: 2.0, fragility: 0.34,
  },
  trunk: {
    label: 'Steel trunk', hi: 'peti', plural: 'trunks', kind: 'box', look: 'trunk',
    w: 0.78, h: 0.4, mass: 30, friction: 0.42, crack: 5.0, fragility: 0.05,
  },
  sewing: {
    label: 'Sewing machine', hi: 'silai machine', plural: 'sewing machines', kind: 'box', look: 'sewing',
    w: 0.46, h: 0.38, mass: 17, friction: 0.7, crack: 2.4, fragility: 0.3,
  },
  pao: {
    // a stack of bakery trays, light and easy to knock out of shape
    label: 'Pao trays', hi: 'pao ki trey', plural: 'stacks of pao', kind: 'box', look: 'pao',
    w: 0.64, h: 0.24, mass: 6, friction: 0.62, crack: 1.5, fragility: 0.42,
  },
  dabba: {
    label: 'Dabba crate', hi: 'dabbe', plural: 'dabba crates', kind: 'box', look: 'dabba',
    w: 0.56, h: 0.34, mass: 15, friction: 0.72, crack: 2.6, fragility: 0.26,
  },
  cement: {
    label: 'Cement bag', hi: 'cement ki bori', plural: 'cement bags', kind: 'box', look: 'cement',
    w: 0.62, h: 0.17, mass: 50, friction: 0.58, crack: 6.5, fragility: 0.05,
  },
  board: {
    // a hoarding panel standing on its edge: tall, light for its size, and the wind finds it
    label: 'Sign board', hi: 'board', plural: 'sign boards', kind: 'box', look: 'board',
    w: 0.12, h: 1.55, mass: 16, friction: 0.75, crack: 3.0, fragility: 0.14, sail: 1,
  },
  murti: {
    // Ganpati coming home, draped for the road as every family does. He does not fall and he
    // does not break: a hard jolt brings a word from the family, and a slip stops everything.
    label: 'Ganpati murti', one: 'the murti', hi: 'Bappa', plural: 'murtis', row: 'murti, dakshina', chip: 'Bappa', say: 'the family speaks', kind: 'murti',
    w: 0.62, h: 1.22, mass: 42, friction: 1.1, crack: 1.6, sacred: true, angDamp: 2,
  },
  band: {
    // a bandwala in uniform, seated on the side bench; like any guest, a hard knock gets said out loud
    label: 'Bandwala', hi: 'band', plural: 'of the band', say: 'the band complains', kind: 'person', side: 'band',
    w: 0.46, h: 0.86, mass: 64, friction: 1.2, crack: 1.4,
  },
  tasha: {
    label: 'Tasha drum', hi: 'tasha', plural: 'tasha drums', kind: 'box', look: 'tasha',
    w: 0.5, h: 0.3, mass: 9, friction: 0.7, crack: 2.4, fragility: 0.3,
  },
  rice: {
    label: 'Relief sack', hi: 'chawal ki bori', plural: 'relief sacks', kind: 'box', look: 'rice',
    w: 0.6, h: 0.3, mass: 25, friction: 0.95, crack: 6, fragility: 0.04,
  },
  water: {
    label: 'Water crate', hi: 'paani ki bottle', plural: 'water crates', kind: 'box', look: 'water',
    w: 0.48, h: 0.3, mass: 18, friction: 0.6, crack: 3.6, fragility: 0.12,
  },
  medic: {
    label: 'Medicine box', hi: 'dawai', plural: 'medicine boxes', kind: 'box', look: 'medic',
    w: 0.44, h: 0.3, mass: 8, friction: 0.68, crack: 2.2, fragility: 0.3,
  },
};
