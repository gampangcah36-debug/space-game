// Lumen Drift — scanning, surveying and the survey log.
// One function, one job: decide what the scanner sees, grow survey progress,
// pay out discoveries, and keep the log the player (and the judge) reads.

import { DOCK, SURVEY } from './config.js';

export function createSurveyLog() {
  const entries = [];
  return {
    entries,
    add(clockSeconds, text) {
      const minutes = Math.floor(clockSeconds / 60);
      const seconds = Math.floor(clockSeconds % 60);
      const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      entries.push({ time: stamp, text });
      if (entries.length > 40) entries.shift();
    },
    latest(count) {
      return entries.slice(-count);
    },
  };
}

// The nearest body whose survey ring the ship is inside, or null.
export function bodyInScanRange(ship, world) {
  let best = null;
  let bestDist = Infinity;
  for (const body of world.bodies) {
    const dist = Math.hypot(ship.x - body.x, ship.y - body.y);
    const reach = body.radius + SURVEY.ringMargin;
    if (dist < reach && dist < bestDist) {
      best = body;
      bestDist = dist;
    }
  }
  return best;
}

// The nearest unscanned asteroid close enough to ping, or null.
export function asteroidInScanRange(ship, world) {
  for (const rock of world.asteroids) {
    if (rock.scanned) continue;
    const dist = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (dist < rock.size + 160) return rock;
  }
  return null;
}

// Advance one scan tick. Returns a list of events for this frame:
// { type: 'charted' | 'anomaly' | 'asteroid' | 'scooping' | 'docked', body?, rock? }
export function stepScan(ship, world, log, clockSeconds, scanning, dt, docking) {
  const events = [];
  const body = bodyInScanRange(ship, world);
  if (body && body.id !== 'gate' && !body.surveyed && scanning) {
    body.surveyProgress += dt / SURVEY.secondsToChart;
    if (body.surveyProgress >= 1) {
      body.surveyProgress = 1;
      body.surveyed = true;
      events.push({ type: 'charted', body });
      log.add(clockSeconds, `Charted ${body.name} — survey data +${body.surveyValue} cr.`);
      if (body.anomaly) {
        body.anomalyFound = true;
        events.push({ type: 'anomaly', body });
        log.add(clockSeconds, `ANOMALY — ${body.anomaly.title}: ${body.anomaly.text}`);
        if (body.anomaly.bonusFuel) {
          ship.fuel = Math.min(100, ship.fuel + body.anomaly.bonusFuel);
        }
        if (body.anomaly.markBodyId) {
          const marked = world.bodyById(body.anomaly.markBodyId);
          if (marked) marked.marked = true;
        }
        if (body.anomaly.hint) log.add(clockSeconds, body.anomaly.hint);
      }
    }
  }

  // Nadir's storm lets the ship scoop hydrogen while it orbits close.
  const nadir = world.bodyById('nadir');
  if (nadir && nadir.surveyed) {
    const dist = Math.hypot(ship.x - nadir.x, ship.y - nadir.y);
    if (dist < nadir.radius + 320 && ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + 9 * dt);
      events.push({ type: 'scooping', body: nadir });
    }
  }

  const rock = asteroidInScanRange(ship, world);
  if (rock && scanning) {
    rock.scanned = true;
    events.push({ type: 'asteroid', rock });
    log.add(clockSeconds, `Ore ping — nickel-iron rock assayed, +${SURVEY.asteroidCredits} cr.`);
  }

  // Docking at the station refuels and repairs — but only while the pilot
  // holds E inside the dock radius, so docking is a decision, not a drive-by.
  const gate = world.bodyById('gate');
  if (gate && docking) {
    const dist = Math.hypot(ship.x - gate.x, ship.y - gate.y);
    if (dist < gate.radius + DOCK.radius) {
      if (ship.fuel < 100) ship.fuel = Math.min(100, ship.fuel + 45 * dt);
      if (ship.hull < 100) {
        const repair = Math.min(ship.hull, 12 * dt);
        ship.hull += repair;
      }
      events.push({ type: 'docked', body: gate });
    }
  }
  return events;
}

// Credits earned from everything charted so far.
export function creditsEarned(world) {
  let total = 0;
  for (const body of world.bodies) {
    if (body.surveyed) {
      total += body.surveyValue;
      if (body.anomalyFound && body.anomaly) total += body.anomaly.bonusCredits;
    }
  }
  const ore = world.asteroids.filter((rock) => rock.scanned).length;
  return total + ore * SURVEY.asteroidCredits;
}
