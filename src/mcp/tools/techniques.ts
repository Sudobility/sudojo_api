/** @fileoverview Solving technique tools (`src/routes/techniques.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, V1, levelNumber, techniqueId } from "./shared";

const TECHNIQUES = `${V1}/techniques`;
const techniqueArg = techniqueId.describe(
  "Technique id (1-60 in use; from list_techniques), e.g. 1 = Full House"
);

const fields = {
  text: z.string().nullish().describe("Description of the technique"),
  percentage: z
    .number()
    .min(0)
    .max(1)
    .nullish()
    .describe(
      "Share of boards that need this technique, 0-1 (recomputed by update_board_stats)"
    ),
  strategy_id: z
    .number()
    .int()
    .min(1)
    .nullish()
    .describe(
      "Id of the strategy group this technique belongs to (from list_strategies); null for none"
    ),
};

export const techniqueTools: ToolSpec[] = [
  {
    name: "list_techniques",
    description:
      "List Sudoku solving techniques, ordered by title. Each has technique (id), level (1-12), title, " +
      "path (URL slug such as 'naked-single'), text, dependencies, strategy_id, percentage, and " +
      "`localization` string keys. Use the id wherever a tool takes a technique.",
    route: `GET ${TECHNIQUES}`,
    input: {
      level: levelNumber
        .optional()
        .describe("Only techniques at this difficulty level (1-12)"),
    },
  },
  {
    name: "get_technique_by_path",
    description:
      "Get one technique by its URL slug (`path`), e.g. 'naked-single'. 404 if unknown.",
    route: `GET ${TECHNIQUES}/path/:path`,
    input: {
      path: z
        .string()
        .min(1)
        .max(255)
        .describe("Technique slug, e.g. 'hidden-pair'"),
    },
  },
  {
    name: "get_technique",
    description: "Get one technique by its numeric id. 404 if unknown.",
    route: `GET ${TECHNIQUES}/:technique`,
    input: { technique: techniqueArg },
  },
  {
    name: "create_technique",
    description:
      "Create a technique row. Returns the new row. The technique's level here is display data; the " +
      "level used for boards and hints is fixed in code." +
      ADMIN,
    route: `POST ${TECHNIQUES}`,
    input: {
      technique: techniqueArg,
      level: levelNumber.describe(
        "Difficulty level 1-12 (the level must exist)"
      ),
      title: z
        .string()
        .min(1)
        .max(255)
        .describe("Display title, e.g. 'Naked Pair'"),
      ...fields,
    },
  },
  {
    name: "update_technique",
    description:
      "Update a technique; only the fields given change. Returns the updated row." +
      ADMIN,
    route: `PUT ${TECHNIQUES}/:technique`,
    input: {
      technique: techniqueArg,
      level: levelNumber.optional().describe("Difficulty level 1-12"),
      title: z.string().min(1).max(255).optional().describe("Display title"),
      dependencies: z
        .string()
        .nullish()
        .describe(
          "The techniques this one builds on, in the format existing rows use; null to clear"
        ),
      ...fields,
    },
  },
  {
    name: "delete_technique",
    description:
      "Delete a technique. IRREVERSIBLE, and it cascades: the technique's lesson entries and practice " +
      "puzzles are deleted with it. Returns the deleted row." +
      ADMIN,
    route: `DELETE ${TECHNIQUES}/:technique`,
    input: { technique: techniqueArg },
  },
];
