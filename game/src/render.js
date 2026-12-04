// Lumen Drift — everything the player sees.
// One function, one job per draw call: the starfield, each kind of world, the
// ship, the scan, the HUD, the log and the screens. Nothing here changes state.

import { SHIP_NAME, SYSTEM_NAME, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const ZOOM = 0.62;
const TWO_PI = Math.PI * 2;

function worldToScreen(camera, wx, wy) {
  return {
    x: (wx - camera.x) * ZOOM + VIEW_WIDTH / 2,
    y: (wy - camera.y) * ZOOM + VIEW_HEIGHT / 2,
  };
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawStarfield(ctx, game, camera) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (const nebula of game.world.nebulae) {
    const pos = worldToScreen(camera, nebula.x, nebula.y);
    const radius = nebula.radius * ZOOM;
    const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius);
    gradient.addColorStop(0, `${nebula.color}88`);
    gradient.addColorStop(1, `${nebula.color}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, TWO_PI);
    ctx.fill();
  }
  for (const star of game.world.stars) {
    const parallax = 1 - star.layer * 0.22;
    const pos = worldToScreen(camera, star.x * parallax, star.y * parallax);
    if (pos.x < -4 || pos.x > VIEW_WIDTH + 4 || pos.y < -4 || pos.y > VIEW_HEIGHT + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(game.world.time * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, star.size, 0, TWO_PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawOrbitRings(ctx, game, camera) {
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.13)';
  ctx.lineWidth = 1;
  for (const body of game.world.bodies) {
    const centre = worldToScreen(camera, 0, 0);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, body.orbitRadius * ZOOM, 0, TWO_PI);
    ctx.stroke();
  }
}

function drawPlanet(ctx, game, camera, body) {
  const pos = worldToScreen(camera, body.x, body.y);
  const radius = body.radius * ZOOM;
  if (pos.x < -radius - 80 || pos.x > VIEW_WIDTH + radius + 80 || pos.y < -radius - 80 || pos.y > VIEW_HEIGHT + radius + 80) {
    return;
  }
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(pos.x, pos.y, radius * 0.8, pos.x, pos.y, radius * 1.7);
  halo.addColorStop(0, `${body.glow}44`);
  halo.addColorStop(1, `${body.glow}00`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 1.7, 0, TWO_PI);
  ctx.fill();

  if (body.kind === 'giant') {
    ctx.strokeStyle = '#d9b380';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, radius * 1.9, radius * 0.42, -0.35, 0, TWO_PI);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const surface = ctx.createRadialGradient(
    pos.x - radius * 0.35, pos.y - radius * 0.4, radius * 0.1,
    pos.x, pos.y, radius,
  );
  surface.addColorStop(0, body.glow);
  surface.addColorStop(0.55, body.color);
  surface.addColorStop(1, '#0a0d18');
  ctx.fillStyle = surface;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TWO_PI);
  ctx.fill();

  // Surface detail: bands for banded worlds, craters for rocky ones.
  ctx.save();
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TWO_PI);
  ctx.clip();
  for (const band of body.bands) {
    ctx.globalAlpha = band.alpha;
    ctx.fillStyle = body.kind === 'lava' ? '#ffd166' : '#ffffff';
    ctx.fillRect(pos.x - radius, pos.y + band.y - band.thickness / 2, radius * 2, band.thickness);
  }
  ctx.globalAlpha = 1;
  for (const crater of body.craters) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.arc(pos.x + crater.x * ZOOM, pos.y + crater.y * ZOOM, crater.r * ZOOM, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pos.x + crater.x * ZOOM, pos.y + crater.y * ZOOM, crater.r * ZOOM, Math.PI, Math.PI * 1.7);
    ctx.stroke();
  }
  if (body.kind === 'giant') {
    ctx.fillStyle = '#e07a5f';
    ctx.beginPath();
    ctx.ellipse(pos.x + radius * 0.3, pos.y + radius * 0.25, radius * 0.3, radius * 0.16, 0, 0, TWO_PI);
    ctx.fill();
  }
  if (body.kind === 'ice') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pos.x - radius * 0.7, pos.y + radius * 0.2);
    ctx.lineTo(pos.x - radius * 0.1, pos.y - radius * 0.3);
    ctx.lineTo(pos.x + radius * 0.5, pos.y + radius * 0.1);
    ctx.stroke();
  }
  ctx.restore();

  // Survey ring while the player scans here.
  if (game.scanTarget === body && game.scanning) {
    ctx.strokeStyle = '#4cc9f0';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (body.radius + 230) * ZOOM, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius + 10, -Math.PI / 2, -Math.PI / 2 + body.surveyProgress * TWO_PI);
    ctx.stroke();
  }

  // Marker on the next suggested world.
  if (body.marked && !body.surveyed) {
    const pulse = 1 + 0.15 * Math.sin(game.world.time * 4);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (radius + 16) * pulse, 0, TWO_PI);
    ctx.stroke();
  }

  // Name and survey state.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(body.name.toUpperCase(), pos.x, pos.y - radius - 10);
  ctx.font = '11px system-ui, sans-serif';
  if (body.surveyed) {
    ctx.fillStyle = '#7ef0c1';
    ctx.fillText('CHARTED ✓', pos.x, pos.y + radius + 16);
  } else if (game.scanTarget === body && game.scanning) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`SCANNING ${Math.floor(body.surveyProgress * 100)}%`, pos.x, pos.y + radius + 16);
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText('UNCHARTED', pos.x, pos.y + radius + 16);
  }
}

function drawStation(ctx, game, camera, body) {
  const pos = worldToScreen(camera, body.x, body.y);
  const radius = body.radius * ZOOM;
  const spin = game.world.time * 0.25;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(spin);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TWO_PI);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * radius * 0.4, Math.sin(angle) * radius * 0.4);
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#1b2a4a';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 0.42, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = Math.sin(game.world.time * 3) > 0 ? '#ff5964' : '#7a1f26';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - radius * 0.6, 3, 0, TWO_PI);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(body.name.toUpperCase(), pos.x, pos.y - radius - 10);
  ctx.font = '11px system-ui, sans-serif';
  if (game.docked) {
    ctx.fillStyle = '#7ef0c1';
    ctx.fillText('DOCKED — REFUELING', pos.x, pos.y + radius + 16);
  } else if (Math.hypot(game.ship.x - body.x, game.ship.y - body.y) < body.radius + 150) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText('HOLD E TO DOCK', pos.x, pos.y + radius + 16);
  } else {
    ctx.fillStyle = '#ffd166';
    ctx.fillText('DOCK (E) TO REFUEL', pos.x, pos.y + radius + 16);
  }
}

function drawAsteroids(ctx, game, camera) {
  for (const rock of game.world.asteroids) {
    const pos = worldToScreen(camera, rock.x, rock.y);
    const size = rock.size * ZOOM;
    if (pos.x < -40 || pos.x > VIEW_WIDTH + 40 || pos.y < -40 || pos.y > VIEW_HEIGHT + 40) continue;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(rock.rotation);
    ctx.fillStyle = rock.scanned ? '#6b7c93' : '#8a8f9e';
    ctx.beginPath();
    for (let i = 0; i < rock.points.length; i += 1) {
      const angle = (i / rock.points.length) * TWO_PI;
      const r = size * rock.points[i];
      if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, game, camera) {
  const ship = game.ship;
  const pos = worldToScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (ship.thrusting) {
    const flicker = 16 + Math.random() * 14;
    const flame = ctx.createLinearGradient(0, 0, -flicker - 14, 0);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, '#ff9f1c');
    flame.addColorStop(1, 'rgba(255, 89, 100, 0)');
    ctx.fillStyle = flame;
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-flicker - 14, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ship.angle);
  }
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-14, -5);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-14, 5);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#ff9f1c';
  ctx.fillRect(-12, -8, 5, 3);
  ctx.fillRect(-12, 5, 5, 3);
  ctx.restore();

  // Exhaust particles.
  for (const particle of game.particles) {
    const ppos = worldToScreen(camera, particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(ppos.x, ppos.y, particle.size * ZOOM, 0, TWO_PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNavLine(ctx, game, camera) {
  if (!game.navTarget) return;
  const target = game.world.bodyById(game.navTarget);
  if (!target) return;
  const from = worldToScreen(camera, game.ship.x, game.ship.y);
  const to = worldToScreen(camera, target.x, target.y);
  ctx.strokeStyle = 'rgba(76, 201, 240, 0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const dist = Math.hypot(game.ship.x - target.x, game.ship.y - target.y);
  ctx.fillStyle = '#4cc9f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${target.name} — ${Math.round(dist)}u`, (from.x + to.x) / 2 + 8, (from.y + to.y) / 2);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LUMEN DRIFT', 16, 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText(`${SYSTEM_NAME} · Survey ship ${SHIP_NAME}`, 16, 37);
  const charted = game.world.chartedCount();
  const total = game.world.chartedTotal();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px system-ui, sans-serif';
  const objective = game.screen === SCREEN_COMPLETE
    ? 'MISSION COMPLETE — SYSTEM CHARTED'
    : charted >= total
      ? 'ALL WORLDS CHARTED — RETURN TO VEYL GATE'
      : `CHART ${total} WORLDS · ${charted}/${total} CHARTED`;
  ctx.fillText(objective, VIEW_WIDTH / 2, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`T+ ${formatClock(game.clock)}`, VIEW_WIDTH / 2, 37);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7ef0c1';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`◈ ${game.credits} cr`, VIEW_WIDTH - 16, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`BEST ${game.best} cr`, VIEW_WIDTH - 16, 37);
}

function drawFuelHullBars(ctx, game) {
  const x = 16;
  const y = VIEW_HEIGHT - 64;
  const width = 230;
  drawBar(ctx, x, y, width, 13, game.ship.fuel / 100, '#ffb347', 'FUEL');
  drawBar(ctx, x, y + 22, width, 13, game.ship.hull / 100, game.ship.hull > 30 ? '#7ef0c1' : '#ff5964', 'HULL');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('W/↑ thrust · A/D steer · S brake · SPACE scan · E dock · click a world to navigate', x, y + 48);
}

function drawBar(ctx, x, y, width, height, fraction, color, label) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + height - 3);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(fraction * 100)}%`, x + width - 4, y + height - 3);
}

function drawMinimap(ctx, game) {
  const cx = VIEW_WIDTH - 118;
  const cy = 150;
  const radius = 88;
  const scale = radius / 3900;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.clip();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, TWO_PI);
  ctx.fill();
  for (const body of game.world.bodies) {
    const bx = cx + body.x * scale;
    const by = cy + body.y * scale;
    ctx.fillStyle = body.surveyed ? '#7ef0c1' : body.color;
    ctx.beginPath();
    ctx.arc(bx, by, body.id === 'gate' ? 4 : 5, 0, TWO_PI);
    ctx.fill();
    if (body.marked && !body.surveyed) {
      ctx.strokeStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(bx, by, 8 + 2 * Math.sin(game.world.time * 4), 0, TWO_PI);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  const sx = cx + game.ship.x * scale;
  const sy = cy + game.ship.y * scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SYSTEM MAP', cx, cy + radius + 24);
}

function drawLogPanel(ctx, game) {
  const x = VIEW_WIDTH - 306;
  const y = 276;
  const width = 290;
  const height = 296;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = '#4cc9f0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', x + 12, y + 20);
  ctx.font = '12px system-ui, sans-serif';
  const entries = game.log.latest(7);
  let lineY = y + 44;
  for (const entry of entries) {
    ctx.fillStyle = '#4cc9f0';
    ctx.fillText(entry.time, x + 12, lineY);
    ctx.fillStyle = '#ffffff';
    const lines = wrapText(ctx, entry.text, width - 66);
    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, x + 58, lineY);
      lineY += 15;
    }
    lineY += 4;
    if (lineY > y + height - 12) break;
  }
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillText('No findings yet. Fly to a world', x + 12, lineY);
    ctx.fillText('and hold SPACE to scan it.', x + 12, lineY + 15);
  }
}

function drawBanner(ctx, game) {
  if (!game.banner || game.world.time > game.banner.until) return;
  const alpha = Math.min(1, (game.banner.until - game.world.time) / 0.8);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(game.banner.text, VIEW_WIDTH / 2, 92);
  if (game.banner.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, VIEW_WIDTH / 2, 116);
  }
  ctx.globalAlpha = 1;
}

function drawCenterPanel(ctx, title, lines, hint) {
  ctx.fillStyle = 'rgba(3, 5, 14, 0.5)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const panelWidth = 640;
  const panelHeight = 150 + lines.length * 30;
  const x = (VIEW_WIDTH - panelWidth) / 2;
  const y = (VIEW_HEIGHT - panelHeight) / 2;
  ctx.fillStyle = '#060a1a';
  ctx.fillRect(x, y, panelWidth, panelHeight);
  ctx.strokeStyle = '#4cc9f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, panelWidth, panelHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW_WIDTH / 2, y + 62);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  let lineY = y + 100;
  for (const line of lines) {
    ctx.fillText(line, VIEW_WIDTH / 2, lineY);
    lineY += 30;
  }
  if (hint) {
    ctx.fillStyle = '#4cc9f0';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(hint, VIEW_WIDTH / 2, y + panelHeight - 22);
  }
}

export function formatClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function drawGame(ctx, game) {
  const offset = game.cameraOffset || { x: 0, y: 0 };
  const camera = { x: game.ship.x + offset.x, y: game.ship.y + offset.y };
  if (game.shake > 0) {
    camera.x += (Math.random() - 0.5) * game.shake;
    camera.y += (Math.random() - 0.5) * game.shake;
  }
  drawStarfield(ctx, game, camera);
  drawOrbitRings(ctx, game, camera);
  for (const body of game.world.bodies) {
    if (body.kind === 'station') drawStation(ctx, game, camera, body);
    else drawPlanet(ctx, game, camera, body);
  }
  drawAsteroids(ctx, game, camera);
  drawNavLine(ctx, game, camera);
  drawShip(ctx, game, camera);
  if (game.screen === SCREEN_PLAY) {
    drawTopBar(ctx, game);
    drawFuelHullBars(ctx, game);
    drawMinimap(ctx, game);
    drawLogPanel(ctx, game);
    drawBanner(ctx, game);
    if (game.stranded) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5964';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('OUT OF FUEL — DRIFTING', VIEW_WIDTH / 2, 150);
      ctx.fillStyle = '#ffffff';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Rescue tug is on its way…', VIEW_WIDTH / 2, 174);
    }
    if (game.paused) {
      drawCenterPanel(ctx, 'PAUSED', ['Take a breath, pilot. The system waits.'], 'Press P to keep flying');
    }
  } else if (game.screen === SCREEN_TITLE) {
    drawTopBar(ctx, game);
    drawCenterPanel(
      ctx,
      'LUMEN DRIFT',
      [
        `Chart the ${SYSTEM_NAME} in the survey ship ${SHIP_NAME}.`,
        'Fly to five worlds, hold SPACE to scan them, mind your fuel.',
        'W/↑ thrust · A/D steer · S brake · SPACE scan · E dock · click a world to navigate',
        'Anomalies pay extra. Asteroids bite. Nadir lets you scoop fuel.',
      ],
      game.best > 0 ? `Best run: ${game.best} cr — click or press Enter to launch` : 'Click or press Enter to launch',
    );
  } else if (game.screen === SCREEN_COMPLETE) {
    drawTopBar(ctx, game);
    drawCenterPanel(
      ctx,
      'SYSTEM CHARTED',
      [
        `All five worlds surveyed in ${formatClock(game.clock)}.`,
        `Survey data: ${game.credits} credits  ·  Rating: ${game.rating}`,
        `Hull ${Math.round(game.ship.hull)}% · Fuel ${Math.round(game.ship.fuel)}% remaining`,
      ],
      'Press R to fly the system again',
    );
  } else if (game.screen === SCREEN_OVER) {
    drawTopBar(ctx, game);
    drawCenterPanel(
      ctx,
      'SIGNAL LOST',
      [
        'The Kestrel broke apart. The system keeps its secrets — for now.',
        `You charted ${game.world.chartedCount()} of ${game.world.chartedTotal()} worlds and earned ${game.credits} credits.`,
      ],
      'Press R to fly again',
    );
  }
}
