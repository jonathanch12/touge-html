import { json, readBody, route, secretKeyFrom } from "@/lib/server/http";
import { readLeaderboard, submitRun } from "@/lib/server/leaderboard";
import { peekPlayerId, requirePlayer } from "@/lib/server/players";
import { rateLimit } from "@/lib/server/rate-limit";
import { parseBoard, parsePage, parseSubmission } from "@/lib/server/requests";

type Context = RouteContext<"/api/leaderboard/[course]/[direction]">;

/** One page of a leaderboard. No name is needed to view it. */
export const GET = route<Context>(async (request, { params }) => {
  const { course, direction } = parseBoard(await params);
  const page = parsePage(new URL(request.url).searchParams.get("page"));
  // only to highlight the viewer's own record
  const viewer = await peekPlayerId(secretKeyFrom(request));
  return json(await readLeaderboard(course, direction, page, viewer));
});

/** Submit a finished run. */
export const POST = route<Context>(async (request, { params }) => {
  const { course, direction } = parseBoard(await params);
  const player = await requirePlayer(secretKeyFrom(request));
  await rateLimit("submitRun", player.id);
  const run = parseSubmission(course, await readBody(request));
  return json(await submitRun({ playerId: player.id, course, direction }, run));
});
