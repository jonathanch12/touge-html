/**
 * The browser's name, run and storage logic. Its API calls go to the real route
 * handlers and the test database, with a cookie jar and a switch to go offline.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as board from "@/app/api/leaderboard/[course]/[direction]/route";
import * as me from "@/app/api/players/me/route";
import * as bests from "@/app/api/players/me/bests/route";
import * as recover from "@/app/api/players/recover/route";
import * as players from "@/app/api/players/route";
import * as runs from "@/app/api/runs/route";
import { createApi } from "@/lib/client/api";
import { bestFor, bestLabels } from "@/lib/client/bests";
import { createIdentityStore } from "@/lib/client/identity";
import { saveRun, startTicket } from "@/lib/client/run";
import { createStorage, DEFAULT_CHOICES } from "@/lib/client/storage";
import { closePool } from "@/lib/server/db";
import { nameProblem } from "@/lib/validation";
import { createTestSchema, testDatabaseUrl } from "./database";

const url = testDatabaseUrl();
const SCHEMA = "client_test";

/** One browser: its own local storage, cookie and network connection. */
function browser() {
  const items = new Map<string, string>();
  const storage = createStorage(() => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }));
  const state = { online: true, cookie: "", claims: 0 };

  const fetcher = (async (path: string, init: RequestInit) => {
    if (!state.online) throw new TypeError("fetch failed");
    const request = new Request(`http://localhost${path}`, {
      ...init,
      headers: { ...(init.headers as object), cookie: state.cookie },
    });
    const { pathname } = new URL(request.url);
    const post = request.method === "POST";
    let response: Response;
    if (pathname === "/api/players") {
      state.claims++;
      response = await players.POST(request, {});
    } else if (pathname === "/api/players/me") {
      response = await me.GET(request, {});
    } else if (pathname === "/api/players/me/bests") {
      response = await bests.GET(request, {});
    } else if (pathname === "/api/players/recover") {
      response = await recover.POST(request, {});
    } else if (pathname === "/api/runs") {
      response = await runs.POST(request, {});
    } else {
      const [, , , course, direction] = pathname.split("/");
      const context = { params: Promise.resolve({ course, direction }) };
      response = await (post ? board.POST : board.GET)(request, context);
    }
    const cookie = response.headers.get("set-cookie");
    if (cookie) state.cookie = cookie.split(";")[0];
    return response;
  }) as typeof fetch;

  const api = createApi(fetcher);
  const identity = () => createIdentityStore(api, storage);
  return { state, storage, api, identity, store: identity() };
}

describe("local storage", () => {
  it("remembers choices and ignores values it does not know", () => {
    const { storage } = browser();
    expect(storage.loadChoices()).toEqual(DEFAULT_CHOICES);
    storage.saveChoices({ car: "gc", camera: "fixed" });
    storage.saveChoices({ course: "nowhere" as never, quality: "ultra" as never });
    expect(storage.loadChoices()).toEqual({
      ...DEFAULT_CHOICES,
      car: "gc",
      camera: "fixed",
    });
  });

  it("works when storage is blocked", () => {
    const storage = createStorage(() => {
      throw new Error("blocked");
    });
    storage.saveChoices({ car: "gc" });
    expect(storage.loadChoices()).toEqual(DEFAULT_CHOICES);
    expect(storage.loadPlayerName()).toBeNull();
  });

  it("explains why a name cannot be used", () => {
    expect(nameProblem("  ")).toBe("Enter a name.");
    expect(nameProblem("toolong1")).toMatch("at most 6");
    expect(nameProblem("a_b")).toMatch("letters, numbers and spaces");
    expect(nameProblem("5h1t")).toMatch("not allowed");
    expect(nameProblem(" Taku ")).toBeNull();
  });
});

describe.skipIf(!url)("player and runs in the browser", () => {
  let db: Awaited<ReturnType<typeof createTestSchema>>;

  beforeAll(async () => {
    db = await createTestSchema(url!, SCHEMA);
    const target = new URL(url!);
    target.searchParams.set("options", `-c search_path=${SCHEMA}`);
    process.env.DATABASE_URL = target.toString();
  });
  afterAll(async () => {
    await closePool();
    await db?.drop();
  });
  beforeEach(async () => {
    await db.client.query("TRUNCATE records, run_tokens, rate_limits, players");
  });

  const LAKE = { course: "lake-haruna", direction: "forward" } as const;
  const RUN = {
    car: "86",
    timeOfDay: "day",
    sectionMs: [50_000, 50_000],
    totalMs: 100_000,
  } as const;

  /** Pretend the tokens were issued long enough ago for a run to have happened. */
  const age = () =>
    db.client.query(
      "UPDATE run_tokens SET issued_at = issued_at - interval '10 minutes'",
    );

  type Browser = ReturnType<typeof browser>;
  async function race({ api, store }: Browser, totalMs: number = RUN.totalMs) {
    const ticket = await startTicket(api, store, LAKE, 1);
    await age();
    const sectionMs = [totalMs / 2, totalMs / 2];
    return saveRun(api, store, LAKE, ticket, { ...RUN, sectionMs, totalMs });
  }

  it("claims a name, shows the code once and remembers the player", async () => {
    const player = browser();
    expect(await player.store.refresh()).toEqual({ status: "none" });
    expect(await player.store.claim("Taku")).toEqual({ ok: true });
    expect(player.store.getState().newCode?.recoveryCode).toMatch(/^\w{4}(-\w{4}){3}$/);
    player.store.acknowledgeCode();
    expect(player.store.getState().newCode).toBeNull();

    // a later visit
    const later = player.identity();
    expect(await later.refresh()).toEqual({ status: "registered", name: "Taku" });
    expect(later.getState().newCode).toBeNull();
  });

  it("reports a taken name and restores a name on another browser", async () => {
    const first = browser();
    await first.store.claim("Taku");
    const code = first.store.getState().newCode!.recoveryCode;

    const second = browser();
    expect(await second.store.claim("TAKU")).toMatchObject({ code: "name_taken" });
    expect(await second.store.recover("0000-0000-0000-0000")).toMatchObject({
      code: "invalid_recovery_code",
    });
    expect(await second.store.recover(code)).toEqual({ ok: true });
    expect(second.store.getState().identity).toMatchObject({ name: "Taku" });
    expect(second.store.getState().newCode!.recoveryCode).not.toBe(code);

    // the first browser has lost the name
    expect(await first.store.refresh()).toEqual({ status: "none", lostName: "Taku" });
  });

  it("claims a name chosen offline once the connection returns", async () => {
    const player = browser();
    player.state.online = false;
    expect(await player.store.claim("Taku")).toEqual({ ok: true });
    expect(player.store.getState().identity).toEqual({
      status: "offline",
      name: "Taku",
      pending: true,
    });

    player.state.online = true;
    // asked for several times at once, claimed only once
    await Promise.all([
      player.store.refresh(),
      player.store.refresh(),
      player.store.refresh(),
    ]);
    expect(player.state.claims).toBe(1); // reached the server once
    expect(player.store.getState().identity).toEqual({
      status: "registered",
      name: "Taku",
    });
    expect(player.store.getState().newCode?.name).toBe("Taku");
  });

  it("asks for another name if the offline one was taken meanwhile", async () => {
    const player = browser();
    player.state.online = false;
    await player.store.claim("Taku");
    await browser().store.claim("Taku");

    player.state.online = true;
    expect(await player.store.refresh()).toEqual({ status: "none", takenName: "Taku" });
    expect(player.storage.loadPendingName()).toBeNull();
  });

  it("asks for another name if an offline one saved by an older version is refused", async () => {
    const player = browser();
    player.storage.savePendingName("fuck");
    expect(await player.store.refresh()).toEqual({ status: "none", refusedName: "fuck" });
    expect(player.storage.loadPendingName()).toBeNull();
  });

  it("saves runs and says what happened to each", async () => {
    const player = browser();
    await player.store.claim("Taku");
    expect(await race(player)).toEqual({ state: "saved", outcome: "added", rank: 1 });
    expect(await race(player, 110_000)).toEqual({ state: "unchanged", rank: 1 });
    expect(await race(player, 90_000)).toEqual({
      state: "saved",
      outcome: "improved",
      rank: 1,
    });

    const page = await player.api.leaderboard("lake-haruna", "forward", 1);
    expect(page.ok && page.data.records).toMatchObject([{ name: "Taku", isYou: true }]);
  });

  it("shows the best time and car that the leaderboard holds", async () => {
    const player = browser();
    const labels = async () =>
      bestLabels(bestFor(await player.api.bests(), "lake-haruna", "forward"));
    expect(await labels()).toEqual({ time: "none", car: "none" });

    await player.store.claim("Taku");
    expect(await labels()).toEqual({ time: "none", car: "none" });
    await race(player);
    expect(await labels()).toEqual({ time: "1:40.000", car: "86" });
    await race(player, 90_000);
    expect(await labels()).toEqual({ time: "1:30.000", car: "86" });
    expect(
      bestLabels(bestFor(await player.api.bests(), "lake-haruna", "reverse")),
    ).toEqual({ time: "none", car: "none" });

    player.state.online = false;
    expect(await labels()).toEqual({ time: "unavailable", car: "unavailable" });
  });

  it("does not save a run driven or finished offline", async () => {
    const player = browser();
    await player.store.claim("Taku");

    player.state.online = false;
    expect(await race(player)).toEqual({
      state: "not_saved",
      reason: "The leaderboard cannot be reached.",
    });

    player.state.online = true;
    const ticket = await startTicket(player.api, player.store, LAKE, 1);
    player.state.online = false;
    expect(
      await saveRun(player.api, player.store, LAKE, ticket, {
        ...RUN,
        sectionMs: [...RUN.sectionMs],
      }),
    ).toMatchObject({
      state: "not_saved",
    });
  });

  it("claims a pending name at the countdown, so that run can be saved", async () => {
    const player = browser();
    player.state.online = false;
    await player.store.claim("Taku");
    player.state.online = true;
    expect(await race(player)).toMatchObject({ state: "saved" });
    expect(player.store.getState().newCode?.name).toBe("Taku");
  });

  it("asks for a new name when the old one was removed", async () => {
    const player = browser();
    await player.store.claim("Taku");
    await db.client.query("DELETE FROM players");

    expect(await race(player)).toEqual({
      state: "not_saved",
      reason: "Your name is not registered.",
      needsName: true,
    });
    expect(player.store.getState().identity).toEqual({
      status: "none",
      lostName: "Taku",
    });
  });
});
