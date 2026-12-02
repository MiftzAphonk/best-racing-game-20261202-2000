// Aurora Ridge GP — the AI drivers. One job: decide throttle, brake and steer
// for a computer car, the way a decent club racer would: brake early for the
// bend, aim for a point ahead on the racing line, ease off when boxed in.

import { CAR } from './config.js';
import { pointAhead } from './track.js';

// How far ahead the driver looks, and how fast it wants to go, both scale with
// how sharply the road bends in front of it.
export function aiControl(car, track, cars, raceTime) {
  const speed = car.speed;
  const lookahead = car.offTrack ? 60 : 90 + speed * 0.55;
  const target = pointAhead(track, car.sampleIndex, lookahead);

  // Racing line: cut toward the inside of the bend ahead. Off the road, aim
  // straight for the centreline instead of the racing line, to get back on it.
  const aheadIndex = target.index;
  const bend = track.curve[aheadIndex];
  const h = track.heading[car.sampleIndex];
  const lineOffset = car.offTrack ? 0 : Math.max(-34, Math.min(34, -bend * 260));
  const aimX = target.x - Math.sin(h) * lineOffset;
  const aimY = target.y + Math.cos(h) * lineOffset;

  // Steer toward the aim point.
  const want = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed: full pace on the straight, slower the harder the bend, and
  // slower still when the car ahead is close (no ramming through the field).
  // Curvature here is the heading change over ~100 px of road, so a hairpin
  // reads ~0.7 and a sweeper ~0.15. Judge the worst bend in the lookahead
  // window, not just the one at the aim point, so the car brakes in time.
  let bendAhead = 0;
  for (let k = 0; k < 24; k += 1) {
    bendAhead = Math.max(bendAhead, Math.abs(track.curve[(aheadIndex + k) % track.count]));
  }
  let targetSpeed = CAR.maxSpeed * car.skill * (1 - Math.min(0.55, bendAhead * 0.85));
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, 320);
  // Gentle rubber-banding keeps the field close for a whole race.
  const leaderProgress = Math.max(...cars.map((c) => c.progress));
  const gap = leaderProgress - car.progress;
  if (!car.player && gap > 900) targetSpeed *= 1.06;
  if (!car.player && gap < -900) targetSpeed *= 0.94;

  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed) throttle = 1;
  else if (speed > targetSpeed + 40) brake = 1;

  // Avoid the car directly ahead: lift instead of punting it off the road.
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = Math.abs(-dx * Math.sin(car.angle) + dy * Math.cos(car.angle));
    if (ahead > 0 && ahead < 85 && side < 40 && other.progress > car.progress - 50) {
      throttle = 0;
      if (speed > targetSpeed * 0.8) brake = 0.6;
    }
  }

  // A little human wobble, seeded per car so each driver has a personality.
  const wobble = Math.sin(raceTime * 0.9 + car.number * 2.7) * 0.08;
  return { steer: Math.max(-1, Math.min(1, steer + wobble)), throttle, brake };
}
