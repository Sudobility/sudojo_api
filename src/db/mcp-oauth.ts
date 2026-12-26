/**
 * @fileoverview Storage for the MCP server's OAuth state
 *
 * Three tables from @sudobility/mcp_service (`mcp_oauth_clients`,
 * `mcp_oauth_requests`, `mcp_oauth_tokens`) in the default schema, created at
 * boot like every other table: `initMcpOAuthTables()` runs after
 * `initGamificationTables()` in `src/index.ts` and `src/db/init.ts`.
 * Idempotent (CREATE ... IF NOT EXISTS). Only token hashes are stored.
 */

import { sql } from "drizzle-orm";
import { createPgOAuthStore, drizzleRunner } from "@sudobility/mcp_service";
import { db } from "./index";

export const mcpOAuthStore = createPgOAuthStore({
  run: drizzleRunner(db, sql),
});

/** Create the MCP OAuth tables if they do not exist. */
export async function initMcpOAuthTables(): Promise<void> {
  await mcpOAuthStore.init();
}
