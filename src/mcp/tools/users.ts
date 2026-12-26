/** @fileoverview Account tools (`src/routes/users.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import { compact, type ToolSpec } from "@sudobility/mcp_service";
import { V1 } from "./shared";

const USERS = `${V1}/users`;
const userId = z
  .string()
  .min(1)
  .max(128)
  .describe(
    "The signed-in user's own Firebase user id. Any other id is refused with 403"
  );
const testMode = z
  .boolean()
  .optional()
  .describe(
    "true to count sandbox (test) purchases as subscriptions; leave unset in normal use"
  );

export const userTools: ToolSpec[] = [
  {
    name: "get_user",
    description:
      "Get the signed-in user's account info (user id, email and profile fields from their login). Only " +
      "works for the caller's own userId: 403 for anyone else's, for a deleted account, or when the " +
      "user is not found.",
    route: `GET ${USERS}/:userId`,
    input: { userId },
  },
  {
    name: "get_user_subscription",
    description:
      "Get the signed-in user's subscription. Returns { hasSubscription, entitlements, " +
      "subscriptionStartedAt, platform, productIdentifier, expiresDate, sandbox, store, willRenew, " +
      "managementUrl }. Entitlements (e.g. blue_belt, red_belt) are what the apps use to unlock hints " +
      "for higher levels. Own userId only (403 otherwise); 500 when the subscription service is not " +
      "configured.",
    route: `GET ${USERS}/:userId/subscriptions`,
    input: {
      userId,
      testMode,
      nativeIap: z
        .boolean()
        .optional()
        .describe(
          "Only relevant to guest (anonymous) app users on native in-app purchase; leave unset"
        ),
    },
  },
  {
    name: "delete_user_account",
    description:
      "Delete the signed-in user's Sudojo account. IRREVERSIBLE: the account is marked deleted, the " +
      "Firebase login is removed, and the user can no longer sign in or use this connection. Refused " +
      "with 409 while a subscription is active (the user must cancel it first) and 410 if already " +
      "deleted. Own userId only. Returns { deleted: true }. Never call this unless the user has " +
      "explicitly asked to delete their account, and confirm with them first.",
    route: `DELETE ${USERS}/:userId`,
    input: {
      userId,
      testMode,
      googleAccessToken: z
        .string()
        .optional()
        .describe(
          "A Google OAuth access token for the user, to revoke Sudojo's Google sign-in grant"
        ),
      appleAuthorizationCode: z
        .string()
        .optional()
        .describe(
          "A Sign in with Apple authorization code, to revoke Sudojo's Apple sign-in grant"
        ),
    },
    // DELETE with a JSON body: the default handler would put these in the query.
    run: async (args, api) => {
      const body = compact({
        googleAccessToken: args.googleAccessToken,
        appleAuthorizationCode: args.appleAuthorizationCode,
      });
      return api.del(`${USERS}/${api.seg(args.userId)}`, {
        query: { testMode: args.testMode },
        body: Object.keys(body).length > 0 ? body : undefined,
      });
    },
  },
];
