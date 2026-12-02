// Aurora Ridge GP — car physics. One job: move a car the way an arcade racer
// should feel — grippy on the road, loose enough to drift, punished off it.

import { CAR, WORLD } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

export function createCar(rosterEntry, x, y, angle) {
  return {
    number: rosterEntry.number,
    name: rosterEntry.name,
    color: rosterEntry.color,
    dark: rosterEntry.dark,
    skill: rosterEntry.skill ?? 1,
    player: !!rosterEntry.player,
    x, y, angle,
    // Velocity is a vector; the car drifts when it does not point where it goes.
    vx: 0, vy: 0,
    speed: 0,
    slip: 0, // 0..1, how sideways the car is travelling (for smoke + sound)
    offTrack: false,
    boostTimer: 0,
    progress: 0, // distance along the lap, for positions
    lap: 1,
    finished: false,
    finishTime: null,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    currentLapStart: 0,
    nextCheckpoint: 0, // next checkpoint index expected this lap (0..7, in order)
    armed: false, // true once every checkpoint of this lap has been passed
    sampleIndex: 0,
    lateral: 0,
    spin: 0, // visual body roll while steering
  };
}

// Place the field on the grid behind the start line, staggered two abreast.
export function placeOnGrid(cars, track) {
  const start = track.points[0];
  const h = track.heading[0];
  const nx = Math.sin(h);
  const ny = -Math.cos(h);
  const bx = Math.cos(h);
  const by = Math.sin(h);
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 70 + row * 62;
    car.x = start[0] - bx * back + nx * side * 30;
    car.y = start[1] - by * back + ny * side * 30;
    car.angle = h;
    car.vx = 0; car.vy = 0; car.speed = 0;
  });
}

export function updateCar(car, drive, track, dt) {
  const near = nearestSample(track, car.x, car.y);
  car.sampleIndex = near.index;
  car.lateral = lateralOffset(track, near.index, car.x, car.y);
  car.offTrack = near.dist > WORLD.halfWidth;

  const maxSpeed = car.boostTimer > 0
    ? CAR.boostSpeed
    : car.offTrack ? CAR.offTrackMaxSpeed : CAR.maxSpeed * car.skill;
  const accel = car.offTrack ? CAR.offTrackAccel : CAR.accel;

  // Longitudinal: throttle, brake, reverse, drag.
  let forward = Math.cos(car.angle) * car.vx + Math.sin(car.angle) * car.vy;
  if (drive.throttle > 0 && forward < maxSpeed) forward += accel * drive.throttle * dt;
  if (drive.brake > 0) {
    if (forward > 10) forward -= CAR.brake * dt;
    else if (forward > -CAR.maxReverse) forward -= accel * 0.6 * dt;
  }
  forward -= forward * 0.35 * dt; // rolling drag
  if (forward < -CAR.maxReverse) forward = -CAR.maxReverse;
  if (forward > CAR.boostSpeed) forward = CAR.boostSpeed;

  // Steering bites harder the faster you go, and fades to nothing stopped —
  // but it never fades so far that the tightest hairpin is unmakeable.
  const speedRatio = Math.min(1, Math.abs(forward) / CAR.maxSpeed);
  const steerAuthority = Math.sqrt(speedRatio) * (1 - speedRatio * 0.3);
  car.angle += drive.steer * CAR.turnRate * steerAuthority * dt * Math.sign(forward || 1);
  car.spin = drive.steer * speedRatio;

  // Velocity chases the heading: high grip on tarmac, low grip off it, so the
  // car slides wide on gravel and can be kicked into a drift on purpose.
  const grip = car.offTrack ? 3.2 : CAR.grip;
  const tx = Math.cos(car.angle) * forward;
  const ty = Math.sin(car.angle) * forward;
  const blend = Math.min(1, grip * dt);
  car.vx += (tx - car.vx) * blend;
  car.vy += (ty - car.vy) * blend;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  const forwardSpeed = Math.abs(forward);
  car.slip = car.speed > 60
    ? Math.min(1, Math.abs(car.vx * Math.sin(car.angle) - car.vy * Math.cos(car.angle)) / 220)
    : 0;
  void forwardSpeed;
  if (car.boostTimer > 0) car.boostTimer -= dt;
}

// Soft circle push-apart between two cars; returns true when they touched.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 46;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push; a.y -= uy * push;
  b.x += ux * push; b.y += uy * push;
  const av = a.vx * ux + a.vy * uy;
  const bv = b.vx * ux + b.vy * uy;
  const exchange = (av - bv) * 0.4;
  a.vx -= ux * exchange; a.vy -= uy * exchange;
  b.vx += ux * exchange; b.vy += uy * exchange;
  return true;
}
