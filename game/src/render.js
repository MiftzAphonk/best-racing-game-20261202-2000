// Aurora Ridge GP — everything the player sees: the night circuit, the cars,
// the HUD and the screens. The world itself is painted once to an offscreen
// canvas; each frame draws that, then the moving pieces, then the interface.

import { KMH_PER_PX, RACE, WORLD } from './config.js';
import { formatTime, ordinal, playerPosition } from './race.js';

// ---- particles (dust, smoke, sparks) -------------------------------------
const particles = [];

export function spawnDust(x, y, n = 1) {
  for (let i = 0; i < n; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      life: 0.5 + Math.random() * 0.4,
      max: 0.9,
      size: 5 + Math.random() * 7,
      color: '190,170,140',
    });
  }
}

export function spawnSmoke(x, y, n = 1) {
  for (let i = 0; i < n; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 25,
      vy: (Math.random() - 0.5) * 25,
      life: 0.6 + Math.random() * 0.5,
      max: 1.1,
      size: 6 + Math.random() * 9,
      color: '220,225,235',
    });
  }
}

export function spawnSparks(x, y, n = 6) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 220;
    particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.25 + Math.random() * 0.25,
      max: 0.5,
      size: 2 + Math.random() * 2,
      color: '255,200,80',
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ---- the world, painted once ----------------------------------------------
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paintWorld(track, race) {
  const off = document.createElement('canvas');
  off.width = WORLD.width;
  off.height = WORLD.height;
  const g = off.getContext('2d');
  const rand = seededRandom(20261202);

  // Night ground: deep teal-green, with a soft aurora wash across the top.
  const ground = g.createLinearGradient(0, 0, 0, WORLD.height);
  ground.addColorStop(0, '#0d2b26');
  ground.addColorStop(0.5, '#10231f');
  ground.addColorStop(1, '#0b1d1a');
  g.fillStyle = ground;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  const aurora = g.createLinearGradient(0, 0, WORLD.width, 300);
  aurora.addColorStop(0, 'rgba(64,224,160,0.10)');
  aurora.addColorStop(0.5, 'rgba(120,120,255,0.08)');
  aurora.addColorStop(1, 'rgba(64,224,160,0.05)');
  g.fillStyle = aurora;
  g.fillRect(0, 0, WORLD.width, 420);

  // Ground texture: speckles, denser away from the road.
  for (let i = 0; i < 5200; i += 1) {
    const x = rand() * WORLD.width;
    const y = rand() * WORLD.height;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.10)';
    g.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }

  // A still lake in the infield, top left, and a pine forest along the edges.
  g.fillStyle = '#0e3a4d';
  g.beginPath();
  g.ellipse(880, 760, 190, 110, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(140,220,255,0.10)';
  g.beginPath();
  g.ellipse(880, 760, 160, 88, 0.4, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 260; i += 1) {
    const x = 40 + rand() * (WORLD.width - 80);
    const y = 40 + rand() * (WORLD.height - 80);
    let nearRoad = false;
    for (let s = 0; s < track.count; s += 24) {
      const p = track.points[s];
      if (Math.hypot(p[0] - x, p[1] - y) < 150) { nearRoad = true; break; }
    }
    if (nearRoad) continue;
    if (Math.hypot(x - 880, y - 760) < 230) continue;
    g.fillStyle = '#0a1f16';
    g.beginPath();
    g.arc(x, y, 9 + rand() * 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#123527';
    g.beginPath();
    g.arc(x, y, 6 + rand() * 5, 0, Math.PI * 2);
    g.fill();
  }

  // The road: wide asphalt stroke along the centreline, then a darker inner
  // lane and pale edge lines so the shape reads from one screenshot.
  const path = new Path2D();
  track.points.forEach((p, i) => {
    if (i === 0) path.moveTo(p[0], p[1]); else path.lineTo(p[0], p[1]);
  });
  path.closePath();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#3a3f47';
  g.lineWidth = WORLD.trackWidth + 26;
  g.stroke(path);
  g.strokeStyle = '#2c3038';
  g.lineWidth = WORLD.trackWidth;
  g.stroke(path);
  g.strokeStyle = '#454b56';
  g.lineWidth = WORLD.trackWidth - 34;
  g.stroke(path);
  // Centre dashes.
  g.setLineDash([26, 34]);
  g.strokeStyle = 'rgba(230,235,240,0.55)';
  g.lineWidth = 4;
  g.stroke(path);
  g.setLineDash([]);
  // Edge lines.
  g.strokeStyle = 'rgba(240,244,248,0.85)';
  g.lineWidth = 5;
  const edge = (side) => {
    const p2 = new Path2D();
    track.points.forEach((pt, i) => {
      const h = track.heading[i];
      const x = pt[0] - Math.sin(h) * side * (WORLD.halfWidth - 8);
      const y = pt[1] + Math.cos(h) * side * (WORLD.halfWidth - 8);
      if (i === 0) p2.moveTo(x, y); else p2.lineTo(x, y);
    });
    p2.closePath();
    g.stroke(p2);
  };
  edge(1);
  edge(-1);

  // Red/white curbs on the outside of the sharpest bends.
  for (let i = 0; i < track.count; i += 1) {
    if (Math.abs(track.curve[i]) < 0.045) continue;
    const p = track.points[i];
    const h = track.heading[i];
    const side = track.curve[i] > 0 ? -1 : 1;
    const x = p[0] - Math.sin(h) * side * (WORLD.halfWidth + 8);
    const y = p[1] + Math.cos(h) * side * (WORLD.halfWidth + 8);
    g.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#d23b2e' : '#e8e8e8';
    g.save();
    g.translate(x, y);
    g.rotate(h);
    g.fillRect(-7, -7, 14, 14);
    g.restore();
  }

  // Start/finish: a checkered band across the road at sample 0.
  const s = track.points[0];
  const sh = track.heading[0];
  g.save();
  g.translate(s[0], s[1]);
  g.rotate(sh + Math.PI / 2);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      g.fillStyle = (row + col) % 2 === 0 ? '#f2f2f2' : '#141414';
      g.fillRect(-WORLD.halfWidth + col * (WORLD.trackWidth / 10), -10 + row * 10, WORLD.trackWidth / 10, 10);
    }
  }
  g.restore();

  // Boost pads: glowing cyan chevrons across the road.
  for (const pad of race.boostPads) {
    g.save();
    g.translate(pad.x, pad.y);
    g.rotate(pad.heading + Math.PI / 2);
    g.fillStyle = 'rgba(40,220,255,0.85)';
    for (let k = -1; k <= 1; k += 1) {
      g.beginPath();
      g.moveTo(k * 34 - 16, -12);
      g.lineTo(k * 34, 12);
      g.lineTo(k * 34 + 16, -12);
      g.lineTo(k * 34 + 8, -12);
      g.lineTo(k * 34, 2);
      g.lineTo(k * 34 - 8, -12);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // Grandstand blocks beside the start straight.
  g.fillStyle = '#1b2430';
  g.fillRect(240, 1180, 260, 60);
  g.fillStyle = '#28344a';
  for (let i = 0; i < 8; i += 1) g.fillRect(250 + i * 32, 1190, 22, 40);
  return off;
}

// ---- the renderer ---------------------------------------------------------
export function createRenderer(canvas, track, race) {
  const ctx = canvas.getContext('2d');
  const worldCanvas = paintWorld(track, race);
  let camX = track.points[0][0];
  let camY = track.points[0][1];
  let camScale = 1;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawCar(g, car, scale) {
    g.save();
    g.translate(car.x, car.y);
    g.rotate(car.angle + car.spin * 0.06);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(2, 3, 26, 14, 0, 0, Math.PI * 2);
    g.fill();
    // Body: nose, cabin, spoiler — a silhouette that reads at a glance.
    g.fillStyle = car.dark;
    g.fillRect(-22, -12, 44, 24);
    g.fillStyle = car.color;
    g.beginPath();
    g.moveTo(24, -10);
    g.lineTo(10, -12);
    g.lineTo(-20, -12);
    g.lineTo(-24, -8);
    g.lineTo(-24, 8);
    g.lineTo(-20, 12);
    g.lineTo(10, 12);
    g.lineTo(24, 10);
    g.closePath();
    g.fill();
    // Cabin + windshield.
    g.fillStyle = '#10151d';
    g.beginPath();
    g.moveTo(6, -8);
    g.lineTo(-8, -8);
    g.lineTo(-12, 8);
    g.lineTo(6, 8);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(160,220,255,0.85)';
    g.fillRect(2, -7, 5, 14);
    // Spoiler.
    g.fillStyle = car.dark;
    g.fillRect(-26, -13, 5, 26);
    // Headlight beams at night.
    g.fillStyle = 'rgba(255,244,190,0.20)';
    g.beginPath();
    g.moveTo(24, -7);
    g.lineTo(78, -20);
    g.lineTo(78, 20);
    g.lineTo(24, 7);
    g.closePath();
    g.fill();
    // Number roundel on the roof.
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.arc(-2, 0, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    g.font = 'bold 10px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(car.number), -2, 0.5);
    g.restore();
    // Player ring, so your car is always findable in the pack.
    if (car.player) {
      g.save();
      g.translate(car.x, car.y);
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 2 / scale;
      g.setLineDash([8 / scale, 6 / scale]);
      g.beginPath();
      g.arc(0, 0, 34, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  function drawMinimap(g, w, h) {
    const mw = 190;
    const mh = 124;
    const x0 = w - mw - 16;
    const y0 = h - mh - 16;
    g.save();
    g.fillStyle = 'rgba(8,14,20,0.72)';
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(x0, y0, mw, mh, 10);
    g.fill();
    g.stroke();
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    race.track.points.forEach((p, i) => {
      const px = x0 + p[0] * sx;
      const py = y0 + p[1] * sy;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.closePath();
    g.stroke();
    for (const car of race.cars) {
      g.fillStyle = car.color;
      g.beginPath();
      g.arc(x0 + car.x * sx, y0 + car.y * sy, car.player ? 5 : 3.5, 0, Math.PI * 2);
      g.fill();
      if (car.player) {
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '10px sans-serif';
    g.textAlign = 'left';
    g.fillText('AURORA RIDGE', x0 + 8, y0 + 14);
    g.restore();
  }

  function drawHud(g, w, h, dt) {
    const player = race.cars.find((c) => c.player);
    const pos = playerPosition(race);
    g.save();
    g.textBaseline = 'top';
    // Top-left: lap and position.
    g.fillStyle = 'rgba(8,14,20,0.72)';
    g.beginPath();
    g.roundRect(14, 14, 250, 64, 10);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 26px sans-serif';
    g.textAlign = 'left';
    g.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 28, 22);
    g.fillStyle = pos === 1 ? '#ffd94d' : '#fff';
    g.font = 'bold 26px sans-serif';
    g.textAlign = 'right';
    g.fillText(ordinal(pos), 250, 22);
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.font = '13px sans-serif';
    g.textAlign = 'left';
    g.fillText(`of ${race.cars.length}  •  ${race.cars.find((c) => c.number === race.positions[0]).name} leads`, 28, 56);
    // Top-right: times.
    g.fillStyle = 'rgba(8,14,20,0.72)';
    g.beginPath();
    g.roundRect(w - 264, 14, 250, 64, 10);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.font = '12px sans-serif';
    g.textAlign = 'left';
    g.fillText('LAP', w - 250, 22);
    g.fillText('BEST', w - 250, 40);
    g.fillText('LAST', w - 250, 58);
    g.fillStyle = '#fff';
    g.font = 'bold 15px monospace';
    g.textAlign = 'right';
    g.fillText(formatTime(race.time - player.currentLapStart), w - 28, 20);
    g.fillText(formatTime(player.bestLap), w - 28, 38);
    g.fillText(formatTime(player.lastLap), w - 28, 56);
    // Bottom-left: speed.
    const kmh = Math.round(Math.abs(player.speed) * KMH_PER_PX);
    g.fillStyle = 'rgba(8,14,20,0.72)';
    g.beginPath();
    g.roundRect(14, h - 84, 190, 70, 10);
    g.fill();
    g.fillStyle = player.boostTimer > 0 ? '#4dd8ff' : '#fff';
    g.font = 'bold 40px sans-serif';
    g.textAlign = 'left';
    g.fillText(String(kmh), 28, h - 78);
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.font = '13px sans-serif';
    g.fillText('km/h', 118, h - 56);
    if (player.boostTimer > 0) {
      g.fillStyle = '#4dd8ff';
      g.font = 'bold 13px sans-serif';
      g.fillText('BOOST!', 28, h - 30);
    } else if (player.offTrack) {
      g.fillStyle = '#ffb14d';
      g.font = 'bold 13px sans-serif';
      g.fillText('OFF TRACK — SLOW', 28, h - 30);
    }
    // Centre banner.
    if (race.messageTimer > 0 && race.message) {
      g.font = 'bold 44px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(0,0,0,0.45)';
      const tw = g.measureText(race.message).width;
      g.beginPath();
      g.roundRect(w / 2 - tw / 2 - 22, 96, tw + 44, 62, 12);
      g.fill();
      g.fillStyle = '#ffd94d';
      g.fillText(race.message, w / 2, 108);
    }
    drawMinimap(g, w, h);
    g.restore();
  }

  function drawTitle(g, w, h) {
    g.save();
    g.fillStyle = 'rgba(4,10,14,0.55)';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.fillStyle = '#8ef5c8';
    g.font = 'bold 20px sans-serif';
    g.fillText('MAKE.FUN  •  BEST RACING GAME  •  $100', w / 2, h * 0.22);
    g.fillStyle = '#fff';
    g.font = 'bold 64px sans-serif';
    g.fillText('AURORA RIDGE GP', w / 2, h * 0.30);
    g.fillStyle = '#ffd94d';
    g.font = 'bold 22px sans-serif';
    g.fillText('3 LAPS  •  6 CARS  •  ONE NIGHT CIRCUIT', w / 2, h * 0.40);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = '18px sans-serif';
    g.fillText('Steer with ← → or A / D   •   Accelerate ↑ / W   •   Brake ↓ / S', w / 2, h * 0.52);
    g.fillText('Hit the cyan boost pads. Stay on the asphalt — gravel is slow.', w / 2, h * 0.56);
    g.fillText('Brake early for the hairpin. First across the line after 3 laps wins.', w / 2, h * 0.60);
    const pulse = 0.65 + Math.sin(performance.now() / 350) * 0.35;
    g.fillStyle = `rgba(255,217,77,${pulse})`;
    g.font = 'bold 26px sans-serif';
    g.fillText('PRESS ENTER TO RACE', w / 2, h * 0.70);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.font = '14px sans-serif';
    g.fillText('M mute  •  P pause  •  R restart', w / 2, h * 0.76);
    g.restore();
  }

  function drawCountdown(g, w, h) {
    const step = race.countdownStep;
    const label = step <= 0 ? 'GO!' : String(step);
    g.save();
    g.textAlign = 'center';
    g.fillStyle = step <= 0 ? '#8ef5c8' : '#ffd94d';
    g.font = 'bold 120px sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 24;
    g.fillText(label, w / 2, h * 0.38);
    g.restore();
    drawHud(g, w, h, 0);
  }

  function drawFinished(g, w, h) {
    const player = race.cars.find((c) => c.player);
    g.save();
    g.fillStyle = 'rgba(4,10,14,0.62)';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.fillStyle = race.playerPlace === 1 ? '#ffd94d' : '#fff';
    g.font = 'bold 46px sans-serif';
    g.fillText(race.playerPlace === 1 ? 'YOU WIN THE AURORA RIDGE GP!' : `YOU FINISH ${ordinal(race.playerPlace).toUpperCase()}`, w / 2, h * 0.16);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.font = '18px sans-serif';
    g.fillText(`Your best lap ${formatTime(player.bestLap)}  •  Total ${formatTime(player.finishTime)}`, w / 2, h * 0.24);
    const tableW = 520;
    const x0 = w / 2 - tableW / 2;
    let y = h * 0.32;
    g.textAlign = 'left';
    race.results.forEach((row, i) => {
      const isPlayer = row.car.player;
      g.fillStyle = isPlayer ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.05)';
      g.beginPath();
      g.roundRect(x0, y - 6, tableW, 34, 8);
      g.fill();
      g.fillStyle = row.car.color;
      g.beginPath();
      g.arc(x0 + 22, y + 11, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 17px sans-serif';
      g.fillText(`${i + 1}.  #${row.car.number} ${row.car.name}`, x0 + 40, y);
      g.textAlign = 'right';
      g.fillText(row.done ? formatTime(row.time) : `${formatTime(row.time)}  (proj.)`, x0 + tableW - 16, y);
      g.textAlign = 'left';
      y += 42;
    });
    const pulse = 0.65 + Math.sin(performance.now() / 350) * 0.35;
    g.fillStyle = `rgba(255,217,77,${pulse})`;
    g.font = 'bold 22px sans-serif';
    g.textAlign = 'center';
    g.fillText('PRESS R TO RACE AGAIN', w / 2, y + 26);
    g.restore();
  }

  function drawPaused(g, w, h) {
    g.save();
    g.fillStyle = 'rgba(4,10,14,0.6)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = 'bold 44px sans-serif';
    g.textAlign = 'center';
    g.fillText('PAUSED', w / 2, h * 0.42);
    g.font = '18px sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText('P to resume  •  R to restart  •  Esc for the title screen', w / 2, h * 0.48);
    g.restore();
  }

  function render(dt) {
    updateParticles(dt);
    const player = race.cars.find((c) => c.player);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const g = ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    // Camera follows the player with a look-ahead, and pulls back with speed.
    const speedRatio = Math.min(1, player.speed / 560);
    const targetScale = Math.min(w / 1150, h / 760) * (1 - speedRatio * 0.12);
    camScale += (targetScale - camScale) * Math.min(1, dt * 3);
    const lookX = player.x + player.vx * 0.28;
    const lookY = player.y + player.vy * 0.28;
    camX += (lookX - camX) * Math.min(1, dt * 4);
    camY += (lookY - camY) * Math.min(1, dt * 4);

    g.save();
    g.translate(w / 2, h / 2);
    g.scale(camScale, camScale);
    g.translate(-camX, -camY);
    g.drawImage(worldCanvas, 0, 0);
    // Particles under the cars, then the cars in grid order (back first).
    for (const p of particles) {
      g.fillStyle = `rgba(${p.color},${Math.max(0, p.life / p.max) * 0.55})`;
      g.beginPath();
      g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      g.fill();
    }
    const order = [...race.cars].sort((a, b) => b.progress - a.progress).reverse();
    for (const car of order) drawCar(g, car, camScale);
    g.restore();

    if (race.state === 'title') drawTitle(g, w, h);
    else if (race.state === 'countdown') drawCountdown(g, w, h);
    else if (race.state === 'finished') { drawHud(g, w, h, dt); drawFinished(g, w, h); }
    else if (race.state === 'paused') { drawHud(g, w, h, dt); drawPaused(g, w, h); }
    else drawHud(g, w, h, dt);
  }

  return { render };
}
