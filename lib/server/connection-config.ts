/**
 * How to connect to DATABASE_URL, shared by the server (lib/server/db.ts) and the
 * scripts (db/scripts/connection.mts). It does not import "server-only", so plain
 * Node can load it too.
 */

export function isLocalDatabase(url: string): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
}

/**
 * Local databases connect as the URL says. Remote databases trust AIVEN_CA_CERT when it
 * is set: a PEM certificate, on one line with \n between lines.
 */
export function connectionConfig(url: string): {
  connectionString: string;
  ssl?: { ca: string; rejectUnauthorized: true };
} {
  const ca = process.env.AIVEN_CA_CERT;
  if (isLocalDatabase(url) || !ca) return { connectionString: url };

  // pg lets the URL's sslmode replace the ssl option, so it is removed here
  const parsed = new URL(url);
  parsed.searchParams.delete("sslmode");
  return {
    connectionString: parsed.toString(),
    ssl: { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true },
  };
}
