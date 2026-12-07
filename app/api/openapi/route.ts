import { openApiDocument } from "@/lib/server/openapi";

/** The OpenAPI document. It never changes between builds, so it is prerendered. */
export async function GET() {
  return Response.json(openApiDocument);
}
