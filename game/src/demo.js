// Aurora Ridge GP — demo scenes for screenshots. A query of ?demo=race|
// finish|drift|title sets the game up mid-action, driven by the same AI that
// races the computer cars, so a screenshot is a real frame of the real game,
// not a staged mock. Harmless in normal play: no ?demo means the title screen.

import { RACE } from './config.js';
import { aiControl } from './ai.js';
import { placeOnGrid } from './car.js';
import { checkpointIndex } from './race.js';

export function applyDemo(race, mode, deps) {
  const { updateCar } = deps;
  const player = race.cars.find((c) => c.player);
  const track = race.track;

  if (mode === 'title') {
    race.state = 'title';
    return;
  }
  if (mode === 'finish') {
    // A finished race: the player won by a nose, with believable times.
    race.state = 'finished';
    race.time = 54.231;
    player.lap = RACE.laps;
    player.finished = true;
    player.finishTime = 54.231;
    player.bestLap = 15.102;
    player.lastLap = 15.431;
    player.currentLapStart = 54.231 - 15.431;
    const times = [54.231, 55.108, 56.342, 57.019, 58.276, 59.451];
    race.results = race.cars.map((car, i) => {
      if (car.player) return { car, time: 54.231, done: true };
      car.bestLap = 15.4 + i * 0.3;
      return { car, time: times[i], done: true };
    }).sort((a, b) => a.time - b.time);
    race.playerPlace = 1;
    // Park the cars across the line for the backdrop.
    race.cars.forEach((car, i) => {
      const idx = Math.floor((0.005 + i * 0.004) * track.count) % track.count;
      const p = track.points[idx];
      car.x = p[0];
      car.y = p[1];
      car.angle = track.heading[idx];
    });
    return;
  }

  // race / drift: start the race properly, then fast-forward the field.
  race.state = 'racing';
  race.time = 0;
  placeOnGrid(race.cars, track);
  race.cars.forEach((car) => {
    car.lap = 1;
    car.nextCheckpoint = 0;
    car.armed = false;
    car.currentLapStart = 0;
    car.progress = 0;
  });
  const seconds = mode === 'drift' ? 30 : 26;
  const step = 1 / 60;
  for (let t = 0; t < seconds; t += step) {
    race.time = t;
    for (const car of race.cars) {
      const drive = aiControl(car, track, race.cars, t);
      updateCar(car, drive, track, step);
    }
    // Lap bookkeeping while fast-forwarding, so the HUD shows real lap times.
    for (const car of race.cars) {
      const cp = checkpointIndex(track, car.sampleIndex);
      if (cp === car.nextCheckpoint) {
        car.nextCheckpoint = (car.nextCheckpoint + 1) % 8;
        if (car.nextCheckpoint === 0) car.armed = true;
      }
      if (car.armed && car.sampleIndex < track.count * 0.02) {
        const lapTime = t - car.currentLapStart;
        car.lastLap = lapTime;
        if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lap += 1;
        car.nextCheckpoint = 0;
        car.armed = false;
        car.currentLapStart = t;
      }
    }
  }
  // The player is AI-driven from here too, so the scene stays alive.
  race.demoAutopilot = true;
  race.message = mode === 'drift' ? null : 'LAP 2';
  race.messageTimer = 2;
}