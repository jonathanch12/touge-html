/**
 * Only the road near the camera is drawn: stroking a whole course on every frame
 * is slow on weak computers.
 */
import type { Track } from "../track/track";

/** Centre line points per piece. */
const PIECE = 24;

export interface Run {
  /** Point indexes; the last may pass the end of a loop. */
  from: number;
  to: number;
}

/** Joined stretches of the road that come within `reach` metres of a point. */
export function visibleRuns(track: Track, x: number, y: number, reach: number): Run[] {
  const count = track.xs.length;
  const segments = track.closed ? count : count - 1;
  const limit = reach + PIECE * track.spacing;
  const runs: Run[] = [];
  for (let from = 0; from < segments; from += PIECE) {
    const to = Math.min(from + PIECE, segments);
    const middle = (from + to) >> 1;
    if (Math.hypot(track.xs[middle] - x, track.ys[middle] - y) > limit) continue;
    const last = runs[runs.length - 1];
    if (last?.to === from) last.to = to;
    else runs.push({ from, to });
  }
  return runs;
}

export function addRun(path: Path2D, track: Track, { from, to }: Run) {
  const count = track.xs.length;
  path.moveTo(track.xs[from], track.ys[from]);
  for (let i = from + 1; i <= to; i++) {
    path.lineTo(track.xs[i % count], track.ys[i % count]);
  }
}
