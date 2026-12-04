// Lumen Drift — the ship's flight model.
// One function, one job: thrust, drift, braking, fuel and collisions. It knows
// nothing about drawing or about what a planet means, only where things are.

import { HAZARD, SHIP } from './config.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createShip(x, y, angle) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    braking: false,
    hitCooldown: 0,
    speed() {
      return Math.hypot(this.vx, this.vy);
    },
  };
}

export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  ship.braking = false;
  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;

  const left = input.held('a') || input.held('ArrowLeft');
  const right = input.held('d') || input.held('ArrowRight');
  if (left) ship.angle -= SHIP.turnSpeed * dt;
  if (right) ship.angle += SHIP.turnSpeed * dt;

  const thrust = input.held('w') || input.held('ArrowUp');
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
    ship.thrusting = true;
  }
  if (input.held('s') || input.held('ArrowDown')) {
    const speed = ship.speed();
    if (speed > 1) {
      const brake = Math.min(speed, SHIP.brakeAccel * dt);
      ship.vx -= (ship.vx / speed) * brake;
      ship.vy -= (ship.vy / speed) * brake;
      ship.braking = true;
    }
  }

  // Gentle drag keeps drift readable instead of endless.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = ship.speed();
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

// Bounce off a round obstacle and take hull damage, at most once per cooldown.
export function collideCircle(ship, cx, cy, radius, damage, onHit) {
  const dist = distance(ship.x, ship.y, cx, cy);
  const minDist = radius + SHIP.radius;
  if (dist >= minDist || dist === 0) return false;
  const nx = (ship.x - cx) / dist;
  const ny = (ship.y - cy) / dist;
  ship.x = cx + nx * minDist;
  ship.y = cy + ny * minDist;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.7 * into * nx;
    ship.vy -= 1.7 * into * ny;
  }
  if (ship.hitCooldown <= 0) {
    ship.hull = Math.max(0, ship.hull - damage);
    ship.hitCooldown = HAZARD.hitCooldownSeconds;
    if (onHit) onHit();
    return true;
  }
  return false;
}

export function angleTo(ship, tx, ty) {
  return Math.atan2(ty - ship.y, tx - ship.x);
}

export function turnToward(ship, targetAngle, dt) {
  const diff = angleDifference(ship.angle, targetAngle);
  const step = SHIP.turnSpeed * dt;
  if (Math.abs(diff) <= step) {
    ship.angle = targetAngle;
    return Math.abs(diff) < 0.15;
  }
  ship.angle += Math.sign(diff) * step;
  return false;
}

export function distanceTo(ship, tx, ty) {
  return distance(ship.x, ship.y, tx, ty);
}
