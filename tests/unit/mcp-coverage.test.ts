/**
 * The MCP server must cover the API, route for route.
 *
 * This is what enforces "when the API changes, the MCP server changes with
 * it": a route added without a tool, or a tool left pointing at a route that
 * was renamed or removed, fails here. Fix it by updating the tool in
 * `src/mcp/tools/`, not by growing `ignore`.
 *
 * The app is the real one from `src/app.ts` (which opens no database and
 * starts no listener). Nothing here reaches a database: the routes that are
 * called (`/mcp/info`, `/mcp/plugin.zip`, the 401 on `/mcp`, health) never
 * query one.
 */
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  assertRouteCoverage,
  checkRouteCoverage,
  listAppRoutes,
} from "@sudobility/mcp_service/testing";

vi.hoisted(() => {
  // solver-proxy reads SOLVER_URL at import time. Nothing here calls it.
  process.env.SOLVER_URL = "http://solver.invalid";
  process.env.API_URL = "https://api.example.test";
});

// services/firebase initializes firebase-admin from credentials at import.
vi.mock("../../src/services/firebase", () => ({
  verifyIdToken: vi.fn(async () => {
    throw new Error("invalid token");
  }),
  isSiteAdmin: () => false,
  isAnonymousUser: () => false,
  getUserInfo: async () => null,
  deleteUserAccount: async () => ({ userDeleted: false }),
  getAppleSignInConfig: () => null,
}));

const { app } = await import("../../src/app");
const { mcpTools } = await import("../../src/mcp");

const json = (res: Response): Promise<any> => res.json();

const call = async (path: string, init?: RequestInit) =>
  app.fetch(new Request(`http://localhost${path}`, init));

describe("MCP route coverage", () => {
  it("has a tool for every route, and no tool for a route that is gone", () => {
    const routes = listAppRoutes(app);
    // Guard against a vacuous pass if route listing ever stops working.
    expect(routes.length).toBeGreaterThan(85);
    // No route is ignored. An entry added here needs a comment saying why.
    assertRouteCoverage(app, mcpTools, { ignore: [] });
    expect(checkRouteCoverage(app, mcpTools)).toEqual({
      missing: [],
      stale: [],
    });
  });

  it("gives every tool a description, and every input field one too", () => {
    for (const tool of mcpTools.list()) {
      expect(tool.description.length, tool.name).toBeGreaterThan(20);
      // Checked on the JSON Schema, which is what the model is shown.
      const shown = z.toJSONSchema(z.object(tool.input ?? {}), {
        io: "input",
      }) as { properties?: Record<string, { description?: string }> };
      for (const [key, property] of Object.entries(shown.properties ?? {})) {
        expect(property.description, `${tool.name}.${key}`).toBeTruthy();
      }
      expect(Object.keys(shown.properties ?? {})).toEqual(
        Object.keys(tool.input ?? {})
      );
    }
  });

  it("mounts the MCP endpoints", () => {
    const paths = new Set(listAppRoutes(app));
    for (const route of [
      "POST /mcp",
      "GET /mcp/info",
      "GET /mcp/plugin.zip",
      "GET /.well-known/oauth-authorization-server",
      "POST /oauth/token",
    ]) {
      expect(paths.has(route), route).toBe(true);
    }
  });
});

describe("MCP server wiring", () => {
  it("describes itself to the frontend", async () => {
    const res = await call("/mcp/info");
    expect(res.status).toBe(200);
    const info = (await json(res)).data;
    expect(info.name).toBe("sudojo");
    expect(info.title).toBe("Sudojo");
    expect(info.auth).toBe("oauth");
    expect(info.mcp_url).toBe("https://api.example.test/mcp");
    expect(info.tool_count).toBe(mcpTools.list().length);
    expect(info.skills.map((s: { name: string }) => s.name)).toEqual(
      expect.arrayContaining(["sudojo-play", "sudojo-content-admin"])
    );
  });

  it("refuses an unauthenticated client and points it at sign-in", async () => {
    const res = await call("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain(
      "/.well-known/oauth-protected-resource/mcp"
    );
    const meta = await json(
      await call("/.well-known/oauth-authorization-server")
    );
    expect(meta.authorization_endpoint).toMatch(/\/oauth\/authorize$/);
  });

  it("will not treat an API-key header as a credential", async () => {
    // ADMIN_API_KEY is only an anonymous bypass on /solver/solve. It must not
    // open the MCP endpoint.
    const res = await call("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "anything" },
      body: "{}",
    });
    expect(res.status).toBe(401);
  });

  it("serves the plugin with the skills and this server's URL", async () => {
    const zip = await call("/mcp/plugin.zip");
    expect(zip.status).toBe(200);
    const bytes = Buffer.from(await zip.arrayBuffer());
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    for (const name of [
      "sudojo/.claude-plugin/plugin.json",
      "sudojo/.mcp.json",
      "sudojo/skills/sudojo-play/SKILL.md",
      "sudojo/skills/sudojo-content-admin/SKILL.md",
    ]) {
      expect(bytes.includes(name), name).toBe(true);
    }
  });

  it("leaves the API routes reachable beside it", async () => {
    const res = await call("/health");
    expect(res.status).toBe(200);
    expect((await json(res)).data.status).toBe("healthy");
  });
});
