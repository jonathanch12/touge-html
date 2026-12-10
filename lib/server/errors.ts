/** Every error the API can return: code, HTTP status and message. */
export const API_ERRORS = {
  invalid_request: [400, "The request is not valid."],
  invalid_name: [400, "Names are 1 to 6 letters, numbers or spaces."],
  name_not_allowed: [400, "That name is not allowed. Choose another."],
  not_registered: [401, "No player name is registered in this browser."],
  not_found: [404, "No such leaderboard."],
  invalid_recovery_code: [404, "That recovery code is not valid."],
  name_taken: [409, "That name is already taken."],
  already_registered: [409, "This browser already has a player name."],
  track_outdated: [409, "The track has changed. Reload the page."],
  invalid_token: [422, "The run token is not valid."],
  token_used: [422, "This run has already been submitted."],
  token_mismatch: [422, "The run token is for a different course or direction."],
  section_sum: [422, "The section times do not add up to the total."],
  below_minimum: [422, "The time is faster than this course allows."],
  elapsed_time: [422, "The time is longer than the run has existed."],
  rate_limited: [429, "Too many requests. Try again later."],
  internal_error: [500, "Something went wrong."],
  database_unavailable: [503, "The leaderboard is unavailable. Try again later."],
} as const satisfies Record<string, readonly [number, string]>;

export type ApiErrorCode = keyof typeof API_ERRORS;

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(code: ApiErrorCode, retryAfterSeconds?: number) {
    super(API_ERRORS[code][1]);
    this.code = code;
    this.status = API_ERRORS[code][0];
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EAI_AGAIN",
  "28000", // login rejected
  "28P01", // wrong password
  "3D000", // database does not exist
  "53300", // too many connections
  "57P01", // server shutting down
  "57P02",
  "57P03", // server starting up
]);

/** True when the database could not be reached, as opposed to a bug. */
export function isDatabaseUnavailable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  // class 08 is "connection exception"
  if (typeof code === "string" && (UNAVAILABLE_CODES.has(code) || /^08/.test(code))) {
    return true;
  }
  return /timeout exceeded when trying to connect|Connection terminated/i.test(
    error.message,
  );
}
