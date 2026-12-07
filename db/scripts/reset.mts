// npm run db:reset -- <course> | --all   [--yes]
// Without --yes it only reports what would be deleted.
import { COURSES, type CourseId } from "../../lib/courses.ts";
import { databaseUrl, describeDatabase, withClient } from "./connection.mts";
import { resetLeaderboards } from "./leaderboards.mts";

const args = process.argv.slice(2);
const confirmed = args.includes("--yes");
const targets = args.filter((arg) => arg !== "--yes");
const [target] = targets;

if (
  targets.length !== 1 ||
  (target !== "--all" && !COURSES.includes(target as CourseId))
) {
  console.error(`Usage: npm run db:reset -- <${COURSES.join("|")}|--all> [--yes]`);
  process.exit(1);
}

const courses = target === "--all" ? COURSES : [target as CourseId];
const url = databaseUrl();

console.log(`Database: ${describeDatabase(url)}`);
console.log(`Courses (both directions): ${courses.join(", ")}`);

await withClient(url, async (client) => {
  if (!confirmed) {
    const { rows } = await client.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM records WHERE course = ANY($1)",
      [courses],
    );
    console.log(`${rows[0].count} records would be deleted. Nothing changed.`);
    console.log("Run again with --yes to delete them.");
    return;
  }
  console.log(`Deleted ${await resetLeaderboards(client, courses)} records.`);
});
