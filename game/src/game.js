// Lumen Drift — the game itself: state and one frame of play.
// One function, one job each: createGame builds a fresh run, stepGame advances
// it by dt from an input. Drawing lives in render.js, sound in audio.js.

import { DOCK, HAZARD, SHIP, WIN_CHARTED_COUNT, ratingFor } from './config.js';
import { createShip, collideCircle, stepShip } from './physics.js';
import { bodyInScanRange, createSurveyLog, creditsEarned, stepScan } from './scan.js';
import { createWorld } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;

export function createGame(seed, best = 0) {
  const world = createWorld(seed);
  const gate = world.bodyById('gate');
  const ship = createShip(
    gate.x + gate.radius + 120,
    gate.y,
    Math.atan2(-gate.y, -gate.x),
  );
  const game = {
    seed,
    world,
    ship,
    log: createSurveyLog(),
    credits: 0,
    creditPenalty: 0,
    clock: 0,
    screen: SCREEN_TITLE,
    paused: false,
    navTarget: null,
    banner: null,
    particles: [],
    shake: 0,
    stranded: false,
    strandedTimer: 0,
    docked: false,
    scanning: false,
    scanTarget: null,
    best,
    rating: null,
    muted: false,
    shotFrozen: false,
  };
  game.log.add(0, `Survey ship ${'Kestrel'} launched from Veyl Gate.`);
  game.log.add(0, `Chart ${WIN_CHARTED_COUNT} worlds. Mind your fuel — the outer dark is far.`);
  return game;
}

function showBanner(game, text, sub) {
  game.banner = { text, sub: sub || '', until: game.world.time + 3.2 };
}

function spawnExhaust(game) {
  const ship = game.ship;
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  for (let i = 0; i < 2; i += 1) {
    game.particles.push({
      x: backX + (Math.random() - 0.5) * 8,
      y: backY + (Math.random() - 0.5) * 8,
      vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      life: 0.5,
      maxLife: 0.5,
      size: 2.5 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#ff9f1c' : '#ffd166',
    });
  }
}

export function stepGame(game, input, dt, audio) {
  if (game.screen !== SCREEN_PLAY || game.paused) return;
  const ship = game.ship;
  const world = game.world;

  game.clock += dt;
  world.update(dt);
  stepShip(ship, input, dt);

  if (ship.thrusting) {
    spawnExhaust(game);
    if (audio) audio.setThrust(true);
  } else if (audio) {
    audio.setThrust(false);
  }

  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - 30 * dt);

  // Collisions: rocks bite, worlds bite harder.
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    if (dx * dx + dy * dy > 90000) continue;
    if (collideCircle(ship, rock.x, rock.y, rock.size, HAZARD.asteroidHitDamage, () => {
      game.shake = 9;
      game.log.add(game.clock, 'Hull impact — asteroid strike.');
      if (audio) audio.hitAlert();
    })) break;
  }
  for (const body of world.bodies) {
    collideCircle(ship, body.x, body.y, body.radius, HAZARD.planetHitDamage, () => {
      game.shake = 12;
      game.log.add(game.clock, `Hull impact — grazed ${body.name}.`);
      if (audio) audio.hitAlert();
    });
  }

  // Scanning and docking.
  const scanning = input.held(' ') || input.held('Spacebar');
  game.scanTarget = bodyInScanRange(ship, world);
  game.scanning = scanning && game.scanTarget !== null && game.scanTarget.id !== 'gate';
  const docking = input.held('e');
  const events = stepScan(ship, world, game.log, game.clock, game.scanning, dt, docking);
  const wasDocked = game.docked;
  game.docked = events.some((event) => event.type === 'docked');
  if (game.docked && !wasDocked && audio) audio.dockChime();
  for (const event of events) {
    if (event.type === 'charted') {
      showBanner(game, `WORLD CHARTED — ${event.body.name.toUpperCase()}`, `Survey data +${event.body.surveyValue} credits`);
      if (audio) audio.discoveryChime();
    } else if (event.type === 'anomaly') {
      showBanner(game, `ANOMALY DETECTED — ${event.body.anomaly.title.toUpperCase()}`, event.body.anomaly.hint || '');
      if (audio) audio.discoveryChime();
    } else if (event.type === 'asteroid' && audio) {
      audio.scanPing(0.4);
    }
  }
  if (game.scanning && audio && Math.random() < dt * 2) audio.scanPing(0.5);

  game.credits = Math.max(0, creditsEarned(world) - game.creditPenalty);

  // Out of fuel and barely moving: the rescue tug comes, at a price.
  if (ship.fuel <= 0 && ship.speed() < 6 && !game.stranded) {
    game.stranded = true;
    game.strandedTimer = 2;
    game.log.add(game.clock, 'Out of fuel — drifting. Rescue tug dispatched.');
  }
  if (game.stranded) {
    game.strandedTimer -= dt;
    if (game.strandedTimer <= 0) {
      const cost = Math.floor(game.credits * HAZARD.strandedRescueCostFraction);
      game.creditPenalty += cost;
      ship.fuel = HAZARD.strandedRescueFuel;
      ship.vx = 0;
      ship.vy = 0;
      game.stranded = false;
      game.log.add(game.clock, `Rescue tug refuelled the Kestrel — ${cost} cr salvage fee.`);
    }
  }

  // Win: every world charted, then back home to the Gate.
  if (world.chartedCount() >= world.chartedTotal() && game.docked) {
    game.screen = SCREEN_COMPLETE;
    game.rating = ratingFor(game.credits, game.clock);
    game.best = Math.max(game.best, game.credits);
    if (audio) {
      audio.setThrust(false);
      audio.winFanfare();
    }
  }

  // Lose: the hull gives out.
  if (ship.hull <= 0) {
    game.screen = SCREEN_OVER;
    game.best = Math.max(game.best, game.credits);
    if (audio) audio.setThrust(false);
  }
}

export function resetGame(game, seed) {
  const fresh = createGame(seed, game.best);
  fresh.muted = game.muted;
  return fresh;
}

export { STEP };
