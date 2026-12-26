/**
 * @fileoverview The one bearer-token verifier every auth middleware uses
 *
 * A Firebase ID token is verified by `services/firebase` (cached). An access
 * token issued by this API's MCP server (`mcpat_...`) resolves to the user who
 * approved that connection, so a route called by an MCP tool authenticates as
 * the same user a Firebase ID token would. The decoded result for an MCP token
 * carries `uid`, `email`, `email_verified` and
 * `firebase.sign_in_provider: "mcp"`, and no other Firebase claim.
 *
 * `adminMiddleware`, `firebaseAuthMiddleware` and `optionalAuthMiddleware`
 * must all import `verifyIdToken` from here, never from `services/firebase`.
 */

import { verifyIdToken as verifyFirebaseIdToken } from "../services/firebase";
import { mcp } from "../mcp";

export const verifyIdToken = mcp.wrapVerifyIdToken(verifyFirebaseIdToken);
