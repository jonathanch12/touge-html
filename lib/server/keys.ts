import { createHash, randomBytes } from "node:crypto";
import { RECOVERY_ALPHABET, RECOVERY_LENGTH } from "@/lib/validation";

/**
 * The keys are long and random, so a fast hash is enough: there is nothing to guess
 * from a dictionary.
 */
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export const newSecretKey = () => randomBytes(32).toString("base64url");

/** The alphabet has 32 characters, so each random byte maps to them evenly. */
export function newRecoveryCode(): string {
  return Array.from(
    randomBytes(RECOVERY_LENGTH),
    (byte) => RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length],
  ).join("");
}

/** XXXX-XXXX-XXXX-XXXX, as shown to the player. */
export const formatRecoveryCode = (code: string) => code.match(/.{4}/g)!.join("-");
