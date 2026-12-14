/**
 * The player's best time on one leaderboard, as the server has it, so that it
 * always agrees with the leaderboard page.
 */
import { formatTime } from "@/game/render/format";
import { CAR_INFO } from "@/lib/catalog";
import type { CourseId, DirectionId } from "@/lib/courses";
import type { ApiResult, PlayerBest } from "./api";

export type BestState =
  | { state: "loading" }
  | { state: "unavailable" }
  /** `best` is null when the player has no record on this leaderboard. */
  | { state: "ready"; best: PlayerBest | null };

export const LOADING: BestState = { state: "loading" };

export function bestFor(
  answer: ApiResult<{ bests: PlayerBest[] }>,
  course: CourseId,
  direction: DirectionId,
): BestState {
  if (answer.ok) {
    const best = answer.data.bests.find(
      (entry) => entry.course === course && entry.direction === direction,
    );
    return { state: "ready", best: best ?? null };
  }
  // Without a registered name there can be no record.
  if (answer.code === "not_registered") return { state: "ready", best: null };
  // Not "none": the player may well have a time that cannot be read just now.
  return { state: "unavailable" };
}

/** The time and car as shown on screen. */
export function bestLabels(state: BestState): { time: string; car: string } {
  if (state.state === "loading") return { time: "…", car: "…" };
  if (state.state === "unavailable") return { time: "unavailable", car: "unavailable" };
  const { best } = state;
  if (!best) return { time: "none", car: "none" };
  return { time: formatTime(best.totalMs), car: CAR_INFO[best.car].name };
}
