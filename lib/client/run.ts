/** Sending a run to the leaderboard: a ticket at the countdown, then the result. */
import type { CarId, CourseId, DirectionId, TimeOfDay } from "@/lib/courses";
import { isUnreachable, type Api, type FailureCode } from "./api";
import type { IdentityStore } from "./identity";

export interface Board {
  course: CourseId;
  direction: DirectionId;
}

export type Ticket = { token: string } | { token: null; failure: NotSaved };

export interface NotSaved {
  state: "not_saved";
  reason: string;
  /** The player has to enter a name again. */
  needsName?: boolean;
}

export type SaveStatus =
  | { state: "saving" }
  | { state: "saved"; outcome: "added" | "improved"; rank: number }
  | { state: "unchanged"; rank: number }
  | { state: "not_qualified" }
  | NotSaved;

const UNREACHABLE = "The leaderboard cannot be reached.";
const NO_NAME = "Your name is not registered.";

async function failed(
  store: IdentityStore,
  code: FailureCode,
  message: string,
): Promise<NotSaved> {
  if (code === "not_registered") {
    await store.refresh();
    return { state: "not_saved", reason: NO_NAME, needsName: true };
  }
  return { state: "not_saved", reason: isUnreachable(code) ? UNREACHABLE : message };
}

/** Call as the countdown starts: the server times the run from here. */
export async function startTicket(
  server: Api,
  store: IdentityStore,
  board: Board,
  trackRevision: number,
): Promise<Ticket> {
  let { identity } = store.getState();
  if (identity.status !== "registered") identity = await store.refresh();
  if (identity.status !== "registered") {
    const failure: NotSaved =
      identity.status === "none"
        ? { state: "not_saved", reason: NO_NAME, needsName: true }
        : { state: "not_saved", reason: UNREACHABLE };
    return { token: null, failure };
  }
  const result = await server.startRun(board.course, board.direction, trackRevision);
  if (result.ok) return { token: result.data.token };
  return { token: null, failure: await failed(store, result.code, result.message) };
}

export async function saveRun(
  server: Api,
  store: IdentityStore,
  board: Board,
  ticket: Ticket,
  run: { car: CarId; timeOfDay: TimeOfDay; sectionMs: number[]; totalMs: number },
): Promise<SaveStatus> {
  if (ticket.token === null) {
    // Still worth trying to claim a pending name for the next run.
    await store.refresh();
    return ticket.failure;
  }
  const result = await server.submitRun(board.course, board.direction, {
    token: ticket.token,
    car: run.car,
    timeOfDay: run.timeOfDay,
    sectionTimesMs: run.sectionMs,
    totalMs: run.totalMs,
  });
  if (!result.ok) return failed(store, result.code, result.message);

  const { outcome, rank } = result.data;
  if (outcome === "not_qualified") return { state: "not_qualified" };
  if (outcome === "unchanged") return { state: "unchanged", rank: rank! };
  return { state: "saved", outcome, rank: rank! };
}
