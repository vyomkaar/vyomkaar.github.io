// Pappu's workshop: parts for the tempo, bought with what the jobs paid. Every part changes how
// the tempo drives, and every part has a price on the road as well as at the counter, so the
// right fit depends on the job. Parts for a city's roads go on sale when that city opens.
export const PARTS = [
  { id: 'rope', name: 'One more rope', hi: 'एक और रस्सी', price: 300,
    gives: 'One more rope on every job.', costs: 'Nothing on the road. A rope is a rope.' },
  { id: 'horn', name: 'Pressure horn', hi: 'प्रेशर हॉर्न', price: 450,
    gives: 'Trucks give way sooner, and a cow moves off for it instead of staring.', costs: 'Goats that are not tied panic at it.' },
  { id: 'springs', name: 'Leaf springs', hi: 'पत्ती कमानी', price: 700,
    gives: 'Softer over breakers and landings: the load feels less of each blow.', costs: 'The bed rolls and wallows more, so a tall stack sways.' },
  { id: 'drums', name: 'Bigger brake drums', hi: 'बड़े ब्रेक ड्रम', price: 900,
    gives: 'A third more stopping, and the pressure builds faster.', costs: '20 kg more to carry up every climb.' },
  { id: 'tarp', name: 'Tarpaulin', hi: 'तिरपाल', price: 500, city: 'mumbai',
    gives: 'Rain stays off the load: sacks and boxes keep their grip.', costs: 'It catches the wind on the sea link.' },
  { id: 'sand', name: 'Sand tyres', hi: 'रेत वाले टायर', price: 1200, city: 'jaisalmer',
    gives: 'Wide and soft: the tempo floats over sand instead of digging in.', costs: 'Slower on tar, and the steering wanders.' },
  { id: 'radiator', name: 'Big radiator', hi: 'बड़ा रेडिएटर', price: 1000, city: 'jaisalmer',
    gives: 'The engine runs cooler: the heat needle climbs slower.', costs: 'More weight up front, so the nose sits lower over dunes.' },
];

// what the fitted parts do, as numbers the physics reads
export function kitOf(fitted = {}) {
  const k = {};
  for (const p of PARTS) if (fitted[p.id]) k[p.id] = true;
  return k;
}
