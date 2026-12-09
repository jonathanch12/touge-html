import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetLeaderboards } from "../db/scripts/leaderboards.mts";
import { applyMigrations } from "../db/scripts/migrations.mts";
import { SEED_BOARDS, seedTestData } from "../db/scripts/test-data.mts";
import { CARS, COURSES, DIRECTIONS, SECTION_COUNTS } from "../lib/courses";
import { createTestSchema, testDatabaseUrl } from "./database";

const url = testDatabaseUrl();

describe.skipIf(!url)("database schema", () => {
  let db: Awaited<ReturnType<typeof createTestSchema>>;
  let client: pg.Client;

  beforeAll(async () => {
    db = await createTestSchema(url!, "schema_test");
    client = db.client;
  });
  afterAll(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await client.query("TRUNCATE records, run_tokens, rate_limits, players");
  });

  async function addPlayer(name: string): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO players (name, secret_key_hash, recovery_code_hash)
       VALUES ($1, gen_random_uuid()::text, gen_random_uuid()::text) RETURNING id`,
      [name],
    );
    return rows[0].id;
  }

  function addRecord(
    playerId: string,
    {
      course = "haruna",
      direction = "forward",
      car = "86",
      sections = [30_000, 31_000, 32_000] as (number | null)[],
      total = 93_000,
    } = {},
  ) {
    return client.query(
      `INSERT INTO records (player_id, course, direction, time_of_day, car,
                            section_times_ms, total_ms)
       VALUES ($1, $2, $3, 'day', $4, $5, $6)`,
      [playerId, course, direction, car, sections, total],
    );
  }

  async function count(table: string): Promise<number> {
    const { rows } = await client.query(`SELECT count(*)::int AS count FROM ${table}`);
    return rows[0].count;
  }

  it("does not apply a migration twice", async () => {
    expect(await applyMigrations(client)).toEqual([]);
  });

  it("accepts valid names", async () => {
    for (const name of ["A", "John", "AB 12", "abc123"]) await addPlayer(name);
    expect(await count("players")).toBe(4);
  });

  it.each(["", "   ", " John", "John ", "Takumi7", "a_b", "é"])(
    "rejects the name %j",
    async (name) => {
      await expect(addPlayer(name)).rejects.toThrow("players_name_format");
    },
  );

  it("ignores capitals when comparing names", async () => {
    await addPlayer("John");
    await expect(addPlayer("JOHN")).rejects.toThrow("players_name_unique");
  });

  it("accepts every course, direction and car", async () => {
    const player = await addPlayer("A");
    for (const course of COURSES) {
      for (const direction of DIRECTIONS) {
        const sections = Array<number>(SECTION_COUNTS[course]).fill(30_000);
        const total = 30_000 * sections.length;
        await addRecord(player, { course, direction, sections, total });
      }
    }
    for (const [i, car] of CARS.entries()) {
      await addRecord(await addPlayer(`C${i}`), { car });
    }
    expect(await count("records")).toBe(COURSES.length * DIRECTIONS.length + CARS.length);
  });

  it("allows one record per player, course and direction", async () => {
    const player = await addPlayer("A");
    await addRecord(player);
    await expect(addRecord(player)).rejects.toThrow("records_one_per_player");
  });

  it.each([
    ["an unknown course", { course: "akina" }, "records_course"],
    ["an unknown car", { car: "gtr" }, "records_car"],
    ["a missing section", { sections: [45_000, 48_000] }, "records_section_count"],
    ["a zero section", { sections: [0, 61_000, 32_000] }, "records_sections_positive"],
    ["a null section", { sections: [30_000, 63_000, null] }, "records_"],
    ["a wrong total", { total: 92_999 }, "records_total_is_sum"],
  ])("rejects %s", async (_label, values, constraint) => {
    const player = await addPlayer("A");
    await expect(addRecord(player, values)).rejects.toThrow(constraint);
  });

  it("keeps a player who has a record", async () => {
    const player = await addPlayer("A");
    await addRecord(player);
    await expect(client.query("DELETE FROM players")).rejects.toThrow(
      "records_player_id",
    );
  });

  it("removes run tokens with their player", async () => {
    await client.query(
      `INSERT INTO run_tokens (player_id, course, direction, track_revision)
       VALUES ($1, 'haruna', 'forward', 1)`,
      [await addPlayer("A")],
    );
    await client.query("DELETE FROM players");
    expect(await count("run_tokens")).toBe(0);
  });

  it("resets one course in both directions and leaves the others", async () => {
    const player = await addPlayer("A");
    await addRecord(player, { direction: "forward" });
    await addRecord(player, { direction: "reverse" });
    await addRecord(player, { course: "asagiri" });

    expect(await resetLeaderboards(client, ["haruna"])).toBe(2);
    expect(await count("records")).toBe(1);
    expect(await count("players")).toBe(1);

    expect(await resetLeaderboards(client, COURSES)).toBe(1);
  });

  it("seeds the same test data each time without touching real records", async () => {
    await addRecord(await addPlayer("Real"), {
      course: "lake-haruna",
      sections: [1, 1],
      total: 2,
    });
    await seedTestData(client);
    await seedTestData(client);

    const { rows } = await client.query(
      `SELECT course, direction, count(*)::int AS count FROM records
       GROUP BY course, direction`,
    );
    const counts = new Map(rows.map((r) => [`${r.course}/${r.direction}`, r.count]));
    for (const [course, direction, target] of SEED_BOARDS) {
      expect(counts.get(`${course}/${direction}`) ?? 0).toBe(target);
    }
    const real = await client.query("SELECT 1 FROM players WHERE name = 'Real'");
    expect(real.rowCount).toBe(1);
  });
});
