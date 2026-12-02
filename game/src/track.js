// Aurora Ridge GP — the circuit: a smooth closed loop built from the control
// points, with the geometry every other system asks about: where the road is,
// how far along it a point sits, which way it bends, where the start line is.

import { TRACK_POINTS, WORLD } from './config.js';

// Catmull-Rom through the control points, closed loop, sampled densely so the
// road is smooth at any speed. Returns the sampled centreline and its lengths.
function sampleCentreline(points, samplesPerSegment = 64) {
  const pts = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSegment; s += 1) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      pts.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return pts;
}

export function buildTrack() {
  const points = sampleCentreline(TRACK_POINTS);
  const count = points.length;
  // Cumulative distance along the loop, and the heading at each sample.
  const dist = new Float64Array(count + 1);
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    dist[i + 1] = dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  const length = dist[count];
  // Curvature at each sample: how sharply the road bends ahead, for AI braking
  // and for the racing line. Signed: positive bends left.
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const h0 = heading[(i - 6 + count) % count];
    const h1 = heading[(i + 6) % count];
    let d = h1 - h0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curve[i] = d;
  }
  return { points, count, dist, heading, curve, length };
}

// Nearest centreline sample to a point. Brute force over ~800 samples is cheap
// for six cars, and it never misses a shortcut the way a coarse grid can.
export function nearestSample(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.count; i += 1) {
    const p = track.points[i];
    const dx = p[0] - x;
    const dy = p[1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// A point `ahead` px further along the loop from sample `index`.
export function pointAhead(track, index, ahead) {
  let d = track.dist[index] + ahead;
  if (d >= track.length) d -= track.length;
  // Binary search the distance table for the sample at distance d.
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid] < d) lo = mid + 1; else hi = mid;
  }
  const i = Math.min(lo, track.count - 1);
  const prev = Math.max(i - 1, 0);
  const span = track.dist[i] - track.dist[prev] || 1;
  const t = (d - track.dist[prev]) / span;
  const a = track.points[prev];
  const b = track.points[i];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, index: i };
}

// Signed lateral offset from the centreline: negative = inside of the bend.
export function lateralOffset(track, index, x, y) {
  const p = track.points[index];
  const h = track.heading[index];
  const dx = x - p[0];
  const dy = y - p[1];
  return -dx * Math.sin(h) + dy * Math.cos(h);
}

export function isOffTrack(track, x, y) {
  const near = nearestSample(track, x, y);
  return near.dist > WORLD.halfWidth;
}

// The start/finish line: sample 0, drawn across the road at that heading.
export function startLine(track) {
  const p = track.points[0];
  return { x: p[0], y: p[1], heading: track.heading[0] };
}
