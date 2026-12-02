// Aurora Ridge GP — the entry point: the loop, the state machine (title,
// countdown, racing, paused, finished) and the wiring between input, physics,
// race state, sound and rendering.

import { RACE, ROSTER } from './config.js';
import { buildTrack } from './track.js';
import { createCar, placeOnGrid, updateCar, collideCars } from './car.js';
import { aiControl } from './ai.js';
import { createRace, updateRace } from './race.js';
import { createRenderer, spawnDust, spawnSmoke, spawnSparks } from './render.js';
import { initInput, readDrive, wasPressed, endFrameInput } from './input.js';
import {
  initAudio, updateAudio, setMuted, isMuted,
  playCountdownBeep, playLapChime, playFinishFanfare, playBump,
} from './audio.js';
import { applyDemo } from './demo.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const track = buildTrack();
const cars = ROSTER.map((entry) => createCar(entry, 0, 0, 0));
const race = createRace(track, cars);
race.audio = { playLapChime, playFinishFanfare };
const renderer = createRenderer(canvas, track, race);

initInput();
initAudio();

let paused = false;
let lastStatus = '';

function setStatus(text) {
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function resetRace() {
  placeOnGrid(cars, track);
  for (const car of cars) {
    car.lap = 1;
    car.nextCheckpoint = 0;
    car.armed = false;
    car.finished = false;
    car.finishTime = null;
    car.lastLap = null;
    car.bestLap = null;
    car.currentLapStart = 0;
    car.progress = 0;
    car.boostTimer = 0;
  }
  race.time = 0;
  race.results = [];
  race.playerPlace = null;
  race.message = null;
  race.messageTimer = 0;
  race.demoAutopilot = false;
}

function startCountdown() {
  resetRace();
  race.state = 'countdown';
  race.countdownLeft = RACE.countdownMs / 1000;
  race.countdownStep = 3;
  playCountdownBeep(false);
}

function updateCountdown(dt) {
  race.countdownLeft -= dt;
  const step = Math.ceil(race.countdownLeft);
  if (step !== race.countdownStep && step > 0) {
    race.countdownStep = step;
    playCountdownBeep(false);
  }
  if (race.countdownLeft <= 0) {
    race.state = 'racing';
    race.countdownStep = 0;
    race.time = 0;
    for (const car of cars) car.currentLapStart = 0;
    playCountdownBeep(true);
    setStatus('Go! Race the Aurora Ridge circuit, 3 laps.');
  }
}

function step(dt) {
  if (race.state === 'racing') {
    const player = cars.find((c) => c.player);
    for (const car of cars) {
      const drive = car.player && !race.demoAutopilot ? readDrive() : aiControl(car, track, cars, race.time);
      updateCar(car, drive, track, dt);
      // Dust off the road, smoke while drifting, sparks on contact.
      if (car.offTrack && car.speed > 80 && Math.random() < dt * 22) {
        spawnDust(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20);
      }
      if (car.slip > 0.45 && car.speed > 150 && Math.random() < dt * 26) {
        spawnSmoke(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20);
      }
    }
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        if (collideCars(cars[i], cars[j])) {
          const mx = (cars[i].x + cars[j].x) / 2;
          const my = (cars[i].y + cars[j].y) / 2;
          spawnSparks(mx, my, 4);
          if (cars[i].player || cars[j].player) playBump();
        }
      }
    }
    updateRace(race, dt); // race clock, laps, positions and banners
    const pos = race.positions.indexOf(player.number) + 1;
    setStatus(`Lap ${Math.min(player.lap, RACE.laps)} of ${RACE.laps}, ${pos} of ${cars.length}, ${Math.round(Math.abs(player.speed) * 0.36)} km/h.`);
    updateAudio(Math.min(1, player.speed / 560), player.slip);
  } else if (race.state === 'countdown') {
    updateCountdown(dt);
  }
}

// The demo scenes run the same loop; the player car is AI-driven there.
function handleKeys() {
  if (wasPressed('m')) setMuted(!isMuted());
  if (wasPressed('enter') || wasPressed(' ')) {
    if (race.state === 'title') startCountdown();
    else if (race.state === 'finished') startCountdown();
  }
  if (wasPressed('r')) {
    if (race.state !== 'title') startCountdown();
  }
  if (wasPressed('p')) {
    if (race.state === 'racing') { race.state = 'paused'; paused = true; }
    else if (race.state === 'paused') { race.state = 'racing'; paused = false; }
  }
  if (wasPressed('escape')) {
    if (race.state !== 'title') {
      resetRace();
      race.state = 'title';
      setStatus('Aurora Ridge GP. Press Enter to race.');
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  if (race.state !== 'paused') step(dt);
  renderer.render(dt);
  endFrameInput();
  requestAnimationFrame(frame);
}

// A ?demo= scene (title, race, drift, finish) is a real frame of the real
// game, set up for a screenshot; with no query the title screen shows.
const demoMode = new URLSearchParams(window.location.search).get('demo');
if (demoMode && ['title', 'race', 'drift', 'finish'].includes(demoMode)) {
  applyDemo(race, demoMode, { updateCar });
  if (race.state === 'racing') race.demoAutopilot = true;
} else {
  race.state = 'title';
  placeOnGrid(cars, track);
}
setStatus('Aurora Ridge GP. Press Enter to race.');
requestAnimationFrame(frame);
