import type pg from "pg";
import {
  CARS,
  SECTION_COUNTS,
  TIMES_OF_DAY,
  type CourseId,
  type DIRECTIONS,
} from "../../lib/courses.ts";
import { inTransaction } from "./connection.mts";

/** Marks test players. Real key hashes are hex, so they can never start with this. */
const SEED_PREFIX = "seed:";

/** How many records each test leaderboard gets, chosen to cover the edge cases. */
export const SEED_BOARDS: [CourseId, (typeof DIRECTIONS)[number], number][] = [
  ["lake-haruna", "forward", 100], // full: 10 pages
  ["lake-haruna", "reverse", 99], // one place left
  ["haruna", "forward", 25], // partly filled
  ["haruna", "reverse", 11], // just over one page
  ["asagiri", "forward", 10], // exactly one page
  ["asagiri", "reverse", 1],
  ["hazaka", "forward", 100],
  ["hazaka", "reverse", 0], // empty
];

const PLAYER_COUNT = 100;

/** Section times for the record ranked `rank` (from 0). Ranks 3 and 4 tie. */
function sectionTimes(course: CourseId, rank: number): number[] {
  const step = rank === 4 ? 3 : rank;
  const count = SECTION_COUNTS[course];
  const base = course === "lake-haruna" ? 52_000 : 30_000;
  return Array.from({ length: count }, (_, i) => base + i * 250 + step * 137);
}

/**
 * Replaces any earlier test data with players T001 to T100 and their records.
 * Real players and records are not touched, and no board is filled past its target.
 */
export async function seedTestData(client: pg.Client): Promise<number> {
  return inTransaction(client, async () => {
    const seeded = "SELECT id FROM players WHERE starts_with(secret_key_hash, $1)";
    await client.query(`DELETE FROM records WHERE player_id IN (${seeded})`, [
      SEED_PREFIX,
    ]);
    await client.query(`DELETE FROM players WHERE id IN (${seeded})`, [SEED_PREFIX]);

    const players: string[] = [];
    for (let n = 1; n <= PLAYER_COUNT; n++) {
      const tag = String(n).padStart(3, "0");
      // a real player may already hold the name, in which case it is skipped
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO players (name, secret_key_hash, recovery_code_hash)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id`,
        [`T${tag}`, `${SEED_PREFIX}key:${tag}`, `${SEED_PREFIX}code:${tag}`],
      );
      if (rows[0]) players.push(rows[0].id);
    }

    const start = Date.now() - 24 * 60 * 60 * 1000;
    let total = 0;
    for (const [course, direction, target] of SEED_BOARDS) {
      const { rows } = await client.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM records WHERE course = $1 AND direction = $2",
        [course, direction],
      );
      const wanted = Math.max(0, Math.min(target - rows[0].count, players.length));

      for (let rank = 0; rank < wanted; rank++) {
        const times = sectionTimes(course, rank);
        await client.query(
          `INSERT INTO records (player_id, course, direction, time_of_day, car,
                                section_times_ms, total_ms, set_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            players[rank],
            course,
            direction,
            TIMES_OF_DAY[rank % TIMES_OF_DAY.length],
            CARS[rank % CARS.length],
            times,
            times.reduce((sum, time) => sum + time, 0),
            new Date(start + rank * 60_000),
          ],
        );
        total++;
      }
    }
    return total;
  });
}
