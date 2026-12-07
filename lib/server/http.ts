/** Shared request and response handling for the route handlers. */
import { ApiError, isDatabaseUnavailable } from "./errors";

export const COOKIE_NAME = "touge_key";
/** 400 days, the longest browsers keep a cookie. */
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
const MAX_BODY_LENGTH = 2000;

export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

function errorResponse(error: unknown): Response {
  let known: ApiError;
  if (error instanceof ApiError) {
    known = error;
  } else {
    console.error(error);
    known = new ApiError(
      isDatabaseUnavailable(error) ? "database_unavailable" : "internal_error",
    );
  }
  const retry = known.retryAfterSeconds;
  return json(
    { error: { code: known.code, message: known.message } },
    known.status,
    retry ? { "Retry-After": String(retry) } : {},
  );
}

/** Wraps a route handler so every failure becomes a JSON error. */
export function route<Context = unknown>(
  handler: (request: Request, context: Context) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    // Read outside the try: while building, Next.js stops prerendering by throwing
    // here, and that must not be caught.
    request.headers.get("cookie");
    try {
      return await handler(request, context);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** A JSON object body. Other content types are refused, which blocks cross-site forms. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("application/json")) throw new ApiError("invalid_request");
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) throw new ApiError("invalid_request");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError("invalid_request");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError("invalid_request");
  }
  return body as Record<string, unknown>;
}

export function secretKeyFrom(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE_NAME && value) return value;
  }
  return null;
}

/** `Set-Cookie` value. Page scripts cannot read the key. */
export function keyCookie(secretKey: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${secretKey}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

/**
 * The caller's address. Vercel sets this header itself; elsewhere it can be forged
 * or missing, in which case callers share one limit.
 */
export function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
