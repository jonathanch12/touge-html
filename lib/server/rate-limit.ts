/** Fixed-window request limits, counted in the database so all servers share them. */
import { query } from "./db";
import { ApiError } from "./errors";

export const RATE_LIMITS = {
  claimName: { limit: 20, windowSeconds: 3600 },
  recoverName: { limit: 10, windowSeconds: 3600 },
  startRun: { limit: 60, windowSeconds: 60 },
  submitRun: { limit: 20, windowSeconds: 60 },
} as const;

/** Counts one request and throws `rate_limited` once over the limit. */
export async function rateLimit(
  action: keyof typeof RATE_LIMITS,
  subject: string,
): Promise<void> {
  const { limit, windowSeconds } = RATE_LIMITS[action];
  const { rows } = await query<{ hits: number; retry_after: number }>(
    `INSERT INTO rate_limits (action, subject, window_start)
     VALUES ($1, $2,
             to_timestamp(floor(extract(epoch FROM now()) / $3::int) * $3::int))
     ON CONFLICT (action, subject, window_start)
       DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits,
       ceil(extract(epoch FROM window_start - now()) + $3::int)::int AS retry_after`,
    [action, subject, windowSeconds],
  );
  const { hits, retry_after } = rows[0];
  // the first request of a window is a good moment to drop old counters
  if (hits === 1) {
    await query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'");
  }
  if (hits > limit) throw new ApiError("rate_limited", Math.max(1, retry_after));
}
