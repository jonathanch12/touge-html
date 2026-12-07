import { json, keyCookie, route, secretKeyFrom } from "@/lib/server/http";
import { requirePlayer } from "@/lib/server/players";

/** The returning player. Also records that they are still active. */
export const GET = route(async (request) => {
  const secretKey = secretKeyFrom(request);
  const { name } = await requirePlayer(secretKey);
  // sending the cookie again restarts its lifetime
  return json({ name }, 200, { "Set-Cookie": keyCookie(secretKey!) });
});
