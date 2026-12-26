/** @fileoverview Strategy group tools (`src/routes/strategies.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, V1 } from "./shared";

const STRATEGIES = `${V1}/strategies`;
const strategyArg = z
  .number()
  .int()
  .min(1)
  .describe("Strategy id (from list_strategies)");

export const strategyTools: ToolSpec[] = [
  {
    name: "list_strategies",
    description:
      "List the strategy groups that techniques are organized into (e.g. naked subsets, fish), easiest " +
      "first. Each has strategy (id), difficulty, stub (slug).",
    route: `GET ${STRATEGIES}`,
  },
  {
    name: "get_strategy_by_stub",
    description:
      "Get one strategy group by its slug (`stub`), e.g. 'naked-subsets'. 404 if unknown.",
    route: `GET ${STRATEGIES}/stub/:stub`,
    input: { stub: z.string().min(1).max(255).describe("Strategy slug") },
  },
  {
    name: "get_strategy",
    description: "Get one strategy group by its numeric id. 404 if unknown.",
    route: `GET ${STRATEGIES}/:strategy`,
    input: { strategy: strategyArg },
  },
  {
    name: "create_strategy",
    description: "Create a strategy group. Returns the new row." + ADMIN,
    route: `POST ${STRATEGIES}`,
    input: {
      difficulty: z
        .number()
        .int()
        .min(1)
        .describe("Sort order by difficulty, 1 = easiest"),
      stub: z.string().min(1).max(255).describe("Unique slug, e.g. 'wings'"),
    },
  },
  {
    name: "update_strategy",
    description:
      "Update a strategy group; only the fields given change. Returns the updated row." +
      ADMIN,
    route: `PUT ${STRATEGIES}/:strategy`,
    input: {
      strategy: strategyArg,
      difficulty: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Sort order by difficulty"),
      stub: z.string().min(1).max(255).optional().describe("Unique slug"),
    },
  },
  {
    name: "delete_strategy",
    description:
      "Delete a strategy group. IRREVERSIBLE. Techniques in the group are kept with strategy_id set to " +
      "null. Returns the deleted row." +
      ADMIN,
    route: `DELETE ${STRATEGIES}/:strategy`,
    input: { strategy: strategyArg },
  },
];
