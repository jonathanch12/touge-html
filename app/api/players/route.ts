import { ApiError } from "@/lib/server/errors";
import {
  clientAddress,
  json,
  keyCookie,
  readBody,
  route,
  secretKeyFrom,
} from "@/lib/server/http";
import { hash } from "@/lib/server/keys";
import { claimName, findPlayer } from "@/lib/server/players";
import { rateLimit } from "@/lib/server/rate-limit";
import { isNameAllowed } from "@/lib/name-filter";
import { normaliseName } from "@/lib/validation";

/** Claim a name. */
export const POST = route(async (request) => {
  const name = normaliseName((await readBody(request)).name);
  if (!name) throw new ApiError("invalid_name");
  if (!isNameAllowed(name)) throw new ApiError("name_not_allowed");
  // names cannot be changed, so a registered browser cannot claim another
  if (await findPlayer(secretKeyFrom(request))) {
    throw new ApiError("already_registered");
  }
  await rateLimit("claimName", hash(clientAddress(request)));

  const { secretKey, ...player } = await claimName(name);
  return json(player, 201, { "Set-Cookie": keyCookie(secretKey) });
});
