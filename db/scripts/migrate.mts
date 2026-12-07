// npm run db:migrate
import { databaseUrl, describeDatabase, withClient } from "./connection.mts";
import { applyMigrations } from "./migrations.mts";

const url = databaseUrl();
const applied = await withClient(url, applyMigrations);

console.log(`Database: ${describeDatabase(url)}`);
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Already up to date.");
