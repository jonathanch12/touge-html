/** Input rules shared by the browser and the server. */
import { isNameAllowed } from "./name-filter";

export const NAME_MAX_LENGTH = 6;
const NAME_PATTERN = new RegExp(`^[A-Za-z0-9 ]{1,${NAME_MAX_LENGTH}}$`);

/** The name as it will be saved, or null if it breaks the rules. */
export function normaliseName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.trim();
  return NAME_PATTERN.test(name) ? name : null;
}

/** Digits and letters that are hard to confuse (no I, L, O or U). */
export const RECOVERY_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const RECOVERY_LENGTH = 16;

/**
 * A typed recovery code with spaces, hyphens and capitals ignored, and look-alike
 * letters corrected. Null if it cannot be a code.
 */
export function normaliseRecoveryCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  const valid =
    code.length === RECOVERY_LENGTH &&
    [...code].every((character) => RECOVERY_ALPHABET.includes(character));
  return valid ? code : null;
}

export function isOneOf<T extends string>(
  values: readonly T[],
  input: unknown,
): input is T {
  return (values as readonly unknown[]).includes(input);
}

/** Why a typed name cannot be used, or null if it can. */
export function nameProblem(input: string): string | null {
  const name = input.trim();
  if (!name) return "Enter a name.";
  if (name.length > NAME_MAX_LENGTH) {
    return `Use at most ${NAME_MAX_LENGTH} characters.`;
  }
  if (!normaliseName(name)) return "Use only letters, numbers and spaces.";
  if (!isNameAllowed(name)) return "That name is not allowed. Choose another.";
  return null;
}
