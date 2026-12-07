import type pg from "pg";
import type { CourseId } from "../../lib/courses.ts";
import { inTransaction } from "./connection.mts";

/**
 * Deletes the records of the given courses, both directions, and their run tokens,
 * so a run started before the reset cannot be submitted. Players are kept.
 */
export async function resetLeaderboards(
  client: pg.Client,
  courses: readonly CourseId[],
): Promise<number> {
  return inTransaction(client, async () => {
    await client.query("DELETE FROM run_tokens WHERE course = ANY($1)", [courses]);
    const deleted = await client.query("DELETE FROM records WHERE course = ANY($1)", [
      courses,
    ]);
    return deleted.rowCount ?? 0;
  });
}
