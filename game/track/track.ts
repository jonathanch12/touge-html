/**
 * Track data and geometry.
 *
 * A track file holds a few control points. They are smoothed into a centre line,
 * and the guardrails sit half the road width either side of it.
 */

export interface TrackData {
  id: string;
  name: string;
  /** Increase when the layout changes; the course leaderboards must then be reset. */
  revision: number;
  /** True for a loop, false for point to point. */
  closed: boolean;
  /** Distance between the guardrails, in metres. */
  width: number;
  /** Loops only. Each lap is one section. */
  laps?: number;
  /** Control points in metres, listed in the forward direction. */
  points: [number, number][];
  /** Metres along the centre line. */
  startDistance: number;
  /** Point to point only. */
  finishDistance?: number;
  /** Point to point only: where section 1 and section 2 end. */
  sectionDistances?: number[];
}

export type Direction = "forward" | "reverse";

export interface Track {
  id: string;
  name: string;
  revision: number;
  closed: boolean;
  width: number;
  direction: Direction;
  /** Evenly spaced centre line points, in driving order. */
  xs: number[];
  ys: number[];
  spacing: number;
  length: number;
  startDistance: number;
  /** Distance to drive from the start line at the end of each section. */
  sectionEnds: number[];
}

export interface Projection {
  index: number;
  /** Distance along the centre line. */
  distance: number;
  /** Nearest point on the centre line. */
  x: number;
  y: number;
  /** Distance from the centre line. */
  offset: number;
}

const SAMPLE_SPACING = 2;
const SEARCH_WINDOW = 25;

type Point = [number, number];

/** Centripetal Catmull-Rom spline segment between p1 and p2. */
function spline(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const knot = (a: Point, b: Point) =>
    Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a: Point, b: Point, ta: number, tb: number): Point => [
    (a[0] * (tb - u) + b[0] * (u - ta)) / (tb - ta),
    (a[1] * (tb - u) + b[1] * (u - ta)) / (tb - ta),
  ];
  const a1 = mix(p0, p1, 0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, 0, t2);
  const b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

function smooth(points: Point[], closed: boolean): Point[] {
  const count = points.length;
  const at = (i: number): Point => {
    if (closed) return points[((i % count) + count) % count];
    if (i < 0) {
      return [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]];
    }
    if (i >= count) {
      const last = points[count - 1];
      const previous = points[count - 2];
      return [2 * last[0] - previous[0], 2 * last[1] - previous[1]];
    }
    return points[i];
  };
  const result: Point[] = [];
  const segments = closed ? count : count - 1;
  for (let i = 0; i < segments; i++) {
    for (let step = 0; step < 40; step++) {
      result.push(spline(at(i - 1), at(i), at(i + 1), at(i + 2), step / 40));
    }
  }
  result.push(closed ? result[0] : points[count - 1]);
  return result;
}

/** Re-space a dense path into evenly spaced points. */
function resample(path: Point[], closed: boolean) {
  const cumulative = [0];
  for (let i = 1; i < path.length; i++) {
    cumulative.push(
      cumulative[i - 1] +
        Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
    );
  }
  const length = cumulative[cumulative.length - 1];
  const segments = Math.round(length / SAMPLE_SPACING);
  const spacing = length / segments;
  const count = closed ? segments : segments + 1;
  const xs: number[] = [];
  const ys: number[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = Math.min(i * spacing, length);
    while (j < path.length - 2 && cumulative[j + 1] < target) j++;
    const span = cumulative[j + 1] - cumulative[j] || 1;
    const t = (target - cumulative[j]) / span;
    xs.push(path[j][0] + (path[j + 1][0] - path[j][0]) * t);
    ys.push(path[j][1] + (path[j + 1][1] - path[j][1]) * t);
  }
  return { xs, ys, spacing, length };
}

export function validateTrack(data: TrackData): void {
  const fail = (reason: string) => {
    throw new Error(`Invalid track "${data.id}": ${reason}`);
  };
  if (data.points.length < (data.closed ? 4 : 2)) fail("not enough points");
  if (data.width <= 4) fail("width is too small");
  if (data.closed) {
    if (!data.laps || data.laps < 1) fail("a loop needs a lap count");
  } else {
    const finish = data.finishDistance;
    const sections = data.sectionDistances;
    if (finish === undefined) fail("a point to point track needs a finish");
    if (sections?.length !== 2) fail("a point to point track needs two section lines");
    const order = [data.startDistance, ...sections!, finish!];
    if (order.some((value, i) => i > 0 && value <= order[i - 1])) {
      fail("start, section lines and finish are out of order");
    }
  }
}

/** Build the drivable track for one direction. Both directions share one file. */
export function buildTrack(data: TrackData, direction: Direction): Track {
  validateTrack(data);
  const { xs, ys, spacing, length } = resample(
    smooth(data.points, data.closed),
    data.closed,
  );
  if (!data.closed && data.finishDistance! > length) {
    throw new Error(`Invalid track "${data.id}": finish is past the end of the road`);
  }
  const reverse = direction === "reverse";
  let startDistance = data.startDistance;
  let sectionEnds: number[];

  if (data.closed) {
    sectionEnds = Array.from({ length: data.laps! }, (_, i) => (i + 1) * length);
    if (reverse) {
      // Keep point 0 in place so both directions share the same start line.
      xs.splice(1, xs.length - 1, ...xs.slice(1).reverse());
      ys.splice(1, ys.length - 1, ...ys.slice(1).reverse());
      startDistance = (length - startDistance) % length;
    }
  } else {
    const finish = data.finishDistance!;
    const marks = [data.startDistance, ...data.sectionDistances!, finish];
    if (reverse) {
      xs.reverse();
      ys.reverse();
      marks.reverse();
      for (let i = 0; i < marks.length; i++) marks[i] = length - marks[i];
    }
    startDistance = marks[0];
    sectionEnds = marks.slice(1).map((mark) => mark - marks[0]);
  }

  return {
    id: data.id,
    name: data.name,
    revision: data.revision,
    closed: data.closed,
    width: data.width,
    direction,
    xs,
    ys,
    spacing,
    length,
    startDistance,
    sectionEnds,
  };
}

/** Position and travel direction at a distance along the centre line. */
export function pointAt(track: Track, distance: number) {
  const count = track.xs.length;
  const wrapped = track.closed
    ? ((distance % track.length) + track.length) % track.length
    : Math.max(0, Math.min(distance, track.length));
  let i = Math.floor(wrapped / track.spacing);
  if (!track.closed) i = Math.min(i, count - 2);
  const a = i % count;
  const b = (i + 1) % count;
  const t = wrapped / track.spacing - i;
  const dx = track.xs[b] - track.xs[a];
  const dy = track.ys[b] - track.ys[a];
  return {
    x: track.xs[a] + dx * t,
    y: track.ys[a] + dy * t,
    heading: Math.atan2(dy, dx),
  };
}

/**
 * Find the nearest centre line point. Pass the previous index as a hint so that
 * a nearby part of the road (such as the other side of a hairpin) is not picked.
 */
export function project(track: Track, x: number, y: number, hint?: number): Projection {
  const count = track.xs.length;
  const segments = track.closed ? count : count - 1;
  const from = hint === undefined ? 0 : hint - SEARCH_WINDOW;
  const to = hint === undefined ? segments - 1 : hint + SEARCH_WINDOW;
  const best: Projection = { index: 0, distance: 0, x: 0, y: 0, offset: Infinity };

  for (let raw = from; raw <= to; raw++) {
    let i = raw;
    if (track.closed) i = ((raw % segments) + segments) % segments;
    else if (raw < 0 || raw >= segments) continue;
    const j = (i + 1) % count;
    const ax = track.xs[i];
    const ay = track.ys[i];
    const dx = track.xs[j] - ax;
    const dy = track.ys[j] - ay;
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
    );
    const px = ax + dx * t;
    const py = ay + dy * t;
    const offset = Math.hypot(x - px, y - py);
    if (offset < best.offset) {
      best.index = i;
      best.distance = (i + t) * track.spacing;
      best.x = px;
      best.y = py;
      best.offset = offset;
    }
  }
  return best;
}
