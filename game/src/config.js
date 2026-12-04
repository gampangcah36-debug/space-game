// Lumen Drift — tuning and the Veyl star system.
// Every number that shapes the game lives here, so balance can be read at a glance.

export const GAME_NAME = 'Lumen Drift';
export const SHIP_NAME = 'Kestrel';
export const SYSTEM_NAME = 'Veyl System';

// Canvas the game draws into (screenshots are taken at this size).
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// Ship flight model.
export const SHIP = {
  radius: 14,
  thrustAccel: 260,
  maxSpeed: 430,
  turnSpeed: 3.4,
  drag: 0.14,
  fuelMax: 100,
  fuelBurnPerSecond: 3.2,
  hullMax: 100,
  brakeAccel: 300,
};

// Survey rules.
export const SURVEY = {
  // Seconds of holding scan inside a body's survey ring to chart it.
  secondsToChart: 4,
  // How far outside a body's edge the scan still works.
  ringMargin: 230,
  // Credits for a plain ore asteroid scan.
  asteroidCredits: 10,
};

// Hazards and rescue.
export const HAZARD = {
  asteroidHitDamage: 8,
  planetHitDamage: 12,
  hitCooldownSeconds: 0.8,
  strandedRescueFuel: 40,
  strandedRescueCostFraction: 0.5,
};

// Docking at Veyl Gate station.
export const DOCK = {
  radius: 150,
  repairCostPerHull: 1,
  refuelSeconds: 1.5,
};

// Mission clock runs in real seconds while flying.
export const WIN_CHARTED_COUNT = 6;

// The six places worth reaching. Order is the suggested route; the player may
// visit them in any order, but the outer worlds pay more and cost more fuel.
export const BODIES = [
  {
    id: 'gate',
    name: 'Veyl Gate',
    kind: 'station',
    orbitRadius: 700,
    startAngle: 0.6,
    radius: 46,
    color: '#ffd166',
    glow: '#ff9f1c',
    surveyValue: 0,
    blurb: 'Home station. Dock (E) to refuel and repair.',
    anomaly: null,
  },
  {
    id: 'thessa',
    name: 'Thessa',
    kind: 'jungle',
    orbitRadius: 1200,
    startAngle: 2.4,
    radius: 64,
    color: '#2ec4b6',
    glow: '#7ef0c1',
    surveyValue: 120,
    blurb: 'Canopy world. Warm seas under a green haze.',
    anomaly: {
      title: 'Canopy Ruins',
      text: 'Stone terraces under the canopy — a first people lived here.',
      bonusCredits: 60,
      hint: 'Rich veins pinged on Brenn. Marking it.',
      markBodyId: 'brenn',
    },
  },
  {
    id: 'korvax',
    name: 'Korvax',
    kind: 'moon',
    orbitRadius: 1700,
    startAngle: 4.4,
    radius: 46,
    color: '#b8b8c0',
    glow: '#e8e8f0',
    surveyValue: 90,
    blurb: 'Cratered moon. Old impacts, older silence.',
    anomaly: {
      title: 'Derelict Lander',
      text: 'A lander from the first survey, tanks still half full.',
      bonusCredits: 40,
      bonusFuel: 25,
      hint: 'Salvaged 25 fuel from the wreck.',
      markBodyId: null,
    },
  },
  {
    id: 'ilya',
    name: 'Ilya',
    kind: 'ice',
    orbitRadius: 2300,
    startAngle: 1.1,
    radius: 58,
    color: '#a8d8ea',
    glow: '#dff3ff',
    surveyValue: 150,
    blurb: 'Ice world. Something warm moves under the shelf.',
    anomaly: {
      title: 'Ocean Vent',
      text: 'A vent in the ice breathes warm water into the dark.',
      bonusCredits: 80,
      hint: 'The vent points to a deep current — worth a fortune.',
      markBodyId: null,
    },
  },
  {
    id: 'brenn',
    name: 'Brenn',
    kind: 'lava',
    orbitRadius: 2900,
    startAngle: 3.5,
    radius: 62,
    color: '#ff6b35',
    glow: '#ffb347',
    surveyValue: 180,
    blurb: 'Lava world. Rivers of fire, veins of metal.',
    anomaly: {
      title: 'Magma Forge',
      text: 'Natural forges pour rare alloys into the crust.',
      bonusCredits: 100,
      hint: 'Forge alloys are the richest find so far.',
      markBodyId: null,
    },
  },
  {
    id: 'nadir',
    name: 'Nadir',
    kind: 'giant',
    orbitRadius: 3600,
    startAngle: 5.3,
    radius: 96,
    color: '#9b5de5',
    glow: '#c77dff',
    surveyValue: 220,
    blurb: 'Ringed giant. Its storm eye never sleeps.',
    anomaly: {
      title: 'Storm Eye',
      text: 'Inside the eye: calm air, and a sky full of hydrogen to scoop.',
      bonusCredits: 120,
      bonusFuel: 50,
      hint: 'Storm Eye mapped. Scoop fuel while you orbit Nadir.',
      markBodyId: null,
    },
  },
];

// Two drifting rock belts the route must cross.
export const ASTEROID_BELTS = [
  { orbitRadius: 1450, count: 26, speed: 0.012 },
  { orbitRadius: 2600, count: 34, speed: -0.009 },
];

// Score bands for the final rating.
export function ratingFor(credits, seconds) {
  if (credits >= 950 && seconds <= 420) return 'S';
  if (credits >= 800) return 'A';
  if (credits >= 600) return 'B';
  return 'C';
}
