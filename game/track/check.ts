/** Checks a layout and measures it, for the tests, the editor and the server. */
import { buildTrack, pointAt, project, type Track, type TrackData } from "./track";

/** Room needed past a point to point line: the car brakes to a stop after the finish. */
export const END_ROOM = 80;
const MAX_LENGTH = 20_000;

/** Distance between two parts of the road that are far apart along it. */
function closestApproach(track: Track) {
  const count = track.xs.length;
  const skip = Math.ceil((track.width * 3) / track.spacing);
  let closest = Infinity;
  let at = 0;
  for (let i = 0; i < count; i++) {
    for (let j = i + skip; j < count; j++) {
      if (track.closed && count - (j - i) < skip) continue;
      const gap = Math.hypot(track.xs[i] - track.xs[j], track.ys[i] - track.ys[j]);
      if (gap < closest) {
        closest = gap;
        at = i * track.spacing;
      }
    }
  }
  return { closest, at };
}

function tightestCorner(track: Track) {
  let radius = Infinity;
  let at = 0;
  const margin = track.closed ? 0 : 8;
  for (let s = margin; s < track.length - margin; s += 4) {
    const turn = pointAt(track, s + 8).heading - pointAt(track, s - 8).heading;
    const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    if (16 / angle < radius) {
      radius = 16 / angle;
      at = s;
    }
  }
  return { radius, at };
}

/** What is wrong with a layout, in words. An empty list means it can be used. */
export function trackProblems(data: TrackData): string[] {
  let track: Track;
  try {
    // checked first, as building a huge road would freeze the editor
    const spread = data.points.reduce(
      (sum, [x, y], i) =>
        i ? sum + Math.hypot(x - data.points[i - 1][0], y - data.points[i - 1][1]) : 0,
      0,
    );
    if (!(spread <= MAX_LENGTH)) return ["The road is too long."];
    track = buildTrack(data, "forward");
  } catch (error) {
    return [(error as Error).message];
  }

  const problems: string[] = [];
  const { closest, at } = closestApproach(track);
  if (closest <= track.width + 2) {
    problems.push(`The road runs into itself about ${Math.round(at)} m along.`);
  }
  const corner = tightestCorner(track);
  if (corner.radius <= track.width / 2 + 3) {
    problems.push(`A corner is too tight about ${Math.round(corner.at)} m along.`);
  }
  if (data.startDistance < 0 || data.startDistance >= track.length) {
    problems.push("The start line is not on the road.");
  }
  if (!data.closed) {
    if (data.startDistance < END_ROOM) {
      problems.push(`Leave at least ${END_ROOM} m of road before the start line.`);
    }
    if (track.length - data.finishDistance! < END_ROOM) {
      problems.push(`Leave at least ${END_ROOM} m of road after the finish line.`);
    }
  }
  return problems;
}

/**
 * The length of the shortest line through each section, using the full road width.
 * No car can cover a section in less distance than this.
 */
export function shortestSections(track: Track): number[] {
  const count = track.xs.length;
  const limit = track.width / 2 - 1;
  const nx: number[] = [];
  const ny: number[] = [];
  for (let i = 0; i < count; i++) {
    const before = track.closed ? (i + count - 1) % count : Math.max(i - 1, 0);
    const after = track.closed ? (i + 1) % count : Math.min(i + 1, count - 1);
    const dx = track.xs[after] - track.xs[before];
    const dy = track.ys[after] - track.ys[before];
    const length = Math.hypot(dx, dy) || 1;
    nx.push(-dy / length);
    ny.push(dx / length);
  }

  // Pull the line tight: move each point towards the middle of its neighbours,
  // only across the road, and no further than the guardrails.
  const offsets = new Array<number>(count).fill(0);
  const x = (i: number) => track.xs[i] + nx[i] * offsets[i];
  const y = (i: number) => track.ys[i] + ny[i] * offsets[i];
  const first = track.closed ? 0 : 1;
  const last = track.closed ? count : count - 1;
  for (let pass = 0; pass < 2000; pass++) {
    for (let i = first; i < last; i++) {
      const a = (i + count - 1) % count;
      const b = (i + 1) % count;
      const target =
        ((x(a) + x(b)) / 2 - track.xs[i]) * nx[i] +
        ((y(a) + y(b)) / 2 - track.ys[i]) * ny[i];
      // over-relaxed, which converges much faster
      const next = offsets[i] + 1.8 * (target - offsets[i]);
      offsets[i] = Math.max(-limit, Math.min(limit, next));
    }
  }

  const along = [0];
  for (let i = 1; i <= (track.closed ? count : count - 1); i++) {
    const j = i % count;
    along.push(along[i - 1] + Math.hypot(x(j) - x(i - 1), y(j) - y(i - 1)));
  }
  // every lap of a loop is the same road
  if (track.closed) return track.sectionEnds.map(() => along[count]);

  const lineAt = (distance: number) => {
    const i = Math.min(Math.floor(distance / track.spacing), count - 2);
    return along[i] + (along[i + 1] - along[i]) * (distance / track.spacing - i);
  };
  const marks = [0, ...track.sectionEnds].map((end) => track.startDistance + end);
  return marks.slice(1).map((mark, i) => lineAt(mark) - lineAt(marks[i]));
}

/** Metres along the road nearest to a point, for placing lines in the editor. */
export function distanceAlong(track: Track, px: number, py: number): number {
  return project(track, px, py).distance;
}
