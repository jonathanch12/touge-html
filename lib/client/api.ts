/** Browser calls to the game's API. Failures are returned, never thrown. */
import type { CourseId, DirectionId } from "@/lib/courses";
import type { ApiErrorCode } from "@/lib/server/errors";
import type {
  LeaderboardEntry,
  PlayerBest,
  Submission,
  SubmissionResult,
} from "@/lib/server/leaderboard";

export type { LeaderboardEntry, PlayerBest, Submission, SubmissionResult };

const TIMEOUT_MS = 8000;

/** `offline` means no usable answer arrived from the server. */
export type FailureCode = ApiErrorCode | "offline";

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; code: FailureCode; message: string };

export interface Credentials {
  name: string;
  recoveryCode: string;
}

export interface LeaderboardPage {
  page: number;
  pageCount: number;
  total: number;
  records: LeaderboardEntry[];
}

const OFFLINE = {
  ok: false,
  code: "offline",
  message: "The server cannot be reached.",
} as const;

/** True when trying again later could work without the player changing anything. */
export function isUnreachable(code: FailureCode): boolean {
  return code === "offline" || code === "database_unavailable";
}

export function createApi(fetcher: typeof fetch = (...args) => fetch(...args)) {
  async function call<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
    try {
      const response = await fetcher(path, {
        method: body === undefined ? "GET" : "POST",
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const data = await response.json();
      if (response.ok) return { ok: true, data: data as T };
      const { code, message } = data.error;
      return { ok: false, code, message };
    } catch {
      return OFFLINE;
    }
  }

  const board = (course: CourseId, direction: DirectionId) =>
    `/api/leaderboard/${course}/${direction}`;

  return {
    me: () => call<{ name: string }>("/api/players/me"),
    bests: () => call<{ bests: PlayerBest[] }>("/api/players/me/bests"),
    claim: (name: string) => call<Credentials>("/api/players", { name }),
    recover: (recoveryCode: string) =>
      call<Credentials>("/api/players/recover", { recoveryCode }),
    startRun: (course: CourseId, direction: DirectionId, trackRevision: number) =>
      call<{ token: string }>("/api/runs", { course, direction, trackRevision }),
    submitRun: (course: CourseId, direction: DirectionId, run: Submission) =>
      call<SubmissionResult>(board(course, direction), run),
    leaderboard: (course: CourseId, direction: DirectionId, page: number) =>
      call<LeaderboardPage>(`${board(course, direction)}?page=${page}`),
  };
}

export type Api = ReturnType<typeof createApi>;

export const api = createApi();
