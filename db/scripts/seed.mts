// npm run db:seed
// Test records for the local database only.
import {
  databaseUrl,
  describeDatabase,
  isLocalDatabase,
  withClient,
} from "./connection.mts";
import { seedTestData } from "./test-data.mts";

const url = databaseUrl();
if (!isLocalDatabase(url)) {
  console.error(`Refusing to seed ${describeDatabase(url)}: not a local database.`);
  process.exit(1);
}

const count = await withClient(url, seedTestData);
console.log(`Database: ${describeDatabase(url)}`);
console.log(`Seeded ${count} test records.`);
