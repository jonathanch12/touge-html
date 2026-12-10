// npm run db:remove-player -- <name> [--yes]
//   Removes a player and their records, for example an offensive name the filter missed.
//   Without --yes it only reports what would be deleted.
// npm run db:remove-player -- --flagged
//   Lists claimed names that the current filter would refuse. Changes nothing.
import { isNameAllowed } from "../../lib/name-filter.ts";
import {
  databaseUrl,
  describeDatabase,
  inTransaction,
  withClient,
} from "./connection.mts";

const args = process.argv.slice(2);
const confirmed = args.includes("--yes");
const targets = args.filter((arg) => arg !== "--yes");
const [target] = targets;

if (targets.length !== 1 || (target === "--flagged" && confirmed)) {
  console.error("Usage: npm run db:remove-player -- <name> [--yes]");
  console.error("       npm run db:remove-player -- --flagged");
  process.exit(1);
}

const url = databaseUrl();
console.log(`Database: ${describeDatabase(url)}`);

await withClient(url, async (client) => {
  if (target === "--flagged") {
    const { rows } = await client.query<{ name: string; records: number }>(
      `SELECT p.name, count(r.player_id)::int AS records
       FROM players p LEFT JOIN records r ON r.player_id = p.id
       GROUP BY p.id ORDER BY p.name`,
    );
    const flagged = rows.filter((row) => !isNameAllowed(row.name));
    for (const row of flagged) console.log(`${row.name}  (${row.records} records)`);
    console.log(`${flagged.length} of ${rows.length} names would be refused today.`);
    return;
  }

  const { rows } = await client.query<{ id: string; name: string; records: number }>(
    `SELECT p.id, p.name, count(r.player_id)::int AS records
     FROM players p LEFT JOIN records r ON r.player_id = p.id
     WHERE lower(p.name) = lower($1) GROUP BY p.id`,
    [target.trim()],
  );
  const player = rows[0];
  if (!player) {
    console.log(`No player is named "${target}". Nothing changed.`);
    return;
  }
  if (!confirmed) {
    console.log(`"${player.name}" and ${player.records} records would be deleted.`);
    console.log("Run again with --yes to delete them. Nothing changed.");
    return;
  }

  await inTransaction(client, async () => {
    // records block the player's deletion; run tokens go with the player
    await client.query("DELETE FROM records WHERE player_id = $1", [player.id]);
    await client.query("DELETE FROM players WHERE id = $1", [player.id]);
  });
  console.log(`Deleted "${player.name}" and ${player.records} records.`);
  console.log("The name is free again, and its recovery code no longer works.");
});
