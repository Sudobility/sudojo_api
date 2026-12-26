/**
 * The MCP server end to end, against a real (local) database: an MCP client
 * signs a user in through OAuth, then drives the API through tools.
 *
 * Firebase is the mock from tests/setup.db.ts: `test-firebase-token` is a
 * valid ID token for the site admin `test@example.com` (uid `test-user-123`).
 * Everything else is real: the OAuth tables, the auth middleware (which must
 * accept the MCP access token as that same user), and the routes.
 */
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { app } from "../src/app";
import { initGamificationTables } from "../src/db";
import { initMcpOAuthTables } from "../src/db/mcp-oauth";
import {
  TEST_FIREBASE_TOKEN,
  TEST_USER_ID,
  cleanupTestDatabase,
  setupTestDatabase,
} from "./db-helpers";

const BASE = "http://localhost:3000";
const REDIRECT = "http://localhost:49152/callback";
const VERIFIER = "e2e-verifier-".padEnd(64, "x");
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");

const json = (res: Response): Promise<any> => res.json();

const call = async (path: string, init?: RequestInit) =>
  app.fetch(new Request(BASE + path, init));

const form = (fields: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString(),
});

/** Register a client and get as far as the approval page's request id. */
async function startAuthorization() {
  const registered = await call("/oauth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "E2E Client",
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
  expect(consent.pathname).toBe("/oauth/authorize");
  return { clientId, requestId: consent.searchParams.get("request_id")! };
}

/** What an MCP client and the web app's approval page do, in order. */
async function signIn() {
  const { clientId, requestId } = await startAuthorization();

  const approved = await call(`/oauth/requests/${requestId}/approve`, {
    method: "POST",
    headers: { authorization: `Bearer ${TEST_FIREBASE_TOKEN}` },
  });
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
  const tokens = await json(exchanged);
  return {
    clientId,
    accessToken: tokens.access_token as string,
    refreshToken: tokens.refresh_token as string,
  };
}

async function connect(headers: Record<string, string>) {
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers },
    fetch: async (input, init) => app.fetch(new Request(input as any, init)),
  });
  const client = new Client({ name: "e2e", version: "0.0.0" });
  await client.connect(transport);
  return client;
}

const text = (result: any): string => result.content[0].text;
const data = (result: any) => {
  expect(result.isError, text(result)).toBeFalsy();
  return JSON.parse(text(result));
};

describe("MCP server (end to end)", () => {
  beforeAll(async () => {
    await setupTestDatabase();
    await initGamificationTables();
    await initMcpOAuthTables();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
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
  });

  it("signs in through OAuth and drives the API as that user", async () => {
    const { accessToken } = await signIn();
    const client = await connect({ authorization: `Bearer ${accessToken}` });

    const { tools } = await client.listTools();
    expect(tools.length).toBeGreaterThan(75);

    // An admin write, through adminMiddleware: the MCP token resolves to the
    // site admin who approved the connection.
    const created = data(
      await client.callTool({
        name: "create_level",
        arguments: { level: 7, title: "MCP E2E Level" },
      })
    );
    expect(created.level).toBe(7);

    // A public read.
    const listed = data(
      await client.callTool({ name: "list_levels", arguments: {} })
    );
    expect(listed.map((l: any) => l.title)).toContain("MCP E2E Level");

    // A partial update sends only the fields given.
    const updated = data(
      await client.callTool({
        name: "update_level",
        arguments: { level: 7, text: "updated through MCP" },
      })
    );
    expect(updated.title).toBe("MCP E2E Level");
    expect(updated.text).toBe("updated through MCP");

    // A user route, through firebaseAuthMiddleware.
    const stats = data(
      await client.callTool({ name: "get_my_stats", arguments: {} })
    );
    expect(stats).toMatchObject({ totalPoints: expect.any(Number) });

    // Bad input is stopped by the tool's own schema, before any route runs.
    const invalid = await client.callTool({
      name: "create_level",
      arguments: { level: 99, title: "x" },
    });
    expect(invalid.isError).toBe(true);
    expect(text(invalid)).toMatch(/level/);

    // A route's refusal comes back with its status and message.
    const missing = await client.callTool({
      name: "get_level",
      arguments: { level: 12 },
    });
    expect(missing.isError).toBe(true);
    expect(text(missing)).toMatch(/Sudojo API error \(HTTP 404\)/);

    // Another user's account is as closed to the tool as to the REST API.
    const foreign = await client.callTool({
      name: "get_user",
      arguments: { userId: "someone-else" },
    });
    expect(foreign.isError).toBe(true);
    expect(text(foreign)).toMatch(/HTTP 403/);

    data(
      await client.callTool({ name: "delete_level", arguments: { level: 7 } })
    );
    await client.close();
  });

  it("lets the REST API accept the MCP access token as the same user", async () => {
    const { accessToken } = await signIn();
    const res = await call("/api/v1/gamification/stats", {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(200);

    const other = await call("/api/v1/users/not-" + TEST_USER_ID, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(other.status).toBe(403);
  });

  it("stops working when the grant is revoked", async () => {
    const { accessToken, refreshToken, clientId } = await signIn();
    const revoked = await call("/oauth/revoke", form({ token: refreshToken }));
    expect(revoked.status).toBe(200);

    const res = await call("/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: "{}",
    });
    expect(res.status).toBe(401);

    const rest = await call("/api/v1/gamification/stats", {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(rest.status).toBe(401);

    const refreshed = await call(
      "/oauth/token",
      form({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
      })
    );
    expect(refreshed.status).toBe(400);
  });

  it("will not approve a connection with an MCP token", async () => {
    const { accessToken } = await signIn();
    const { requestId } = await startAuthorization();
    const attempt = await call(`/oauth/requests/${requestId}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(attempt.status).toBe(401);
  });

  it("serves the plugin with the skills and this server's URL", async () => {
    const info = (await json(await call("/mcp/info"))).data;
    expect(info.auth).toBe("oauth");
    expect(info.mcp_url).toMatch(/\/mcp$/);
    const zip = await call("/mcp/plugin.zip");
    expect(zip.status).toBe(200);
    const bytes = Buffer.from(await zip.arrayBuffer());
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    expect(bytes.includes("sudojo/skills/sudojo-play/SKILL.md")).toBe(true);
  });
});
