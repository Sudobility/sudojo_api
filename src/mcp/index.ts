/**
 * @fileoverview Sudojo's MCP server
 *
 * Served by this API at `/mcp` (@sudobility/mcp_service) and mounted in
 * `src/app.ts`. Every tool wraps one route and calls it in-process with the
 * caller's credential, so the MCP surface is the REST API, nothing more.
 *
 * KEEP THE TOOLS IN SYNC WITH THE ROUTES: `tests/unit/mcp-coverage.test.ts`
 * fails when a route has no tool or a tool names a route that is gone.
 *
 * Sign-in is OAuth: the MCP client sends the user to the web app
 * (`APP_URL/oauth/authorize`) to approve, and then acts as that user, with the
 * same reach as their Firebase ID token (site admins stay site admins).
 */

import { resolve } from "node:path";
import {
  createMcpService,
  createToolRegistry,
  type AppFetch,
} from "@sudobility/mcp_service";
import pkg from "../../package.json" with { type: "json" };
import { mcpOAuthStore } from "../db/mcp-oauth";
import { getEnv } from "../lib/env-helper";
import {
  isAnonymousUser,
  verifyIdToken as verifyFirebaseIdToken,
} from "../services/firebase";
import { allTools } from "./tools";

export const mcpTools = createToolRegistry("Sudojo API").addAll(allTools);

let appFetch: AppFetch | undefined;

/** Called once by `src/app.ts` with the root app's fetch. */
export function setMcpAppFetch(fetch: AppFetch): void {
  appFetch = fetch;
}

const appUrl = (getEnv("APP_URL") ?? "https://sudojo.com").replace(/\/+$/, "");

export const mcp = createMcpService({
  name: "sudojo",
  title: "Sudojo",
  version: pkg.version,
  description:
    "Sudojo is a Sudoku learning platform. These tools read its puzzles (boards, dailies, challenges, " +
    "technique examples and practices) and learning content (levels 1-12, techniques, strategies, lessons, " +
    "communities), ask the solver for hints, validation and new puzzles, read a puzzle from a photo, track " +
    "play sessions, points and badges, and let site admins manage the content.",
  instructions:
    "Puzzles are 81-character strings, row by row, digits 1-9 with 0 for an empty cell. " +
    "Difficulty is a level 1-12; techniques have ids 1-60 (list_techniques). " +
    "To get a puzzle use get_todays_daily, get_random_board or generate_puzzle; for the next step of a " +
    "solve call get_solver_hint with the original puzzle and the user's current digits. " +
    "Technique bitmasks set bit N for technique id N: read the exact `*_bitmask` decimal-string fields, " +
    "not the lossy numeric ones. `solution` fields in read responses may be encrypted (`enc:` prefix). " +
    "Tools that create, update or delete content need a site-admin account; the user tools " +
    "(play, stats, account) act on the signed-in user only.",
  fetch: () => {
    if (!appFetch) throw new Error("MCP: app fetch not set");
    return appFetch;
  },
  tools: mcpTools,
  publicUrl: getEnv("API_URL"),
  auth: {
    oauth: {
      store: mcpOAuthStore,
      // The ORIGINAL Firebase verifier, never the wrapped one in
      // middleware/verifyToken.ts: approving a connection takes a real login,
      // not an existing MCP token. Guests are refused here because an MCP
      // token no longer says how its user signed in, and the routes reject
      // anonymous Firebase users by that claim.
      verifyIdToken: async token => {
        const decoded = await verifyFirebaseIdToken(token);
        if (isAnonymousUser(decoded)) {
          throw new Error("Sign in with a Sudojo account to connect.");
        }
        return decoded;
      },
      consentUrl: `${appUrl}/oauth/authorize`,
    },
  },
  plugin: {
    description:
      "Sudojo Sudoku learning platform: fetch and generate puzzles, get step-by-step solving hints, " +
      "study techniques, and track progress from Claude.",
    author: { name: "Sudobility", email: "support@sudobility.com" },
    homepage: "https://sudojo.com",
    license: pkg.license,
    skillsDir: resolve(process.cwd(), "skills"),
  },
});
