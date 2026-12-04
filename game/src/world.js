// Lumen Drift — the Veyl star system.
// One function, one job: build the system from the config and a seed, keep the
// planets on their slow orbits, and remember what the player has charted.

import { ASTEROID_BELTS, BODIES } from './config.js';
import { makeRandom } from './random.js';

const TWO_PI = Math.PI * 2;

function buildBody(def, random) {
  const craters = [];
  if (def.kind === 'moon' || def.kind === 'ice') {
    const count = def.kind === 'moon' ? 14 : 8;
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * TWO_PI;
      const dist = random.range(0.15, 0.8) * def.radius;
      craters.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        r: random.range(3, 10),
      });
    }
  }
  const bands = [];
  if (def.kind === 'giant' || def.kind === 'lava' || def.kind === 'jungle') {
    const count = def.kind === 'giant' ? 7 : 4;
    for (let i = 0; i < count; i += 1) {
      bands.push({
        y: random.range(-0.8, 0.8) * def.radius,
        thickness: random.range(5, 14),
        alpha: random.range(0.12, 0.35),
      });
    }
  }
  return {
    ...def,
    angle: def.startAngle,
    orbitSpeed: 0.008 / Math.sqrt(def.orbitRadius / 1000),
    x: Math.cos(def.startAngle) * def.orbitRadius,
    y: Math.sin(def.startAngle) * def.orbitRadius,
    surveyed: false,
    surveyProgress: 0,
    anomalyFound: false,
    marked: false,
    craters,
    bands,
  };
}

function buildAsteroid(belt, random) {
  const angle = random.next() * TWO_PI;
  const radius = belt.orbitRadius + random.range(-160, 160);
  const points = [];
  const vertices = random.int(6, 9);
  for (let i = 0; i < vertices; i += 1) {
    points.push(random.range(0.65, 1.25));
  }
  return {
    angle,
    orbitRadius: radius,
    orbitSpeed: belt.speed * random.range(0.8, 1.2),
    size: random.range(8, 20),
    rotation: random.next() * TWO_PI,
    spin: random.range(-0.4, 0.4),
    points,
    scanned: false,
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

export function createWorld(seed) {
  const random = makeRandom(seed);
  const bodies = BODIES.map((def) => buildBody(def, random));
  const asteroids = [];
  for (const belt of ASTEROID_BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      asteroids.push(buildAsteroid(belt, random));
    }
  }
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [170, 110, 60][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random.range(-5200, 5200),
        y: random.range(-5200, 5200),
        size: random.range(0.8, 2.0 + layer * 0.8),
        twinkle: random.range(0, TWO_PI),
        layer,
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#1b2a6b', '#4a1b6b', '#0b4a5a', '#5a1b2e'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random.range(-4200, 4200),
      y: random.range(-4200, 4200),
      radius: random.range(900, 1700),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return {
    seed,
    bodies,
    asteroids,
    stars,
    nebulae,
    time: 0,
    chartedCount() {
      return bodies.filter((body) => body.id !== 'gate' && body.surveyed).length;
    },
    chartedTotal() {
      return bodies.filter((body) => body.id !== 'gate').length;
    },
    bodyById(id) {
      return bodies.find((body) => body.id === id);
    },
    update(dt) {
      this.time += dt;
      for (const body of bodies) {
        body.angle += body.orbitSpeed * dt;
        body.x = Math.cos(body.angle) * body.orbitRadius;
        body.y = Math.sin(body.angle) * body.orbitRadius;
      }
      for (const rock of asteroids) {
        rock.angle += rock.orbitSpeed * dt;
        rock.rotation += rock.spin * dt;
        rock.x = Math.cos(rock.angle) * rock.orbitRadius;
        rock.y = Math.sin(rock.angle) * rock.orbitRadius;
      }
    },
  };
}
