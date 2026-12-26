/**
 * @fileoverview The Sudojo API Hono app
 *
 * Middleware, health checks, API routes, the MCP server, and the global
 * error/404 handlers. Building the app opens no database connection and starts
 * no listener: `src/index.ts` does that. Tests that need the full route table
 * (e.g. `tests/unit/mcp-coverage.test.ts`) import this file.
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import routes from "./routes";
import {
  successResponse,
  errorResponse,
  type HealthCheckData,
} from "@sudobility/types";
import { encryptSolutionsMiddleware } from "./middleware/encryptSolutions";
import { mcp, setMcpAppFetch } from "./mcp";

const app = new Hono();

// Middleware
app.use("*", logger());
app.use("*", cors());

// Health check endpoints
const healthResponse: HealthCheckData = {
  version: "1.0.0",
  status: "healthy",
};

app.get("/", c => c.json(successResponse(healthResponse)));
app.get("/health", c => c.json(successResponse(healthResponse)));

// Encrypt solution fields in GET responses
app.use("/api/v1/*", encryptSolutionsMiddleware);

// API routes
app.route("/api/v1", routes);

// The MCP server: /mcp, its OAuth endpoints (/oauth/*, /.well-known/oauth-*),
// and the plugin download. Its tools call back into this same app, carrying
// the caller's MCP access token.
app.route("/", mcp.router);
setMcpAppFetch((request, ...rest) => app.fetch(request, ...rest));

/**
 * Global error handler for unhandled exceptions.
 * Catches any errors not handled by route-level try/catch blocks
 * and returns a consistent 500 response.
 */
app.onError((err, c) => {
  console.error("Unhandled error:", err);
  return c.json(errorResponse("Internal server error"), 500);
});

/**
 * 404 handler for routes that don't match any registered handlers.
 */
app.notFound(c => {
  return c.json(errorResponse("Not found"), 404);
});

export { app };
