/** Player names and identity. */
import { query, transaction } from "./db";
import { ApiError } from "./errors";
import { formatRecoveryCode, hash, newRecoveryCode, newSecretKey } from "./keys";

/** A name with no records is freed after this long without activity. */
export const INACTIVE_DAYS = 30;

export interface Player {
  id: string;
  name: string;
}

export interface Credentials {
  name: string;
  secretKey: string;
  recoveryCode: string;
}

/** The player holding this key, marked as active now. Null if there is none. */
export async function findPlayer(secretKey: string | null): Promise<Player | null> {
  if (!secretKey) return null;
  const { rows } = await query<Player>(
    `UPDATE players SET last_active_at = now()
     WHERE secret_key_hash = $1 RETURNING id, name`,
    [hash(secretKey)],
  );
  return rows[0] ?? null;
}

export async function requirePlayer(secretKey: string | null): Promise<Player> {
  const player = await findPlayer(secretKey);
  if (!player) throw new ApiError("not_registered");
  return player;
}

/** The player's id without marking them active: viewing is not activity. */
export async function peekPlayerId(secretKey: string | null): Promise<string | null> {
  if (!secretKey) return null;
  const { rows } = await query<{ id: string }>(
    "SELECT id FROM players WHERE secret_key_hash = $1",
    [hash(secretKey)],
  );
  return rows[0]?.id ?? null;
}

/**
 * Claims a name that is free, or held by an inactive player with no records, who is
 * then removed. `name` must already be normalised.
 */
export async function claimName(name: string): Promise<Credentials> {
  const secretKey = newSecretKey();
  const recoveryCode = newRecoveryCode();

  return transaction(async (client) => {
    // the row lock holds back a submission by the current owner until we decide
    const holder = await client.query<{ id: string; inactive: boolean }>(
      `SELECT id, last_active_at <= now() - make_interval(days => $2) AS inactive
       FROM players WHERE lower(name) = lower($1) FOR UPDATE`,
      [name, INACTIVE_DAYS],
    );
    if (holder.rows[0]) {
      const { id, inactive } = holder.rows[0];
      const records = await client.query(
        "SELECT 1 FROM records WHERE player_id = $1 LIMIT 1",
        [id],
      );
      if (!inactive || records.rows.length > 0) throw new ApiError("name_taken");
      await client.query("DELETE FROM players WHERE id = $1", [id]);
    }

    const created = await client.query(
      `INSERT INTO players (name, secret_key_hash, recovery_code_hash)
       VALUES ($1, $2, $3) ON CONFLICT (lower(name)) DO NOTHING`,
      [name, hash(secretKey), hash(recoveryCode)],
    );
    // someone else claimed it a moment ago
    if (created.rowCount === 0) throw new ApiError("name_taken");

    return { name, secretKey, recoveryCode: formatRecoveryCode(recoveryCode) };
  });
}

/**
 * Moves a name to the caller. The old key and the used code stop working, so the
 * previous browser loses the name. `code` must already be normalised.
 */
export async function recoverName(code: string): Promise<Credentials> {
  const secretKey = newSecretKey();
  const recoveryCode = newRecoveryCode();
  const { rows } = await query<{ name: string }>(
    `UPDATE players
     SET secret_key_hash = $2, recovery_code_hash = $3, last_active_at = now()
     WHERE recovery_code_hash = $1 RETURNING name`,
    [hash(code), hash(secretKey), hash(recoveryCode)],
  );
  if (!rows[0]) throw new ApiError("invalid_recovery_code");
  return {
    name: rows[0].name,
    secretKey,
    recoveryCode: formatRecoveryCode(recoveryCode),
  };
}
