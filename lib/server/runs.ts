/** One-time tokens issued when a run starts. */
import type { CourseId, DirectionId } from "@/lib/courses";
import { courseRules } from "./course-rules";
import { query } from "./db";
import { ApiError } from "./errors";

export async function startRun(
  playerId: string,
  course: CourseId,
  direction: DirectionId,
  trackRevision: number,
): Promise<string> {
  // a page left open across a track update would be driving the old layout
  if (courseRules(course, direction).trackRevision !== trackRevision) {
    throw new ApiError("track_outdated");
  }
  await query(
    "DELETE FROM run_tokens WHERE player_id = $1 AND issued_at < now() - interval '1 day'",
    [playerId],
  );
  const { rows } = await query<{ token: string }>(
    `INSERT INTO run_tokens (player_id, course, direction, track_revision)
     VALUES ($1, $2, $3, $4) RETURNING token`,
    [playerId, course, direction, trackRevision],
  );
  return rows[0].token;
}
