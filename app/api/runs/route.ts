import { json, readBody, route, secretKeyFrom } from "@/lib/server/http";
import { requirePlayer } from "@/lib/server/players";
import { rateLimit } from "@/lib/server/rate-limit";
import { parseRunStart } from "@/lib/server/requests";
import { startRun } from "@/lib/server/runs";

/** Issue a one-time token as a run starts. */
export const POST = route(async (request) => {
  const player = await requirePlayer(secretKeyFrom(request));
  await rateLimit("startRun", player.id);
  const { course, direction, trackRevision } = parseRunStart(await readBody(request));
  const token = await startRun(player.id, course, direction, trackRevision);
  return json({ token }, 201);
});
