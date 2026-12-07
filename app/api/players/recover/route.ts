import { ApiError } from "@/lib/server/errors";
import { clientAddress, json, keyCookie, readBody, route } from "@/lib/server/http";
import { hash } from "@/lib/server/keys";
import { recoverName } from "@/lib/server/players";
import { rateLimit } from "@/lib/server/rate-limit";
import { normaliseRecoveryCode } from "@/lib/validation";

/** Restore a name with its recovery code. */
export const POST = route(async (request) => {
  const body = await readBody(request);
  // counted before looking at the code, so guessing is limited whatever is sent
  await rateLimit("recoverName", hash(clientAddress(request)));
  const code = normaliseRecoveryCode(body.recoveryCode);
  if (!code) throw new ApiError("invalid_recovery_code");

  const { secretKey, ...player } = await recoverName(code);
  return json(player, 200, { "Set-Cookie": keyCookie(secretKey) });
});
