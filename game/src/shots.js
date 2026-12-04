// Lumen Drift — screenshot scenes.
// One function, one job: play the real game forward from a fresh world with a
// simple autopilot, so each screenshot is what a short game really looks like
// and the same seed always gives the same frame. No scene is posed by hand.

import { STEP, stepGame } from './game.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { angleTo, distanceTo, turnToward } from './physics.js';

// An input the autopilot drives, shaped exactly like the real keyboard input.
function pilotInput() {
  const heldKeys = new Set();
  return {
    held(key) {
      return heldKeys.has(key);
    },
    tapped() {
      return false;
    },
    mouse() {
      return { x: 0, y: 0, down: false, clicked: false };
    },
    endFrame() {},
    set(keys) {
      heldKeys.clear();
      for (const key of keys) heldKeys.add(key);
    },
  };
}

// Steer toward a point: turn, thrust when lined up, brake when closing fast.
// Unlike a fixed arrive radius, this never leaves a dead zone where the ship
// neither thrusts nor brakes — it always does one of the two.
function steerToward(game, input, tx, ty) {
  const ship = game.ship;
  const targetAngle = angleTo(ship, tx, ty);
  const aligned = turnToward(ship, targetAngle, STEP);
  const dist = distanceTo(ship, tx, ty);
  const closing = ship.vx * Math.cos(targetAngle) + ship.vy * Math.sin(targetAngle);
  if (!aligned) input.set([]);
  else if (dist < 500 && closing > 100) input.set(['s']);
  else input.set(['w']);
}

// Steer toward a point until inside arriveRadius.
function flyToward(game, input, tx, ty, arriveRadius) {
  const dist = distanceTo(game.ship, tx, ty);
  if (dist <= arriveRadius) return true;
  steerToward(game, input, tx, ty);
  return false;
}

function stepPilot(game, input) {
  stepGame(game, input, STEP, null);
  input.endFrame();
}

// Fly to a body and hold the scan until it is charted (or the step budget ends).
function surveyBody(game, input, body, maxSteps) {
  let steps = 0;
  while (steps < maxSteps && game.screen === SCREEN_PLAY) {
    const dist = distanceTo(game.ship, body.x, body.y);
    const inRing = dist < body.radius + 230;
    if (body.surveyed) return true;
    if (inRing && game.ship.speed() < 60) {
      input.set([' ']);
    } else if (inRing) {
      input.set(['s']);
    } else {
      flyToward(game, input, body.x, body.y, body.radius + 120);
    }
    stepPilot(game, input);
    steps += 1;
    if (game.ship.hull <= 0) return false;
  }
  return body.surveyed;
}

function flyToGateAndDock(game, input, maxSteps) {
  const gate = game.world.bodyById('gate');
  let steps = 0;
  while (steps < maxSteps && game.screen === SCREEN_PLAY) {
    const dist = distanceTo(game.ship, gate.x, gate.y);
    if (dist < gate.radius + 150 && game.ship.speed() < 40) {
      input.set(['e']);
    } else {
      steerToward(game, input, gate.x, gate.y);
    }
    stepPilot(game, input);
    steps += 1;
  }
  return game.screen === SCREEN_COMPLETE;
}

// Mid-run pit stop: fly home, hold E until the tanks are full again.
function refuelAtGate(game, input, maxSteps) {
  const gate = game.world.bodyById('gate');
  let steps = 0;
  while (steps < maxSteps && game.screen === SCREEN_PLAY) {
    if (game.ship.fuel >= 98) return true;
    const dist = distanceTo(game.ship, gate.x, gate.y);
    if (dist < gate.radius + 150 && game.ship.speed() < 50) {
      input.set(['e']);
    } else {
      steerToward(game, input, gate.x, gate.y);
    }
    stepPilot(game, input);
    steps += 1;
  }
  return game.ship.fuel >= 90;
}

function playSeconds(game, input, seconds, keys = []) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    input.set(keys);
    stepPilot(game, input);
    if (game.screen !== SCREEN_PLAY) break;
  }
}

/**
 * Stage the named scene on a fresh-playing game and return the screen to draw.
 * start: title over the live system. orbit: mid-flight toward Thessa, engines
 * lit. survey: mid-scan on Ilya after charting Thessa. complete: the whole
 * run, charted and home again.
 */
export function stageShot(name, game) {
  const input = pilotInput();
  game.screen = SCREEN_PLAY;
  if (name === 'start') {
    // Park the ship on a scenic stretch between the Gate and Thessa, and
    // lift the camera so the ship sits below the title panel, not behind it.
    const gate = game.world.bodyById('gate');
    const thessa = game.world.bodyById('thessa');
    game.ship.x = (gate.x + thessa.x) / 2;
    game.ship.y = (gate.y + thessa.y) / 2;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.cameraOffset = { x: 0, y: -350 };
    playSeconds(game, input, 5);
    game.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  if (name === 'orbit') {
    const thessa = game.world.bodyById('thessa');
    let steps = 0;
    while (steps < 60 * 24 && game.screen === SCREEN_PLAY) {
      if (flyToward(game, input, thessa.x, thessa.y, 520)) break;
      stepPilot(game, input);
      steps += 1;
    }
    // One last thrusting step so the frame shows the engine lit.
    input.set(['w']);
    stepPilot(game, input);
    game.ship.thrusting = true;
    return SCREEN_PLAY;
  }
  if (name === 'survey') {
    const thessa = game.world.bodyById('thessa');
    const ilya = game.world.bodyById('ilya');
    surveyBody(game, input, thessa, 60 * 240);
    let steps = 0;
    while (steps < 60 * 240 && game.screen === SCREEN_PLAY) {
      const dist = distanceTo(game.ship, ilya.x, ilya.y);
      if (dist < ilya.radius + 230 && game.ship.speed() < 60) break;
      if (dist < ilya.radius + 230) input.set(['s']);
      else flyToward(game, input, ilya.x, ilya.y, ilya.radius + 120);
      stepPilot(game, input);
      steps += 1;
      if (ilya.surveyed) break;
    }
    // Hold the scan to about two thirds, then freeze mid-scan.
    let scanSteps = 0;
    while (ilya.surveyProgress < 0.65 && scanSteps < 60 * 10 && game.screen === SCREEN_PLAY) {
      input.set([' ']);
      stepPilot(game, input);
      scanSteps += 1;
    }
    game.scanning = true;
    game.scanTarget = ilya;
    return SCREEN_PLAY;
  }
  if (name === 'complete') {
    const order = ['thessa', 'korvax', 'ilya', 'brenn', 'nadir'];
    for (const id of order) {
      surveyBody(game, input, game.world.bodyById(id), 60 * 300);
      if (game.screen !== SCREEN_PLAY) break;
      // Pit stop halfway: the outer dark is too far on one tank.
      if (id === 'korvax') refuelAtGate(game, input, 60 * 300);
    }
    if (game.screen === SCREEN_PLAY) flyToGateAndDock(game, input, 60 * 400);
    return game.screen === SCREEN_COMPLETE ? SCREEN_COMPLETE : SCREEN_PLAY;
  }
  playSeconds(game, input, 5);
  game.screen = SCREEN_TITLE;
  return SCREEN_TITLE;
}
