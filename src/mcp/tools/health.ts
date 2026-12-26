/** @fileoverview Health check tool (`GET /` and `GET /health` in `src/app.ts`). */

import type { ToolSpec } from "@sudobility/mcp_service";

export const healthTools: ToolSpec[] = [
  {
    name: "check_api_health",
    description:
      "Check that the Sudojo API process is up (GET /health; GET / returns the same). Returns " +
      "{ version, status: 'healthy' }. The version is a fixed string, and the database and the solver " +
      "are not checked. No sign-in needed by the route.",
    route: ["GET /health", "GET /"],
  },
];
