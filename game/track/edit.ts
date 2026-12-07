/** The changes the track editor makes to track data. */
import { END_ROOM } from "./check";
import { buildTrack, type Track, type TrackData } from "./track";

type Point = [number, number];

/**
 * The road's shape, whatever state the lines are in. Null if there are too few points.
 */
export function previewTrack(data: TrackData): Track | null {
  try {
    return buildTrack(
      {
        ...data,
        laps: 1,
        startDistance: 0,
        sectionDistances: [1, 2],
        finishDistance: 3,
      },
      "forward",
    );
  } catch {
    return null;
  }
}

/** Puts the lines in standard places: ends clear, and sections of equal length. */
export function placeLines(data: TrackData): TrackData {
  const track = previewTrack(data);
  if (!track) return data;
  if (data.closed) return { ...data, startDistance: Math.min(60, track.length / 4) };
  const start = END_ROOM + 10;
  const finish = Math.floor(track.length - start);
  const third = (finish - start) / 3;
  return {
    ...data,
    startDistance: start,
    sectionDistances: [Math.round(start + third), Math.round(start + third * 2)],
    finishDistance: finish,
  };
}

/** Switches between a loop and point to point, keeping only the fields that apply. */
export function setClosed(data: TrackData, closed: boolean): TrackData {
  const { id, name, revision, width, points, startDistance } = data;
  const shared = { id, name, revision, closed, width };
  return placeLines(
    closed
      ? { ...shared, laps: 2, startDistance, points }
      : { ...shared, startDistance, points },
  );
}

/** Adds a point between the two neighbouring control points that are nearest. */
export function insertPoint(data: TrackData, point: Point): TrackData {
  const { points } = data;
  const segments = data.closed ? points.length : points.length - 1;
  let best = points.length;
  let shortest = Infinity;
  for (let i = 0; i < segments; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(
      0,
      Math.min(
        1,
        ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    const gap = Math.hypot(point[0] - a[0] - dx * t, point[1] - a[1] - dy * t);
    if (gap < shortest) {
      shortest = gap;
      best = i + 1;
    }
  }
  return { ...data, points: points.toSpliced(best, 0, point) };
}

/** The text of a track file, with one control point to a line. */
export function formatTrack(data: TrackData): string {
  const { points, ...rest } = data;
  const fields = Object.entries(rest).map(
    ([key, value]) =>
      `  ${JSON.stringify(key)}: ${JSON.stringify(value).replaceAll(",", ", ")}`,
  );
  const list = points.map(([x, y]) => `    [${x}, ${y}]`).join(",\n");
  return `{\n${fields.join(",\n")},\n  "points": [\n${list}\n  ]\n}\n`;
}

/** Reads a track file. Throws with a reason if it is not one. */
export function parseTrack(text: string): TrackData {
  const data = JSON.parse(text) as TrackData;
  const numbers = [data?.revision, data?.width, data?.startDistance];
  const isPoint = (p: unknown) =>
    Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n));
  if (
    typeof data?.id !== "string" ||
    typeof data.name !== "string" ||
    typeof data.closed !== "boolean" ||
    !numbers.every((n) => Number.isFinite(n)) ||
    !Array.isArray(data.points) ||
    !data.points.every(isPoint)
  ) {
    throw new Error("This is not a track file.");
  }
  return data;
}
