/**
 * The MCP server's sign-in and tool path, without a database.
 *
 * `tests/mcp.db.test.ts` covers this against real tables but is run by hand.
 * This is the part CI can check: an MCP client signs in through OAuth (kept
 * in the package's in-memory store here), and a tool call reaches the route
 * through the real auth middleware, which must accept the MCP access token as
 * the user who approved it. Routes run over the fake postgres client.
 */
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fakePostgres as pg } from "./fake-postgres";

vi.hoisted(() => {
  // solver-proxy reads SOLVER_URL at import time. Nothing here calls it.
  process.env.SOLVER_URL = "http://solver.invalid";
});

vi.mock("../../src/db", async importOriginal => {
  const actual = await importOriginal<typeof import("../../src/db")>();
  const { fakePostgres } = await import("./fake-postgres");
  return { ...actual, db: fakePostgres.db };
});

vi.mock("../../src/db/mcp-oauth", async () => {
  const { createMemoryOAuthStore } = await import("@sudobility/mcp_service");
  return {
    mcpOAuthStore: createMemoryOAuthStore(),
    initMcpOAuthTables: async () => undefined,
  };
});

// Firebase: `id:admin`, `id:player` and `id:guest` stand for valid ID tokens.
vi.mock("../../src/services/firebase", () => ({
  verifyIdToken: vi.fn(async (token: string) => {
    if (token === "id:admin") {
      return {
        uid: "admin-1",
        email: "admin@example.com",
        firebase: { sign_in_provider: "password" },
      };
    }
    if (token === "id:player") {
      return {
        uid: "player-1",
        email: "player@example.com",
        firebase: { sign_in_provider: "google.com" },
      };
    }
    if (token === "id:guest") {
      return { uid: "guest-1", firebase: { sign_in_provider: "anonymous" } };
    }
    throw new Error("invalid token");
  }),
  isSiteAdmin: (email: string | undefined) => email === "admin@example.com",
  isAnonymousUser: (decoded: { firebase?: { sign_in_provider?: string } }) =>
    decoded.firebase?.sign_in_provider === "anonymous",
  getUserInfo: async () => null,
  deleteUserAccount: async () => ({ userDeleted: false }),
  getAppleSignInConfig: () => null,
}));

const { app } = await import("../../src/app");

const BASE = "http://localhost:3000";
const REDIRECT = "http://localhost:49152/callback";
const VERIFIER = "flow-verifier-".padEnd(64, "x");
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");

const json = (res: Response): Promise<any> => res.json();

const call = async (path: string, init?: RequestInit) =>
  app.fetch(new Request(BASE + path, init));

const form = (fields: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString(),
});

async function startAuthorization() {
  const registered = await call("/oauth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Flow Client",
      redirect_uris: ["http://localhost/callback"],
    }),
  });
  expect(registered.status).toBe(201);
  const clientId = (await json(registered)).client_id as string;
  const authorize = await call(
    `/oauth/authorize?response_type=code&client_id=${clientId}&state=s` +
      `&redirect_uri=${encodeURIComponent(REDIRECT)}` +
      `&code_challenge=${CHALLENGE}&code_challenge_method=S256`
  );
  expect(authorize.status).toBe(302);
  const consent = new URL(authorize.headers.get("location")!);
  // The approval page is the web app's, at exactly /oauth/authorize.
  expect(consent.origin + consent.pathname).toBe(
    "https://sudojo.com/oauth/authorize"
  );
  return { clientId, requestId: consent.searchParams.get("request_id")! };
}

const approve = (requestId: string, bearer: string) =>
  call(`/oauth/requests/${requestId}/approve`, {
    method: "POST",
    headers: { authorization: `Bearer ${bearer}` },
  });

async function signIn(idToken: string) {
  const { clientId, requestId } = await startAuthorization();
  const approved = await approve(requestId, idToken);
  expect(approved.status).toBe(200);
  const code = new URL(
    (await json(approved)).data.redirect_to
  ).searchParams.get("code")!;
  const exchanged = await call(
    "/oauth/token",
    form({
      grant_type: "authorization_code",
      code,
      code_verifier: VERIFIER,
      client_id: clientId,
      redirect_uri: REDIRECT,
    })
  );
  expect(exchanged.status).toBe(200);
  return (await json(exchanged)).access_token as string;
}

async function connect(accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
    fetch: async (input, init) => app.fetch(new Request(input as any, init)),
  });
  const client = new Client({ name: "flow", version: "0.0.0" });
  await client.connect(transport);
  return client;
}

const text = (result: any): string => result.content[0].text;

describe("MCP sign-in and tool calls", () => {
  beforeEach(() => {
    pg.reset();
  });

  it("lists one tool per route to a signed-in client", async () => {
    const client = await connect(await signIn("id:player"));
    const { tools } = await client.listTools();
    expect(tools.length).toBe(80);
    for (const tool of tools) {
      expect(tool.description, tool.name).toBeTruthy();
    }
    await client.close();
  });

  it("runs a public read through the route", async () => {
    const client = await connect(await signIn("id:player"));
    const result: any = await client.callTool({
      name: "list_strategies",
      arguments: {},
    });
    expect(result.isError, text(result)).toBeFalsy();
    expect(JSON.parse(text(result))).toEqual([]);
    expect(pg.executed.at(-1)!.query).toMatch(/from "strategies"/);
    await client.close();
  });

  it("authenticates a user route as the user who approved", async () => {
    const client = await connect(await signIn("id:player"));
    const result: any = await client.callTool({
      name: "get_my_stats",
      arguments: {},
    });
    expect(result.isError, text(result)).toBeFalsy();
    expect(JSON.parse(text(result))).toMatchObject({
      totalPoints: 0,
      gamesCompleted: 0,
    });
    // The route looked up the approving user's rows, nobody else's.
    const statsQuery = pg.executed.find(q => /"user_stats"/.test(q.query))!;
    expect(statsQuery.params).toContain("player-1");
    await client.close();
  });

  it("keeps admin writes for site admins", async () => {
    const player = await connect(await signIn("id:player"));
    const refused: any = await player.callTool({
      name: "create_strategy",
      arguments: { difficulty: 1, stub: "mcp-flow" },
    });
    expect(refused.isError).toBe(true);
    expect(text(refused)).toMatch(/Sudojo API error \(HTTP 403\)/);
    expect(pg.executed).toHaveLength(0);
    await player.close();

    const admin = await connect(await signIn("id:admin"));
    const created: any = await admin.callTool({
      name: "create_strategy",
      arguments: { difficulty: 1, stub: "mcp-flow" },
    });
    expect(created.isError, text(created)).toBeFalsy();
    expect(pg.executed.at(-1)!.query).toMatch(/insert into "strategies"/);
    await admin.close();
  });

  it("stops bad input at the tool's schema, before any route runs", async () => {
    const client = await connect(await signIn("id:admin"));
    const result: any = await client.callTool({
      name: "create_level",
      arguments: { level: 99, title: "x" },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/level/);
    expect(pg.executed).toHaveLength(0);
    await client.close();
  });

  it("lets the REST API accept the MCP access token as the same user", async () => {
    const accessToken = await signIn("id:player");
    const res = await call("/api/v1/gamification/stats", {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);

    const forged = await call("/api/v1/gamification/stats", {
      headers: { authorization: "Bearer mcpat_not-a-real-token" },
    });
    expect(forged.status).toBe(401);
  });

  it("will not approve a connection with an MCP token", async () => {
    const accessToken = await signIn("id:player");
    const { requestId } = await startAuthorization();
    expect((await approve(requestId, accessToken)).status).toBe(401);
  });

  it("will not let a guest (anonymous) session approve a connection", async () => {
    // An MCP token does not say how its user signed in, so a guest who got
    // one would pass the routes' anonymous-user check.
    const { requestId } = await startAuthorization();
    expect((await approve(requestId, "id:guest")).status).toBe(401);
  });
});
