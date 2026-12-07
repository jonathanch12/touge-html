import type { Metadata } from "next";
import SwaggerDocs from "./SwaggerDocs";

export const metadata: Metadata = { title: "Touge HTML API" };

export default function ApiDocsPage() {
  // Swagger UI is designed for a light background; the game's is dark.
  return (
    <main className="min-h-full bg-white text-black">
      <SwaggerDocs />
    </main>
  );
}
