import pg from "pg";
import { loadEnv } from "../db/scripts/connection.mts";
import { applyMigrations } from "../db/scripts/migrations.mts";

/**
 * TEST_DATABASE_URL, or DATABASE_URL with `_test` added to the database name.
 * Undefined when neither is set, so database tests are skipped.
 */
export function testDatabaseUrl(): string | undefined {
  loadEnv();
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  if (!process.env.DATABASE_URL) return undefined;
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `${url.pathname}_test`;
  return url.toString();
}

/** A connection to a newly migrated, empty schema of its own in the test database. */
export async function createTestSchema(url: string, schema: string) {
  if (!new URL(url).pathname.endsWith("_test")) {
    throw new Error("The test database name must end in _test");
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.query(`SET search_path TO ${schema}`);
  await applyMigrations(client);

  return {
    client,
    async drop() {
      await client.query(`DROP SCHEMA ${schema} CASCADE`);
      await client.end();
    },
  };
}
