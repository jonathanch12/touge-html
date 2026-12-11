/** The only module that opens database connections. */
// a build error if browser code ever imports this module
import "server-only";
import pg from "pg";
import { connectionConfig } from "./connection-config";
import { ApiError } from "./errors";

// kept on globalThis so development reloads do not open a new pool each time
const store = globalThis as typeof globalThis & { tougePool?: pg.Pool };

function pool(): pg.Pool {
  if (store.tougePool) return store.tougePool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set. See .env.example.");
    throw new ApiError("database_unavailable");
  }
  const created = new pg.Pool({
    ...connectionConfig(connectionString),
    max: 5,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
  // an idle connection that drops must not stop the server
  created.on("error", (error) => console.error("Database connection lost:", error));
  store.tougePool = created;
  return created;
}

export function query<Row extends pg.QueryResultRow>(text: string, values?: unknown[]) {
  return pool().query<Row>(text, values);
}

/** Runs `work` in one transaction, rolled back if it throws. */
export async function transaction<T>(
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool().connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => (broken = true));
    throw error;
  } finally {
    client.release(broken);
  }
}

export async function closePool(): Promise<void> {
  await store.tougePool?.end();
  store.tougePool = undefined;
}
