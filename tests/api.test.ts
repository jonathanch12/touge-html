/** The route handlers, called directly against the test database. */
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as board from "@/app/api/leaderboard/[course]/[direction]/route";
import * as me from "@/app/api/players/me/route";
import * as mine from "@/app/api/players/me/bests/route";
import * as recover from "@/app/api/players/recover/route";
import * as players from "@/app/api/players/route";
import * as runs from "@/app/api/runs/route";
import { closePool } from "@/lib/server/db";
import { RATE_LIMITS } from "@/lib/server/rate-limit";
import { seedTestData } from "../db/scripts/test-data.mts";
import { createTestSchema, testDatabaseUrl } from "./database";

const url = testDatabaseUrl();
const SCHEMA = "api_test";

interface Options {
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
}

function request(method: string, path: string, options: Options = {}): Request {
  const { body, cookie, headers = {} } = options;
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function read(response: Response) {
  const body = await response.json();
  return {
    status: response.status,
    body,
    code: body.error?.code as string | undefined,
    cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
    headers: response.headers,
  };
}

const claim = async (name: unknown, options: Options = {}) =>
  read(
    await players.POST(
      request("POST", "/api/players", { body: { name }, ...options }),
      {},
    ),
  );

const whoAmI = async (cookie?: string) =>
  read(await me.GET(request("GET", "/api/players/me", { cookie }), {}));

const bestsOf = async (cookie?: string) =>
  read(await mine.GET(request("GET", "/api/players/me/bests", { cookie }), {}));

const restore = async (recoveryCode: unknown) =>
  read(
    await recover.POST(
      request("POST", "/api/players/recover", { body: { recoveryCode } }),
      {},
    ),
  );

const start = async (cookie: string, body: object = {}) =>
  read(
    await runs.POST(
      request("POST", "/api/runs", {
        cookie,
        body: {
          course: "lake-haruna",
          direction: "forward",
          trackRevision: 1,
          ...body,
        },
      }),
      {},
    ),
  );

const context = (course: string, direction: string) => ({
  params: Promise.resolve({ course, direction }),
});

const list = async (
  course = "lake-haruna",
  direction = "forward",
  query = "",
  cookie?: string,
) =>
  read(
    await board.GET(
      request("GET", `/api/leaderboard/${course}/${direction}${query}`, { cookie }),
      context(course, direction),
    ),
  );

const post = async (cookie: string, body: object, direction = "forward") =>
  read(
    await board.POST(
      request("POST", `/api/leaderboard/lake-haruna/${direction}`, { cookie, body }),
      context("lake-haruna", direction),
    ),
  );

describe.skipIf(!url)("API", () => {
  let db: Awaited<ReturnType<typeof createTestSchema>>;
  let sql: pg.Client;
  let apiUrl: string;

  beforeAll(async () => {
    db = await createTestSchema(url!, SCHEMA);
    sql = db.client;
    const target = new URL(url!);
    target.searchParams.set("options", `-c search_path=${SCHEMA}`);
    apiUrl = target.toString();
    process.env.DATABASE_URL = apiUrl;
  });
  afterAll(async () => {
    await closePool();
    await db?.drop();
  });
  beforeEach(async () => {
    await sql.query("TRUNCATE records, run_tokens, rate_limits, players");
  });

  async function count(from: string): Promise<number> {
    const { rows } = await sql.query(`SELECT count(*)::int AS count FROM ${from}`);
    return rows[0].count;
  }

  /** A registered player; returns their cookie. */
  async function join(name: string): Promise<string> {
    const response = await claim(name);
    expect(response.status).toBe(201);
    return response.cookie;
  }

  /** A token that looks as if the run started ten minutes ago. */
  async function token(cookie: string, direction = "forward"): Promise<string> {
    const { body } = await start(cookie, { direction });
    await sql.query(
      "UPDATE run_tokens SET issued_at = issued_at - interval '10 minutes' WHERE token = $1",
      [body.token],
    );
    return body.token;
  }

  const run = (first: number, second: number) => ({
    car: "86",
    timeOfDay: "day",
    sectionTimesMs: [first, second],
    totalMs: first + second,
  });

  /** Starts and submits a run of the given total. */
  async function finish(cookie: string, totalMs: number, direction = "forward") {
    const first = Math.floor(totalMs / 2);
    return post(
      cookie,
      { token: await token(cookie, direction), ...run(first, totalMs - first) },
      direction,
    );
  }

  const age = (name: string, days: number) =>
    sql.query(
      "UPDATE players SET last_active_at = now() - make_interval(days => $2) WHERE name = $1",
      [name, days],
    );

  describe("claiming a name", () => {
    it("saves the trimmed name and sets a protected cookie", async () => {
      const response = await claim("  John ");
      expect(response.status).toBe(201);
      expect(response.body.name).toBe("John");
      expect(response.body.recoveryCode).toMatch(/^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/);
      expect(response.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Lax/);

      // neither the key nor the code is stored as sent
      const { rows } = await sql.query("SELECT * FROM players");
      const stored = JSON.stringify(rows);
      expect(stored).not.toContain(response.cookie.split("=")[1]);
      expect(stored).not.toContain(response.body.recoveryCode.replaceAll("-", ""));
    });

    it.each(["", "   ", "Takumi7", "a_b", 42, null])("refuses %j", async (name) => {
      const response = await claim(name);
      expect([response.status, response.code]).toEqual([400, "invalid_name"]);
    });

    it("refuses an offensive name, also one written with digits", async () => {
      for (const name of ["fuck", "5h1t"]) {
        const response = await claim(name);
        expect([response.status, response.code]).toEqual([400, "name_not_allowed"]);
      }
      const { rows } = await sql.query("SELECT 1 FROM players");
      expect(rows).toHaveLength(0);
    });

    it("refuses a body that is not a JSON object", async () => {
      for (const body of ["{", "[]", "null"]) {
        expect((await claim("A", { body })).code).toBe("invalid_request");
      }
      const form = await claim("A", { headers: { "content-type": "text/plain" } });
      expect(form.code).toBe("invalid_request");
    });

    it("refuses a taken name, ignoring capitals", async () => {
      await join("John");
      const response = await claim("JOHN");
      expect([response.status, response.code]).toEqual([409, "name_taken"]);
    });

    it("refuses a second name for the same browser", async () => {
      const cookie = await join("John");
      expect((await claim("Other", { cookie })).code).toBe("already_registered");
    });

    it("gives an expired name to a new player", async () => {
      const old = await join("John");
      await age("John", 31);
      expect((await claim("john")).status).toBe(201);
      expect(await count("players")).toBe(1);
      expect((await whoAmI(old)).code).toBe("not_registered");
    });

    it("keeps a name used within 30 days", async () => {
      await join("John");
      await age("John", 29);
      expect((await claim("John")).code).toBe("name_taken");
    });

    it("keeps an inactive name that has a record", async () => {
      await finish(await join("John"), 110_000);
      await age("John", 400);
      expect((await claim("John")).code).toBe("name_taken");
    });

    it("gives a name claimed twice at once to one player", async () => {
      const results = await Promise.all([claim("John"), claim("john")]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    });

    it("limits claims from one address", async () => {
      const headers = { "x-forwarded-for": "203.0.113.5" };
      for (let i = 0; i < RATE_LIMITS.claimName.limit; i++) {
        await claim(`A${i}`, { headers });
      }
      const response = await claim("Last", { headers });
      expect([response.status, response.code]).toEqual([429, "rate_limited"]);
      expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      const elsewhere = { "x-forwarded-for": "203.0.113.6" };
      expect((await claim("Last", { headers: elsewhere })).status).toBe(201);
    });
  });

  describe("returning and recovering", () => {
    it("returns the player and marks them active", async () => {
      const cookie = await join("John");
      await age("John", 10);
      const response = await whoAmI(cookie);
      expect(response.body).toEqual({ name: "John" });
      expect(response.cookie).toBe(cookie);
      expect(await count("players WHERE last_active_at < now() - interval '1 day'")).toBe(
        0,
      );
    });

    it("does not recognise a missing or unknown key", async () => {
      for (const cookie of [undefined, "touge_key=nonsense"]) {
        const response = await whoAmI(cookie);
        expect([response.status, response.code]).toEqual([401, "not_registered"]);
      }
    });

    it("restores a name once per code", async () => {
      const first = await claim("John");
      const typed = ` ${first.body.recoveryCode.toLowerCase().replaceAll("-", " ")} `;
      const second = await restore(typed);

      expect(second.body.name).toBe("John");
      expect(second.body.recoveryCode).not.toBe(first.body.recoveryCode);
      expect((await whoAmI(second.cookie)).body.name).toBe("John");
      expect((await whoAmI(first.cookie)).code).toBe("not_registered");
      expect((await restore(first.body.recoveryCode)).code).toBe("invalid_recovery_code");
      expect((await restore(second.body.recoveryCode)).status).toBe(200);
    });

    it("limits recovery attempts", async () => {
      for (let i = 0; i < RATE_LIMITS.recoverName.limit; i++) await restore("wrong");
      expect((await restore("wrong")).code).toBe("rate_limited");
    });
  });

  describe("starting a run", () => {
    it("issues a different token each time", async () => {
      const cookie = await join("John");
      const [a, b] = [await start(cookie), await start(cookie)];
      expect(a.status).toBe(201);
      expect(a.body.token).not.toBe(b.body.token);
    });

    it.each(["haruna", "asagiri", "hazaka"])("accepts runs on %s", async (course) => {
      const cookie = await join("John");
      expect((await start(cookie, { course, direction: "reverse" })).status).toBe(201);
    });

    it("refuses what it cannot accept", async () => {
      const cookie = await join("John");
      expect((await start("")).code).toBe("not_registered");
      expect((await start(cookie, { course: "akina" })).code).toBe("invalid_request");
      expect((await start(cookie, { trackRevision: 0 })).code).toBe("track_outdated");
    });
  });

  describe("reading a leaderboard", () => {
    it("reports an empty leaderboard", async () => {
      const { body, status } = await list();
      expect(status).toBe(200);
      expect(body).toMatchObject({ total: 0, pageCount: 0, records: [] });
    });

    it("returns ten records a page, fastest first", async () => {
      await seedTestData(sql);
      const third = await list("haruna", "forward", "?page=3");
      expect(third.body).toMatchObject({ total: 25, pageCount: 3, page: 3 });
      expect(third.body.records.map((r: { rank: number }) => r.rank)).toEqual([
        21, 22, 23, 24, 25,
      ]);
      expect((await list("haruna", "forward", "?page=4")).body.records).toEqual([]);

      const full = await list();
      expect(full.body).toMatchObject({ total: 100, pageCount: 10 });
      const totals = full.body.records.map((r: { totalMs: number }) => r.totalMs);
      expect(totals).toEqual([...totals].sort((a, b) => a - b));
      // seeded ranks 4 and 5 have the same time; the earlier one is first
      const [fourth, fifth] = full.body.records.slice(3, 5);
      expect(fourth.totalMs).toBe(fifth.totalMs);
      expect(fourth.setAt < fifth.setAt).toBe(true);
    });

    it("marks the viewer's own record, without counting it as activity", async () => {
      const cookie = await join("John");
      await finish(cookie, 110_000);
      await finish(await join("Other"), 100_000);
      await age("John", 5);

      const { body } = await list("lake-haruna", "forward", "", cookie);
      expect(body.records.map((r: { isYou: boolean }) => r.isYou)).toEqual([false, true]);
      expect(body.records[1]).toMatchObject({
        rank: 2,
        name: "John",
        car: "86",
        timeOfDay: "day",
        sectionTimesMs: [55_000, 55_000],
        totalMs: 110_000,
      });
      expect(await count("players WHERE last_active_at < now() - interval '1 day'")).toBe(
        1,
      );
    });

    it("refuses unknown boards and pages", async () => {
      expect((await list("akina")).code).toBe("not_found");
      expect((await list("haruna", "sideways")).code).toBe("not_found");
      for (const query of ["?page=0", "?page=-1", "?page=two", "?page=100000"]) {
        expect((await list("haruna", "forward", query)).code).toBe("invalid_request");
      }
    });
  });

  describe("the player's best times", () => {
    it("returns only the player's own records, with the car", async () => {
      const cookie = await join("John");
      expect((await bestsOf(cookie)).body).toEqual({ bests: [] });

      await finish(cookie, 110_000);
      await finish(cookie, 130_000, "reverse");
      await finish(await join("Other"), 100_000);
      await age("John", 5);

      const { body, headers } = await bestsOf(cookie);
      const board = { course: "lake-haruna", car: "86" };
      expect(body.bests).toHaveLength(2);
      expect(body.bests).toEqual(
        expect.arrayContaining([
          { ...board, direction: "forward", totalMs: 110_000 },
          { ...board, direction: "reverse", totalMs: 130_000 },
        ]),
      );
      expect(headers.get("cache-control")).toBe("no-store");
      // looking is not activity
      expect(await count("players WHERE last_active_at < now() - interval '1 day'")).toBe(
        1,
      );
    });

    it("needs a registered player", async () => {
      expect((await bestsOf()).code).toBe("not_registered");
      expect((await bestsOf("touge_key=nobody")).status).toBe(401);
    });
  });

  describe("submitting a run", () => {
    it("adds, improves and ignores slower or equal times", async () => {
      const cookie = await join("John");
      expect((await finish(cookie, 120_000)).body).toEqual({ outcome: "added", rank: 1 });
      expect((await finish(cookie, 125_000)).body.outcome).toBe("unchanged");
      expect((await finish(cookie, 120_000)).body.outcome).toBe("unchanged");
      expect((await finish(cookie, 110_000)).body).toEqual({
        outcome: "improved",
        rank: 1,
      });
      const { body } = await list();
      expect(body.total).toBe(1);
      expect(body.records[0].totalMs).toBe(110_000);
    });

    it("ranks the earlier of two equal times higher", async () => {
      await finish(await join("First"), 110_000);
      expect((await finish(await join("Second"), 110_000)).body.rank).toBe(2);
    });

    it("keeps the two directions apart", async () => {
      const cookie = await join("John");
      await finish(cookie, 110_000);
      expect((await finish(cookie, 130_000, "reverse")).body.outcome).toBe("added");
    });

    it("adds any time to a partly filled leaderboard", async () => {
      await seedTestData(sql);
      const response = await finish(await join("Slow"), 500_000, "reverse");
      expect(response.body).toEqual({ outcome: "added", rank: 100 });
    });

    async function lastPlace() {
      const { body } = await list("lake-haruna", "forward", "?page=10");
      return body.records[9] as { name: string; totalMs: number };
    }

    it("needs a time faster than 100th place when full", async () => {
      await seedTestData(sql);
      const cookie = await join("John");
      const last = await lastPlace();

      for (const total of [last.totalMs + 1, last.totalMs]) {
        expect((await finish(cookie, total)).body).toEqual({
          outcome: "not_qualified",
          rank: null,
        });
      }
      expect((await finish(cookie, last.totalMs - 1)).body).toEqual({
        outcome: "added",
        rank: 100,
      });
      expect((await list()).body.total).toBe(100);
      expect((await lastPlace()).name).toBe("John");
    });

    it("lets a player on a full leaderboard improve without removing anyone", async () => {
      await seedTestData(sql);
      const cookie = await join("John");
      await finish(cookie, (await lastPlace()).totalMs - 1);
      const next = await lastPlace();

      expect((await finish(cookie, 90_000)).body).toEqual({
        outcome: "improved",
        rank: 1,
      });
      expect((await list()).body.total).toBe(100);
      expect(next.name).toBe("John");
    });

    it.each([
      ["one place left", "reverse"],
      ["a full leaderboard", "forward"],
    ])("never exceeds 100 records with %s and two at once", async (_label, direction) => {
      await seedTestData(sql);
      const cookies = [await join("One"), await join("Two")];
      const runsReady = await Promise.all(
        cookies.map(async (cookie, i) => ({
          cookie,
          body: { token: await token(cookie, direction), ...run(45_000, 45_000 + i) },
        })),
      );
      const results = await Promise.all(
        runsReady.map(({ cookie, body }) => post(cookie, body, direction)),
      );

      expect(results.map((r) => r.body.outcome)).toEqual(["added", "added"]);
      const board = `records WHERE course = 'lake-haruna' AND direction = '${direction}'`;
      expect(await count(board)).toBe(100);
    });
  });

  describe("anti-cheat and errors", () => {
    let cookie: string;
    beforeEach(async () => {
      cookie = await join("John");
    });

    it("accepts a token only once, even if sent twice at the same moment", async () => {
      const body = { token: await token(cookie), ...run(55_000, 55_000) };
      const results = await Promise.all([post(cookie, body), post(cookie, body)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
      expect((await post(cookie, body)).code).toBe("token_used");
    });

    it.each([
      ["section_sum", { ...run(55_000, 55_000), totalMs: 109_999 }],
      ["below_minimum", run(33_000, 55_000)],
      ["elapsed_time", run(400_000, 400_000)],
    ])("rejects with %s and uses up the token", async (code, times) => {
      const body = { token: await token(cookie), ...times };
      const response = await post(cookie, body);
      expect([response.status, response.code]).toEqual([422, code]);
      expect((await post(cookie, body)).code).toBe("token_used");
      expect(await count("records")).toBe(0);
    });

    it("rejects a time longer than a fresh token has existed", async () => {
      const { body } = await start(cookie);
      const response = await post(cookie, { token: body.token, ...run(55_000, 55_000) });
      expect(response.code).toBe("elapsed_time");
    });

    it("rejects a token for another board, player or track revision", async () => {
      const times = run(55_000, 55_000);
      const reverse = await token(cookie, "reverse");
      expect((await post(cookie, { token: reverse, ...times })).code).toBe(
        "token_mismatch",
      );

      const theirs = await token(await join("Other"));
      expect((await post(cookie, { token: theirs, ...times })).code).toBe(
        "invalid_token",
      );

      const old = await token(cookie);
      await sql.query("UPDATE run_tokens SET track_revision = 99 WHERE token = $1", [
        old,
      ]);
      const response = await post(cookie, { token: old, ...times });
      expect([response.status, response.code]).toEqual([409, "track_outdated"]);
    });

    it("refuses badly formed submissions", async () => {
      const good = { token: await token(cookie), ...run(55_000, 55_000) };
      for (const change of [
        { token: "abc" },
        { car: "gtr" },
        { timeOfDay: "dusk" },
        { sectionTimesMs: [110_000] },
        { sectionTimesMs: [-1, 110_001] },
        { sectionTimesMs: [55_000.5, 54_999.5] },
        { totalMs: "110000" },
      ]) {
        const response = await post(cookie, { ...good, ...change });
        expect(response.code).toBe("invalid_request");
      }
      expect((await post("", good)).code).toBe("not_registered");
      // none of those used up the token
      expect((await post(cookie, good)).status).toBe(200);
    });

    it("limits submissions", async () => {
      for (let i = 0; i < RATE_LIMITS.submitRun.limit; i++) await post(cookie, {});
      expect((await post(cookie, {})).code).toBe("rate_limited");
    });

    it("says when the database is unavailable, without details", async () => {
      await closePool();
      process.env.DATABASE_URL = "postgresql://nobody:secret@127.0.0.1:1/none";
      try {
        const response = await list();
        expect([response.status, response.code]).toEqual([503, "database_unavailable"]);
        expect(JSON.stringify(response.body)).not.toMatch(/secret|127\.0\.0\.1/);
      } finally {
        await closePool();
        process.env.DATABASE_URL = apiUrl;
      }
    });
  });
});
