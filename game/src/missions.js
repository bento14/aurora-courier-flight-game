// The three courier sorties: different goals, wind, light and ring courses.
// Every sortie ends the same way — thread every sky-ring, then land on
// Skyport runway 36 and roll to a stop with the parcels intact.
export const MISSIONS = [
  {
    id: "dawn-mail",
    name: "1 · Dawn Mail Run",
    palette: "dawn",
    brief: "Five gold rings over the coast at first light, then home to runway 36.",
    detail: "Gentle crosswind. Learn throttle, bank and the flare.",
    windKnots: 6, windFromDeg: 270, gust: 2, fuel: 100, parSeconds: 210,
    start: { x: -2600, z: -9800, alt: 1450, headingDeg: 24, speed: 118, throttle: 0.62 },
    rings: [
      { x: -1500, z: -6800, alt: 1250 },
      { x: 900, z: -4600, alt: 1050 },
      { x: 2600, z: -1900, alt: 900 },
      { x: 1500, z: 900, alt: 800 },
      { x: 0, z: -5200, alt: 700 },
    ],
  },
  {
    id: "canyon-parcel",
    name: "2 · Canyon Parcel",
    palette: "noon",
    brief: "Six low rings between the peaks. The valley wind does not care about your schedule.",
    detail: "Stronger gusts, tighter fuel, terrain that bites back.",
    windKnots: 14, windFromDeg: 310, gust: 7, fuel: 82, parSeconds: 260,
    start: { x: 5200, z: -11200, alt: 2100, headingDeg: 338, speed: 126, throttle: 0.68 },
    rings: [
      { x: 4200, z: -8200, alt: 1500 },
      { x: 1500, z: -6100, alt: 1100 },
      { x: -2600, z: -4300, alt: 950 },
      { x: -4800, z: -900, alt: 1150 },
      { x: -2200, z: 2600, alt: 1300 },
      { x: 0, z: -5600, alt: 720 },
    ],
  },
  {
    id: "aurora-night",
    name: "3 · Aurora Night Post",
    palette: "night",
    brief: "Six lit rings under the aurora. Trust the instruments; the runway lights will find you.",
    detail: "Dark terrain, bright beacons, a crosswind on final.",
    windKnots: 10, windFromDeg: 80, gust: 4, fuel: 90, parSeconds: 270,
    start: { x: -6400, z: -10400, alt: 1750, headingDeg: 38, speed: 122, throttle: 0.64 },
    rings: [
      { x: -4200, z: -7200, alt: 1400 },
      { x: -900, z: -5400, alt: 1150 },
      { x: 2400, z: -3300, alt: 1000 },
      { x: 3600, z: 200, alt: 900 },
      { x: 1400, z: 3000, alt: 850 },
      { x: 0, z: -5400, alt: 680 },
    ],
  },
];
