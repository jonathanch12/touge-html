"use client";

import { useEffect, useRef } from "react";
import "swagger-ui-dist/swagger-ui.css";

export default function SwaggerDocs() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // loaded here because the bundle needs the browser
    void import("swagger-ui-dist/swagger-ui-es-bundle.js").then(
      ({ default: SwaggerUIBundle }) => {
        if (!container.current) return;
        SwaggerUIBundle({
          domNode: container.current,
          url: "/api/openapi",
          // no external validator badge: the document stays on this server
          validatorUrl: null,
        });
      },
    );
  }, []);

  return <div ref={container} />;
}
