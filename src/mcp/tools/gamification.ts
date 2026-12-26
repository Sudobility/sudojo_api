/** @fileoverview Points and badge tools (`src/routes/gamification.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, USER, V1 } from "./shared";

const GAMIFICATION = `${V1}/gamification`;
const badgeKeyArg = z
  .string()
  .min(1)
  .max(100)
  .describe("Badge key (from list_badges), e.g. 'level_3' or 'games_100'");

const badgeFields = {
  description: z.string().nullish().describe("What the badge is awarded for"),
  iconUrl: z
    .string()
    .url()
    .max(500)
    .nullish()
    .describe("URL of the badge's icon"),
  requirementValue: z
    .number()
    .int()
    .nullish()
    .describe(
      "The number to reach: the level for a level badge, the game count for a games badge"
    ),
};

export const gamificationTools: ToolSpec[] = [
  {
    name: "list_badges",
    description:
      "List every badge that can be earned. Each has badgeKey, badgeType, title, description, iconUrl, " +
      "requirementValue, and `localization` string keys. Level badges are `level_<n>` (a perfect game " +
      "at level n) and milestone badges are `games_<n>` (n games completed).",
    route: `GET ${GAMIFICATION}/badges`,
  },
  {
    name: "get_my_stats",
    description:
      "Get the signed-in user's progress: { totalPoints, userLevel, gamesCompleted, badges } where " +
      "badges are the ones earned, each with earnedAt. A user who has never played gets zeros." +
      USER,
    route: `GET ${GAMIFICATION}/stats`,
  },
  {
    name: "get_my_point_history",
    description:
      "List the signed-in user's point transactions, oldest first. Each has points, transactionType " +
      "('puzzle_complete' or a hint award), metadata (level, multipliers, elapsed time) and createdAt. " +
      "Page with limit and offset to reach recent ones." +
      USER,
    route: `GET ${GAMIFICATION}/history`,
    input: {
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Page size, 1-100 (default 20)"),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Number of transactions to skip (default 0)"),
    },
  },
  {
    name: "create_badge",
    description:
      "Define a new badge. Returns the new definition. 409 if the badgeKey already exists. Awards are " +
      "made by the play routes only for the `level_<n>` and `games_<n>` keys." +
      ADMIN,
    route: `POST ${GAMIFICATION}/badges`,
    input: {
      badgeType: z
        .string()
        .min(1)
        .max(50)
        .describe("Badge family, e.g. 'level' or 'games'"),
      badgeKey: z
        .string()
        .min(1)
        .max(100)
        .describe(
          "Unique key, e.g. 'level_3' or 'games_100'. Cannot be changed later"
        ),
      title: z.string().min(1).max(255).describe("Display title"),
      ...badgeFields,
    },
  },
  {
    name: "update_badge",
    description:
      "Update a badge definition; only the fields given change. Returns the updated definition. 404 if " +
      "the key is unknown." +
      ADMIN,
    route: `PUT ${GAMIFICATION}/badges/:badgeKey`,
    input: {
      badgeKey: badgeKeyArg,
      badgeType: z.string().min(1).max(50).optional().describe("Badge family"),
      title: z.string().min(1).max(255).optional().describe("Display title"),
      ...badgeFields,
    },
  },
  {
    name: "delete_badge",
    description:
      "Delete a badge definition. IRREVERSIBLE. Fails (500) while any user has earned the badge, and " +
      "once it is gone the play routes silently stop awarding it. 404 if the key is unknown." +
      ADMIN,
    route: `DELETE ${GAMIFICATION}/badges/:badgeKey`,
    input: { badgeKey: badgeKeyArg },
  },
];
