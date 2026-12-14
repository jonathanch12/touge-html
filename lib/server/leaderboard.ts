/** Reading a leaderboard and submitting finished runs. */
import type pg from "pg";
import {
  LEADERBOARD_SIZE,
  PAGE_SIZE,
  type CarId,
  type CourseId,
  type DirectionId,
  type TimeOfDay,
} from "@/lib/courses";
import { courseRules, type CourseRules } from "./course-rules";
import { query, transaction } from "./db";
import { ApiError, type ApiErrorCode } from "./errors";

/** Fastest first, then the earlier record. Matches the index records_ranking. */
const RANKING = "total_ms, set_at, id";

export interface LeaderboardEntry {
  rank: number;
  name: string;
  car: CarId;
  timeOfDay: TimeOfDay;
  sectionTimesMs: number[];
  totalMs: number;
  setAt: string;
  isYou: boolean;
}

type EntryRow = Omit<LeaderboardEntry, "rank" | "setAt"> & { setAt: Date };

export async function readLeaderboard(
  course: CourseId,
  direction: DirectionId,
  page: number,
  viewerId: string | null,
) {
  const offset = (page - 1) * PAGE_SIZE;
  const [count, entries] = await Promise.all([
    query<{ total: number }>(
      "SELECT count(*)::int AS total FROM records WHERE course = $1 AND direction = $2",
      [course, direction],
    ),
    query<EntryRow>(
      `SELECT p.name, r.car, r.time_of_day AS "timeOfDay",
              r.section_times_ms AS "sectionTimesMs", r.total_ms AS "totalMs",
              r.set_at AS "setAt", COALESCE(r.player_id = $3, false) AS "isYou"
       FROM records r JOIN players p ON p.id = r.player_id
       WHERE r.course = $1 AND r.direction = $2
       ORDER BY r.total_ms, r.set_at, r.id
       LIMIT $4 OFFSET $5`,
      [course, direction, viewerId, PAGE_SIZE, offset],
    ),
  ]);
  const { total } = count.rows[0];
  const records: LeaderboardEntry[] = entries.rows.map((row, i) => ({
    ...row,
    rank: offset + i + 1,
    setAt: row.setAt.toISOString(),
  }));
  return {
    course,
    direction,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
    total,
    records,
  };
}

export interface PlayerBest {
  course: CourseId;
  direction: DirectionId;
  car: CarId;
  totalMs: number;
}

/** A player has at most one record per leaderboard, so each row is a best time. */
export async function readPlayerBests(playerId: string) {
  const { rows } = await query<PlayerBest>(
    `SELECT course, direction, car, total_ms AS "totalMs"
     FROM records WHERE player_id = $1`,
    [playerId],
  );
  return { bests: rows };
}

export interface Submission {
  token: string;
  car: CarId;
  timeOfDay: TimeOfDay;
  sectionTimesMs: number[];
  totalMs: number;
}

export interface SubmissionResult {
  /** `added` and `improved` mean the run was saved. */
  outcome: "added" | "improved" | "unchanged" | "not_qualified";
  /** The player's place on this leaderboard, null if they are not on it. */
  rank: number | null;
}

interface Board {
  playerId: string;
  course: CourseId;
  direction: DirectionId;
}

/**
 * Checks a finished run and applies the top 100 rules. Everything happens in one
 * transaction holding a lock on this leaderboard, so two finishes at the same moment
 * are handled one after the other.
 */
export async function submitRun(
  board: Board,
  run: Submission,
): Promise<SubmissionResult> {
  const rules = courseRules(board.course, board.direction);

  const result = await transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `leaderboard:${board.course}:${board.direction}`,
    ]);
    // locks the player, so the name cannot be removed while the run is saved
    const player = await client.query(
      "UPDATE players SET last_active_at = now() WHERE id = $1",
      [board.playerId],
    );
    if (player.rowCount === 0) throw new ApiError("not_registered");

    // A rejection is returned, not thrown: the token must stay used.
    const rejection = await useToken(client, board, run, rules);
    return rejection ?? applyRun(client, board, run);
  });

  if (typeof result === "string") throw new ApiError(result);
  return result;
}

/** Spends the run token and runs the anti-cheat checks. Returns why a run fails. */
async function useToken(
  client: pg.PoolClient,
  { playerId, course, direction }: Board,
  run: Submission,
  rules: CourseRules,
): Promise<ApiErrorCode | null> {
  const used = await client.query<{
    course: string;
    direction: string;
    track_revision: number;
    elapsed_ms: number;
  }>(
    `UPDATE run_tokens SET used_at = clock_timestamp()
     WHERE token = $1 AND player_id = $2 AND used_at IS NULL
     RETURNING course, direction, track_revision,
       (extract(epoch FROM used_at - issued_at) * 1000)::float8 AS elapsed_ms`,
    [run.token, playerId],
  );
  const token = used.rows[0];
  if (!token) {
    const spent = await client.query(
      "SELECT 1 FROM run_tokens WHERE token = $1 AND player_id = $2",
      [run.token, playerId],
    );
    return spent.rows.length > 0 ? "token_used" : "invalid_token";
  }
  if (token.course !== course || token.direction !== direction) return "token_mismatch";
  if (token.track_revision !== rules.trackRevision) return "track_outdated";

  const sum = run.sectionTimesMs.reduce((total, time) => total + time, 0);
  if (sum !== run.totalMs) return "section_sum";
  if (run.sectionTimesMs.some((time, i) => time < rules.minimumSectionMs[i])) {
    return "below_minimum";
  }
  if (run.totalMs > token.elapsed_ms) return "elapsed_time";
  return null;
}

async function applyRun(
  client: pg.PoolClient,
  { playerId, course, direction }: Board,
  run: Submission,
): Promise<SubmissionResult> {
  const board = [course, direction];
  const values = [
    playerId,
    ...board,
    run.timeOfDay,
    run.car,
    run.sectionTimesMs,
    run.totalMs,
  ];
  const own = await client.query<{ total_ms: number }>(
    "SELECT total_ms FROM records WHERE player_id = $1 AND course = $2 AND direction = $3",
    [playerId, ...board],
  );

  let outcome: SubmissionResult["outcome"];
  if (own.rows[0]) {
    if (run.totalMs < own.rows[0].total_ms) {
      await client.query(
        `UPDATE records
         SET time_of_day = $4, car = $5, section_times_ms = $6, total_ms = $7,
             set_at = clock_timestamp()
         WHERE player_id = $1 AND course = $2 AND direction = $3`,
        values,
      );
      outcome = "improved";
    } else {
      outcome = "unchanged";
    }
  } else {
    // the record in last place, if the leaderboard is full
    const last = await client.query<{ total_ms: number }>(
      `SELECT total_ms FROM records WHERE course = $1 AND direction = $2
       ORDER BY ${RANKING} OFFSET $3 LIMIT 1`,
      [...board, LEADERBOARD_SIZE - 1],
    );
    if (last.rows[0] && run.totalMs >= last.rows[0].total_ms) {
      return { outcome: "not_qualified", rank: null };
    }
    await client.query(
      `INSERT INTO records (player_id, course, direction, time_of_day, car,
                            section_times_ms, total_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      values,
    );
    await client.query(
      `DELETE FROM records WHERE id IN (
         SELECT id FROM records WHERE course = $1 AND direction = $2
         ORDER BY ${RANKING} OFFSET $3
       )`,
      [...board, LEADERBOARD_SIZE],
    );
    outcome = "added";
  }

  const place = await client.query<{ rank: number }>(
    `SELECT rank FROM (
       SELECT player_id, (row_number() OVER (ORDER BY ${RANKING}))::int AS rank
       FROM records WHERE course = $1 AND direction = $2
     ) AS ranked WHERE player_id = $3`,
    [...board, playerId],
  );
  return { outcome, rank: place.rows[0].rank };
}
