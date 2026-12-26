/**
 * @fileoverview Sudojo API entry point
 *
 * Serves the Hono app assembled in `src/app.ts` (middleware, health checks,
 * API routes, the MCP server, global error handling), initializes the
 * database, and handles graceful shutdown.
 */

import { initDatabase, initGamificationTables, closeDatabase } from "./db";
import { initMcpOAuthTables } from "./db/mcp-oauth";
import { getEnv } from "./lib/env-helper";
import { app } from "./app";

// Initialize database and start server
const port = parseInt(getEnv("PORT", "3000")!);

initDatabase()
  .then(() => initGamificationTables())
  .then(() => initMcpOAuthTables())
  .then(() => {
    console.log(`Server running on http://localhost:${port}`);
  })
  .catch(err => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

/**
 * Graceful shutdown handler.
 * Closes the database connection when the process receives SIGTERM or SIGINT.
 */
function handleShutdown(signal: string) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  closeDatabase()
    .then(() => {
      console.log("Database connection closed.");
      process.exit(0);
    })
    .catch(err => {
      console.error("Error during shutdown:", err);
      process.exit(1);
    });
}

process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("SIGINT", () => handleShutdown("SIGINT"));

export default {
  port,
  fetch: app.fetch,
  // Increase idle timeout for long-running requests like /validate (default is 10s)
  idleTimeout: 120, // 2 minutes
};

// Export app for testing
export { app };
