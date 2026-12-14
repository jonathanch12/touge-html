import { ApiError } from "@/lib/server/errors";
import { json, route, secretKeyFrom } from "@/lib/server/http";
import { readPlayerBests } from "@/lib/server/leaderboard";
import { peekPlayerId } from "@/lib/server/players";

/** The player's own leaderboard records. Viewing them is not activity. */
export const GET = route(async (request) => {
  const playerId = await peekPlayerId(secretKeyFrom(request));
  if (!playerId) throw new ApiError("not_registered");
  return json(await readPlayerBests(playerId));
});
