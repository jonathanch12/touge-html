/**
 * OpenAPI description of the API, shown by Swagger UI at /api-docs.
 * Allowed values, limits and error messages come from the code that enforces them.
 * Update the paths here when a route changes; tests/openapi.test.ts checks that every
 * route and method is listed.
 */
import {
  CARS,
  COURSES,
  DIRECTIONS,
  LEADERBOARD_SIZE,
  PAGE_SIZE,
  TIMES_OF_DAY,
} from "@/lib/courses";
import { NAME_MAX_LENGTH } from "@/lib/validation";
import { API_ERRORS, type ApiErrorCode } from "./errors";
import { COOKIE_NAME } from "./http";
import { INACTIVE_DAYS } from "./players";
import { RATE_LIMITS } from "./rate-limit";
import { MAX_PAGE, MAX_TIME_MS } from "./requests";

type Schema = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const content = (schema: Schema) => ({ "application/json": { schema } });

const object = (properties: Record<string, Schema>): Schema => ({
  type: "object",
  required: Object.keys(properties),
  properties,
});

const choice = (values: readonly string[]): Schema => ({
  type: "string",
  enum: [...values],
});

const body = (name: string) => ({ required: true, content: content(ref(name)) });

const ok = (description: string, name: string, headers?: Schema) => ({
  description,
  headers,
  content: content(ref(name)),
});

const cookieHeader = {
  "Set-Cookie": {
    description: `The player's secret key, as the \`${COOKIE_NAME}\` cookie (HttpOnly, SameSite=Lax; Secure in production).`,
    schema: { type: "string" },
  },
};

/** Error responses grouped by status, listing the codes each can carry. */
function errors(...codes: ApiErrorCode[]) {
  const byStatus = new Map<number, ApiErrorCode[]>();
  // every route that uses the database can fail in these two ways
  for (const code of [...codes, "internal_error", "database_unavailable"] as const) {
    const status = API_ERRORS[code][0];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  return Object.fromEntries(
    [...byStatus].map(([status, list]) => [
      status,
      {
        description: list
          .map((code) => `\`${code}\`: ${API_ERRORS[code][1]}`)
          .join("\n\n"),
        headers:
          status === 429
            ? {
                "Retry-After": {
                  description: "Seconds to wait.",
                  schema: { type: "integer" },
                },
              }
            : undefined,
        content: content(ref("Error")),
      },
    ]),
  );
}

const limit = (action: keyof typeof RATE_LIMITS, per: string) => {
  const { limit, windowSeconds } = RATE_LIMITS[action];
  const window = windowSeconds === 3600 ? "hour" : `${windowSeconds} seconds`;
  return `Rate limit: ${limit} per ${window} for each ${per}.`;
};

const cookieAuth = [{ playerKey: [] }];

const boardParameters = [
  { name: "course", in: "path", required: true, schema: choice(COURSES) },
  {
    name: "direction",
    in: "path",
    required: true,
    description: "On Lake Haruna, forward is clockwise.",
    schema: choice(DIRECTIONS),
  },
];

const time: Schema = {
  type: "integer",
  minimum: 1,
  maximum: MAX_TIME_MS,
  description: "Milliseconds",
};
const name: Schema = { type: "string", maxLength: NAME_MAX_LENGTH, example: "John" };
const uuid: Schema = { type: "string", format: "uuid" };

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Touge HTML API",
    version: "1.2.0",
    description: `Player names, run tokens and leaderboards for Touge HTML, an unofficial fan project.

**Identity.** There are no accounts. Claiming or recovering a name sets the \`${COOKIE_NAME}\` cookie, which the browser then sends by itself, including from this page.

**Trying a submission.** "Try it out" writes to the real database. Claim a name, start a run, then wait: a submitted time cannot be longer than the time since its token was issued.

**Errors** are always \`{ "error": { "code", "message" } }\`.`,
  },
  tags: [{ name: "Players" }, { name: "Runs" }, { name: "Leaderboards" }],
  paths: {
    "/api/players": {
      post: {
        tags: ["Players"],
        summary: "Claim a name",
        description: `1 to ${NAME_MAX_LENGTH} letters, numbers or spaces; spaces at the ends are removed and capitals are ignored when comparing. Offensive names are refused. A name with no records that has been inactive for ${INACTIVE_DAYS} days is free again. The recovery code is shown only in this response.

${limit("claimName", "address")}`,
        requestBody: body("NameClaim"),
        responses: {
          201: ok("Name claimed.", "Credentials", cookieHeader),
          ...errors(
            "invalid_name",
            "name_not_allowed",
            "invalid_request",
            "name_taken",
            "already_registered",
            "rate_limited",
          ),
        },
      },
    },
    "/api/players/me": {
      get: {
        tags: ["Players"],
        summary: "Get the returning player",
        description: "Also records activity and renews the cookie.",
        security: cookieAuth,
        responses: {
          200: ok("The player.", "Player", cookieHeader),
          ...errors("not_registered"),
        },
      },
    },
    "/api/players/me/bests": {
      get: {
        tags: ["Players"],
        summary: "Get the player's best times",
        description:
          "The player's own leaderboard records, at most one for each course and direction. Does not count as activity.",
        security: cookieAuth,
        responses: {
          200: ok("The records. Empty if there are none.", "PlayerBests"),
          ...errors("not_registered"),
        },
      },
    },
    "/api/players/recover": {
      post: {
        tags: ["Players"],
        summary: "Restore a name with its recovery code",
        description: `Issues a new key and a new code. The previous browser and the used code stop working. Spaces, hyphens and capitals in the code are ignored.

${limit("recoverName", "address")}`,
        requestBody: body("Recovery"),
        responses: {
          200: ok("Name restored.", "Credentials", cookieHeader),
          ...errors("invalid_recovery_code", "invalid_request", "rate_limited"),
        },
      },
    },
    "/api/runs": {
      post: {
        tags: ["Runs"],
        summary: "Start a run",
        description: `Returns a one-time token. Request it as the countdown starts.

${limit("startRun", "player")}`,
        security: cookieAuth,
        requestBody: body("RunStart"),
        responses: {
          201: ok("Token issued.", "RunToken"),
          ...errors(
            "invalid_request",
            "not_registered",
            "track_outdated",
            "rate_limited",
          ),
        },
      },
    },
    "/api/leaderboard/{course}/{direction}": {
      parameters: boardParameters,
      get: {
        tags: ["Leaderboards"],
        summary: "Read one page of a leaderboard",
        description: `${PAGE_SIZE} records a page, fastest first; the earlier of two equal times ranks higher. No name is needed.`,
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: MAX_PAGE, default: 1 },
          },
        ],
        responses: {
          200: ok("The page. Empty past the last page.", "LeaderboardPage"),
          ...errors("invalid_request", "not_found"),
        },
      },
      post: {
        tags: ["Leaderboards"],
        summary: "Submit a finished run",
        description: `The leaderboard keeps the best ${LEADERBOARD_SIZE} players, one record each. Section times must add up to the total, be above the course minimum, and the total cannot exceed the age of the token. A token is used up by one checked submission, accepted or rejected.

${limit("submitRun", "player")}`,
        security: cookieAuth,
        requestBody: body("Submission"),
        responses: {
          200: ok("The run was checked.", "SubmissionResult"),
          ...errors(
            "invalid_request",
            "not_registered",
            "not_found",
            "track_outdated",
            "invalid_token",
            "token_used",
            "token_mismatch",
            "section_sum",
            "below_minimum",
            "elapsed_time",
            "rate_limited",
          ),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      playerKey: { type: "apiKey", in: "cookie", name: COOKIE_NAME },
    },
    schemas: {
      Error: object({
        error: object({
          code: choice(Object.keys(API_ERRORS)),
          message: { type: "string" },
        }),
      }),
      NameClaim: object({ name }),
      Player: object({ name }),
      PlayerBest: object({
        course: choice(COURSES),
        direction: choice(DIRECTIONS),
        car: choice(CARS),
        totalMs: time,
      }),
      PlayerBests: object({ bests: { type: "array", items: ref("PlayerBest") } }),
      Credentials: object({
        name,
        recoveryCode: { type: "string", example: "7K3M-Q9TD-0XWE-5HNB" },
      }),
      Recovery: object({
        recoveryCode: { type: "string", example: "7K3M-Q9TD-0XWE-5HNB" },
      }),
      RunStart: object({
        course: choice(COURSES),
        direction: choice(DIRECTIONS),
        trackRevision: {
          type: "integer",
          example: 1,
          description: "The `revision` of the track file being driven.",
        },
      }),
      RunToken: object({ token: uuid }),
      Submission: object({
        token: uuid,
        car: choice(CARS),
        timeOfDay: choice(TIMES_OF_DAY),
        sectionTimesMs: {
          type: "array",
          items: time,
          minItems: 2,
          maxItems: 3,
          description: "2 values for Lake Haruna, 3 for the other courses.",
          example: [52050, 50300],
        },
        totalMs: { ...time, example: 102350 },
      }),
      SubmissionResult: object({
        outcome: choice(["added", "improved", "unchanged", "not_qualified"]),
        rank: {
          type: "integer",
          nullable: true,
          description: "The player's place, or null if not on the leaderboard.",
        },
      }),
      LeaderboardEntry: object({
        rank: { type: "integer" },
        name,
        car: choice(CARS),
        timeOfDay: choice(TIMES_OF_DAY),
        sectionTimesMs: { type: "array", items: time },
        totalMs: time,
        setAt: { type: "string", format: "date-time" },
        isYou: { type: "boolean", description: "The viewer's own record." },
      }),
      LeaderboardPage: object({
        course: choice(COURSES),
        direction: choice(DIRECTIONS),
        page: { type: "integer" },
        pageCount: { type: "integer", description: "0 when the leaderboard is empty." },
        total: { type: "integer" },
        records: { type: "array", items: ref("LeaderboardEntry") },
      }),
    },
  },
};
