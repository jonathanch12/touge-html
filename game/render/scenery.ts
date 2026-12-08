/**
 * Where things stand beside the road. Everything is outside the guardrails, so
 * it never affects driving. Placement is worked out from the track, so a course
 * looks the same every time and in both directions.
 */
import { pointAt, type Track } from "../track/track";
import type { Theme, TreeKind } from "./theme";

export interface Item {
  x: number;
  y: number;
  radius: number;
  kind: TreeKind;
  variant: number;
}

export interface Spot {
  x: number;
  y: number;
}

export interface Sign extends Spot {
  /** Direction of travel at the sign. */
  heading: number;
  /** -1 for a left-hand corner, 1 for a right-hand one. */
  turn: number;
}

export interface Scenery {
  trees: Chunks<Item>;
  tufts: Chunks<Spot>;
  patches: Chunks<Spot & { radius: number }>;
  reflectors: Chunks<Spot>;
  mist: Chunks<Spot & { radius: number }>;
  boats: (Spot & { heading: number })[];
  signs: Sign[];
}

/** Items grouped in squares, so that only those near the camera are drawn. */
export const CHUNK = 48;
export type Chunks<T> = Map<string, T[]>;

function add<T extends Spot>(chunks: Chunks<T>, item: T) {
  const key = `${Math.floor(item.x / CHUNK)},${Math.floor(item.y / CHUNK)}`;
  const list = chunks.get(key);
  if (list) list.push(item);
  else chunks.set(key, [item]);
}

export function forNear<T>(
  chunks: Chunks<T>,
  x: number,
  y: number,
  reach: number,
  visit: (item: T) => void,
) {
  for (
    let i = Math.floor((x - reach) / CHUNK);
    i <= Math.floor((x + reach) / CHUNK);
    i++
  ) {
    for (
      let j = Math.floor((y - reach) / CHUNK);
      j <= Math.floor((y + reach) / CHUNK);
      j++
    ) {
      chunks.get(`${i},${j}`)?.forEach(visit);
    }
  }
}

/** A repeatable number from 0 to 1 for a grid square. */
function hash(i: number, j: number, salt: number): number {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const NEAR = 16;

/** Distance from a point to the road's centre line, if within `limit`. */
function roadDistance(track: Track) {
  const cells = new Map<string, number[]>();
  track.xs.forEach((x, i) => {
    const key = `${Math.floor(x / NEAR)},${Math.floor(track.ys[i] / NEAR)}`;
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  });
  return (x: number, y: number, limit: number) => {
    let best = Infinity;
    const span = Math.ceil(limit / NEAR);
    const column = Math.floor(x / NEAR);
    const row = Math.floor(y / NEAR);
    for (let i = column - span; i <= column + span; i++) {
      for (let j = row - span; j <= row + span; j++) {
        for (const k of cells.get(`${i},${j}`) ?? []) {
          best = Math.min(best, Math.hypot(x - track.xs[k], y - track.ys[k]));
        }
      }
    }
    return best;
  };
}

/** Whether a point is surrounded by a closed course. */
export function insideLoop(track: Track, x: number, y: number): boolean {
  let inside = false;
  const { xs, ys } = track;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    if (ys[i] > y !== ys[j] > y) {
      const cross = xs[i] + ((y - ys[i]) / (ys[j] - ys[i])) * (xs[j] - xs[i]);
      if (x < cross) inside = !inside;
    }
  }
  return inside;
}

/** Metres between the middle of the road and the water. */
export const SHORE = 24;
/** Scenery reaches about this far from the road. */
const SPREAD = 110;
const GRID = 8;
/** Distances beyond this make no difference to what is placed. */
const CLOSE = SHORE + 20;

/** Squares within about SPREAD of the road. */
function surroundings(track: Track) {
  const size = SPREAD / 4;
  const cells = new Set<string>();
  for (let k = 0; k < track.xs.length; k += 8) {
    const column = Math.floor(track.xs[k] / size);
    const row = Math.floor(track.ys[k] / size);
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) cells.add(`${column + i},${row + j}`);
    }
  }
  return (x: number, y: number) =>
    cells.has(`${Math.floor(x / size)},${Math.floor(y / size)}`);
}

function pick(mix: Theme["mix"], roll: number): TreeKind {
  let left = roll * mix.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [kind, weight] of mix) {
    left -= weight;
    if (left <= 0) return kind;
  }
  return mix[0][0];
}

export function buildScenery(track: Track, theme: Theme): Scenery {
  const scenery: Scenery = {
    trees: new Map(),
    tufts: new Map(),
    patches: new Map(),
    reflectors: new Map(),
    mist: new Map(),
    boats: [],
    signs: [],
  };
  const distance = roadDistance(track);
  const surrounded = surroundings(track);
  const half = track.width / 2;
  const salt = [...track.id].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) | 0;

  const minX = Math.min(...track.xs) - SPREAD;
  const maxX = Math.max(...track.xs) + SPREAD;
  const minY = Math.min(...track.ys) - SPREAD;
  const maxY = Math.max(...track.ys) + SPREAD;

  for (let i = Math.floor(minX / GRID); i <= Math.ceil(maxX / GRID); i++) {
    for (let j = Math.floor(minY / GRID); j <= Math.ceil(maxY / GRID); j++) {
      const random = (n: number) => hash(i, j, salt + n);
      const x = (i + random(1)) * GRID;
      const y = (j + random(2)) * GRID;
      if (!surrounded(x, y)) continue;
      /** Infinity when well away from the road. */
      const away = distance(x, y, CLOSE);

      if (theme.lake && insideLoop(track, x, y) && away > SHORE - 5) {
        if (away > SHORE + 20 && random(3) < 0.006) {
          scenery.boats.push({ x, y, heading: random(4) * Math.PI * 2 });
        }
        continue;
      }

      if (random(10) < 0.07) {
        add(scenery.patches, { x, y, radius: 4 + random(11) * 7 });
      }
      if (random(12) < 0.35 && away > half + 4) add(scenery.tufts, { x, y });
      if (theme.mist && random(13) < 0.012) {
        add(scenery.mist, { x, y, radius: 12 + random(14) * 14 });
      }

      // Clumps: neighbouring squares share a tendency to be wooded.
      const clump = hash(Math.floor(i / 4), Math.floor(j / 4), salt + 20);
      if (random(5) > theme.density * (0.35 + 1.3 * clump)) continue;
      const kind = pick(theme.mix, random(6));
      const radius =
        kind === "bush" || kind === "rock" ? 1 + random(7) * 0.9 : 2.2 + random(7) * 1.6;
      // Nothing may hang over the guardrail.
      if (away < half + radius + 2) continue;
      add(scenery.trees, { x, y, radius, kind, variant: Math.floor(random(8) * 2) });
    }
  }

  // Reflectors along both guardrails, used at night.
  for (let at = 0; at < track.length; at += 10) {
    const point = pointAt(track, at);
    for (const side of [-1, 1]) {
      const x = point.x - Math.sin(point.heading) * side * (half + 0.45);
      const y = point.y + Math.cos(point.heading) * side * (half + 0.45);
      if (distance(x, y, half + 2) > half - 0.2) add(scenery.reflectors, { x, y });
    }
  }

  // Arrow boards on the outside of sharp corners.
  let waitUntil = 0;
  for (let at = 0; at < track.length; at += 4) {
    if (at < waitUntil) continue;
    const bend = Math.sin(
      pointAt(track, at + 10).heading - pointAt(track, at - 10).heading,
    );
    if (Math.abs(bend) < 0.55) continue;
    const point = pointAt(track, at);
    const turn = Math.sign(bend);
    const x = point.x + Math.sin(point.heading) * turn * (half + 2.2);
    const y = point.y - Math.cos(point.heading) * turn * (half + 2.2);
    if (distance(x, y, half + 4) < half + 1.5) continue;
    scenery.signs.push({ x, y, heading: point.heading, turn });
    waitUntil = at + 16;
  }

  // Keep trees from hiding the signs.
  for (const list of scenery.trees.values()) {
    for (let k = list.length - 1; k >= 0; k--) {
      const tree = list[k];
      if (
        scenery.signs.some(
          (sign) => Math.hypot(tree.x - sign.x, tree.y - sign.y) < tree.radius + 1.5,
        )
      ) {
        list.splice(k, 1);
      }
    }
  }
  return scenery;
}
