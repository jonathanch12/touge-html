import { fileURLToPath } from "node:url";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";

/** Loads .env.local. Variables already set in the shell take priority. */
export function loadEnv(): void {
  try {
    process.loadEnvFile(fileURLToPath(new URL("../../.env.local", import.meta.url)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export function databaseUrl(): string {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  return url;
}

/** Host and database name, safe to print: no user or password. */
export function describeDatabase(url: string): string {
  const { host, pathname } = new URL(url);
  return `${pathname.slice(1)} on ${host}`;
}

export function isLocalDatabase(url: string): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
}

function getSslConfig(rawUrl: string) {
  const { hostname } = new URL(rawUrl);
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";

  if (process.env.AIVEN_CA_CERT) {
    return {
      ca: process.env.AIVEN_CA_CERT.replace(/\\n/g, "\n"),
      rejectUnauthorized: true,
    };
  }

  const caPath = path.resolve(process.cwd(), "certs/ca.pem");
  if (!isLocal && fs.existsSync(caPath)) {
    return {
      ca: fs.readFileSync(caPath, "utf8"),
      rejectUnauthorized: true,
    };
  }

  return isLocal ? false : undefined;
}

function stripSslMode(rawUrl: string) {
  const parsed = new URL(rawUrl);
  parsed.searchParams.delete("sslmode");
  return parsed.toString();
}

export async function withClient<T>(
  url: string,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: stripSslMode(url), ssl: getSslConfig(url), });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export async function inTransaction<T>(
  client: pg.Client,
  work: () => Promise<T>,
): Promise<T> {
  await client.query("BEGIN");
  try {
    const result = await work();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
