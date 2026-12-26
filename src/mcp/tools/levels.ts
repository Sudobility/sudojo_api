/** @fileoverview Difficulty level tools (`src/routes/levels.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, V1, levelNumber } from "./shared";

const LEVELS = `${V1}/levels`;
const levelArg = levelNumber.describe(
  "Difficulty level number, 1 (easiest) to 12"
);

const fields = {
  text: z.string().nullish().describe("Description of the level"),
  requires_subscription: z
    .boolean()
    .optional()
    .describe("Whether the level is marked as needing a subscription"),
  entitlement: z
    .string()
    .max(255)
    .nullish()
    .describe(
      "Comma-separated entitlement ids that unlock hints for this level in the apps, e.g. 'blue_belt,red_belt'; null for none"
    ),
  offer_id: z
    .string()
    .max(255)
    .nullish()
    .describe(
      "Subscription offering id the apps show to unlock this level; null for none"
    ),
  percentage: z
    .number()
    .min(0)
    .max(1)
    .nullish()
    .describe(
      "Share of all boards at this level, 0-1 (recomputed by update_board_stats)"
    ),
};

export const levelTools: ToolSpec[] = [
  {
    name: "list_levels",
    description:
      "List Sudojo's difficulty levels, easiest first. Each has level (1-12), title, text, " +
      "requires_subscription, entitlement, offer_id, percentage, and `localization` string keys.",
    route: `GET ${LEVELS}`,
  },
  {
    name: "get_level",
    description:
      "Get one difficulty level by its number (1-12). 404 if it does not exist.",
    route: `GET ${LEVELS}/:level`,
    input: { level: levelArg },
  },
  {
    name: "create_level",
    description: "Create a difficulty level. Returns the new row." + ADMIN,
    route: `POST ${LEVELS}`,
    input: {
      level: levelArg,
      title: z
        .string()
        .min(1)
        .max(255)
        .describe("Display title, e.g. 'White Belt'"),
      ...fields,
    },
  },
  {
    name: "update_level",
    description:
      "Update a difficulty level; only the fields given change. Returns the updated row. This edits the " +
      "label and entitlements only: which techniques belong to a level is fixed in code." +
      ADMIN,
    route: `PUT ${LEVELS}/:level`,
    input: {
      level: levelArg,
      title: z.string().min(1).max(255).optional().describe("Display title"),
      ...fields,
    },
  },
  {
    name: "delete_level",
    description:
      "Delete a difficulty level. IRREVERSIBLE, and it cascades: the level's techniques are deleted with " +
      "it, and with them their lessons and practice puzzles. Boards, dailies and challenges at the level " +
      "are kept with level set to null. Returns the deleted row." +
      ADMIN,
    route: `DELETE ${LEVELS}/:level`,
    input: { level: levelArg },
  },
];
