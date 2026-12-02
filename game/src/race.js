// Aurora Ridge GP — race state. One job: laps, checkpoints, timing, positions
// and the finish. A lap only counts after every checkpoint on the loop has been
// passed, so cutting across the infield can never cheat a lap.

import { BOOST_PADS, RACE } from './config.js';

const CHECKPOINTS = 8; // gates around the loop, evenly spaced by sample index

export function createRace(track, cars) {
  return {
    track,
    cars,
    time: 0,
    state: 'title', // title | countdown | racing | finished
    countdownLeft: 0,
    countdownStep: -1,
    positions: cars.map((c) => c.number),
    results: [],
    message: null, // transient banner: "LAP 2", "FINAL LAP", "BEST LAP!"
    messageTimer: 0,
    boostPads: BOOST_PADS.map((f) => ({
      sample: Math.floor(f * track.count),
      x: track.points[Math.floor(f * track.count)][0],
      y: track.points[Math.floor(f * track.count)][1],
      heading: track.heading[Math.floor(f * track.count)],
    })),
  };
}

export function checkpointIndex(track, sampleIndex) {
  return Math.floor((sampleIndex / track.count) * CHECKPOINTS) % CHECKPOINTS;
}

// Progress for ranking: laps completed, plus distance along the current lap.
export function raceProgress(car, track) {
  const lapDist = track.dist[car.sampleIndex] ?? 0;
  return (car.lap - 1) * track.length + lapDist;
}

export function updateRace(race, dt) {
  race.time += dt;
  if (race.messageTimer > 0) race.messageTimer -= dt;
  const { track } = race;

  for (const car of race.cars) {
    if (car.finished) continue;
    // Progress never goes backwards: at the line the lap counter jumps before
    // the distance does, so a raw reading would dip for one frame and the
    // leader would flash last at the exact moment they finish.
    car.progress = Math.max(car.progress, raceProgress(car, track));
    const cp = checkpointIndex(track, car.sampleIndex);
    // Checkpoints must be passed in order 0..7; passing the last one arms the
    // start line. Crossing the line without the full set does nothing, so
    // cutting across the infield can never steal a lap.
    if (cp === car.nextCheckpoint) {
      car.nextCheckpoint = (car.nextCheckpoint + 1) % CHECKPOINTS;
      if (car.nextCheckpoint === 0) car.armed = true;
    }
    if (car.armed && car.sampleIndex < track.count * 0.02) {
      completeLap(race, car);
    }
    // Boost pads: crossing one fires a short burst of speed.
    for (const pad of race.boostPads) {
      const d = Math.hypot(car.x - pad.x, car.y - pad.y);
      if (d < 70 && car.boostTimer <= 0) car.boostTimer = 0.9;
    }
  }

  // Positions, best first, by progress.
  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  race.positions = order.map((c) => c.number);
  const player = race.cars.find((c) => c.player);
  if (player && player.finished && race.state === 'racing') {
    finishRace(race, player);
  }
}

function completeLap(race, car) {
  const now = race.time;
  const lapTime = now - car.currentLapStart;
  car.lastLap = lapTime;
  if (car.bestLap === null || lapTime < car.bestLap) {
    car.bestLap = lapTime;
    if (car.player) {
      race.message = 'BEST LAP!';
      race.messageTimer = 2;
    }
  }
  car.lap += 1;
  car.nextCheckpoint = 0;
  car.armed = false;
  car.currentLapStart = now;
  if (car.player) {
    const { playLapChime } = race.audio;
    if (playLapChime) playLapChime();
    if (car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = now;
    } else {
      race.message = car.lap === RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
      race.messageTimer = 2;
    }
  } else if (car.lap > RACE.laps) {
    car.finished = true;
    car.finishTime = now;
  }
}

function finishRace(race, player) {
  race.state = 'finished';
  const { playFinishFanfare } = race.audio;
  if (playFinishFanfare) playFinishFanfare();
  // Unfinished cars get a projected time from their remaining distance, so the
  // results table is complete the moment the player crosses the line.
  race.results = [...race.cars].map((car) => {
    if (car.finished) return { car, time: car.finishTime, done: true };
    const remaining = (RACE.laps - (car.lap - 1)) * race.track.length - (race.track.dist[car.sampleIndex] ?? 0);
    const avgSpeed = Math.max(180, car.speed || 300);
    return { car, time: race.time + remaining / avgSpeed, done: false };
  }).sort((a, b) => a.time - b.time);
  race.playerPlace = race.results.findIndex((r) => r.car.player) + 1;
}

export function playerPosition(race) {
  return race.positions.indexOf(race.cars.find((c) => c.player).number) + 1;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
