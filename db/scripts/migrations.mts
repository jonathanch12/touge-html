import { readdir, readFile } from "node:fs/promises";
import type pg from "pg";
import { inTransaction } from "./connection.mts";

const FOLDER = new URL("../migrations/", import.meta.url);

/**
 * Applies the migration files that have not run yet, in name order.
 * All of them succeed together or none do. Returns the names applied.
 */
export async function applyMigrations(client: pg.Client): Promise<string[]> {
  const files = (await readdir(FOLDER)).filter((name) => name.endsWith(".sql")).sort();

  return inTransaction(client, async () => {
    // stops two migration runs from overlapping
    await client.query("SELECT pg_advisory_xact_lock(hashtext('touge-migrations'))");
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name       text        PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await client.query("ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY");

    const { rows } = await client.query<{ name: string }>(
      "SELECT name FROM schema_migrations",
    );
    const done = new Set(rows.map((row) => row.name));
    const pending = files.filter((name) => !done.has(name));

    for (const name of pending) {
      await client.query(await readFile(new URL(name, FOLDER), "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
    }
    return pending;
  });
}
