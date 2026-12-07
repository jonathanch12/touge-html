import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openApiDocument } from "@/lib/server/openapi";
import { API_ERRORS } from "@/lib/server/errors";

const API = fileURLToPath(new URL("../app/api", import.meta.url));

/** "get /api/runs" for every method a route file exports, except the document itself. */
function implemented(): string[] {
  return readdirSync(API, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("route.ts") && !file.startsWith("openapi/"))
    .flatMap((file) => {
      const path = `/api/${file.replace(/\/route\.ts$/, "")}`.replace(
        /\[(\w+)\]/g,
        "{$1}",
      );
      const source = readFileSync(`${API}/${file}`, "utf8");
      return [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map(
        ([, method]) => `${method.toLowerCase()} ${path}`,
      );
    })
    .sort();
}

describe("API documentation", () => {
  it("lists exactly the routes and methods that exist", () => {
    const documented = Object.entries(openApiDocument.paths)
      .flatMap(([path, item]) =>
        Object.keys(item)
          .filter((key) => key !== "parameters")
          .map((method) => `${method} ${path}`),
      )
      .sort();
    expect(documented).toEqual(implemented());
  });

  it("mentions every error code", () => {
    const text = JSON.stringify(openApiDocument.paths);
    for (const code of Object.keys(API_ERRORS)) expect(text).toContain(`\`${code}\``);
  });

  it("only refers to schemas that exist", () => {
    const refs = JSON.stringify(openApiDocument).matchAll(
      /#\/components\/schemas\/(\w+)/g,
    );
    for (const [, name] of refs) {
      expect(openApiDocument.components.schemas).toHaveProperty(name);
    }
  });
});
