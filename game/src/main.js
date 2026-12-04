// Lumen Drift — entry point: canvas, loop, screens and shot mode.
// One function, one job: own the browser side (loop, input wiring, screen
// changes) and let game.js own the rules and render.js own the pixels.

import { createAudio } from './audio.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createGame, resetGame, stepGame } from './game.js';
import { createInput } from './input.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : Math.floor(Math.random() * 2147483647);

const input = createInput(canvas);
const audio = createAudio();
let game = createGame(seed);
let lastTime = performance.now();

function screenToWorld(mx, my) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (mx - rect.left) * scaleX,
    y: (my - rect.top) * scaleY,
  };
}

function pickBodyAt(screenX, screenY) {
  // Minimap first: it sits top-right.
  const mapX = VIEW_WIDTH - 118;
  const mapY = 158;
  const mapR = 100;
  if (Math.hypot(screenX - mapX, screenY - mapY) <= mapR) {
    const scale = mapR / 3900;
    const wx = (screenX - mapX) / scale;
    const wy = (screenY - mapY) / scale;
    let best = null;
    let bestDist = Infinity;
    for (const body of game.world.bodies) {
      const dist = Math.hypot(body.x - wx, body.y - wy);
      if (dist < bestDist) {
        best = body;
        bestDist = dist;
      }
    }
    return bestDist < 320 ? best : null;
  }
  // Then the main view: convert the click back through the camera.
  const zoom = 0.62;
  const wx = game.ship.x + (screenX - VIEW_WIDTH / 2) / zoom;
  const wy = game.ship.y + (screenY - VIEW_HEIGHT / 2) / zoom;
  let best = null;
  let bestDist = Infinity;
  for (const body of game.world.bodies) {
    const dist = Math.hypot(body.x - wx, body.y - wy);
    if (dist < body.radius + 60 && dist < bestDist) {
      best = body;
      bestDist = dist;
    }
  }
  return best;
}

function handleClick() {
  const mouse = input.mouse();
  if (!mouse.clicked) return;
  const point = screenToWorld(mouse.x, mouse.y);
  if (game.screen === SCREEN_TITLE) {
    game = resetGame(game, Math.floor(Math.random() * 2147483647));
    game.screen = SCREEN_PLAY;
    audio.unlock();
    return;
  }
  if (game.screen === SCREEN_PLAY) {
    const body = pickBodyAt(point.x, point.y);
    if (body) {
      game.navTarget = body.id;
      game.log.add(game.clock, `Nav beacon set — ${body.name}.`);
    }
  }
}

function handleKeys() {
  if (input.tapped('Enter') && game.screen === SCREEN_TITLE) {
    game = resetGame(game, Math.floor(Math.random() * 2147483647));
    game.screen = SCREEN_PLAY;
    audio.unlock();
  }
  if ((input.tapped('r') || input.tapped('R')) && (game.screen === SCREEN_OVER || game.screen === SCREEN_COMPLETE)) {
    game = resetGame(game, Math.floor(Math.random() * 2147483647));
    game.screen = SCREEN_PLAY;
  }
  if (input.tapped('p') || input.tapped('P')) {
    if (game.screen === SCREEN_PLAY) game.paused = !game.paused;
  }
  if (input.tapped('m') || input.tapped('M')) {
    game.muted = audio.toggleMute();
  }
  if (input.tapped('e') || input.tapped('E')) audio.unlock();
  if (input.tapped(' ') || input.held('w') || input.held('a')) audio.unlock();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleKeys();
  handleClick();
  stepGame(game, input, dt, audio);
  drawGame(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotName) {
  // Shot mode: stage the scene synchronously, then hold the frame still so a
  // screenshot is the staged moment, not a later drift.
  const staged = stageShot(shotName, game);
  game.screen = staged;
  game.shotFrozen = true;
  drawGame(ctx, game);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
