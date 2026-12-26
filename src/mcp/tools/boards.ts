/** @fileoverview Puzzle board tools (`src/routes/boards.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  ADMIN,
  BITMASK_INPUT,
  BITMASK_NOTE,
  SOLUTION_NOTE,
  V1,
  bitmask,
  board81,
  difficultyScore,
  levelNumber,
  solution81,
  uuid,
} from "./shared";

const BOARDS = `${V1}/boards`;
const uuidArg = uuid.describe(
  "Board UUID (from list_boards or get_random_board)"
);
const BOARD_SHAPE =
  "uuid, level (1-12), symmetrical, board (81 chars, 0 = empty), solution, techniques, " +
  "techniques_bitmask, difficulty_score";

export const boardTools: ToolSpec[] = [
  {
    name: "list_boards",
    description:
      `List puzzle boards from the library. Each has ${BOARD_SHAPE}. Filters are ANDed. The library is ` +
      "large and there is no default page size: always pass `limit`." +
      BITMASK_NOTE +
      SOLUTION_NOTE,
    route: `GET ${BOARDS}`,
    input: {
      level: levelNumber
        .optional()
        .describe("Only boards at this difficulty level (1-12)"),
      technique_bit: bitmask
        .optional()
        .describe(
          "Only boards needing ANY of the techniques in this bitmask (for one technique id N pass 2^N). " +
            BITMASK_INPUT
        ),
      techniques: bitmask
        .optional()
        .describe(
          "Only boards whose technique bitmask equals this exactly (0 also matches boards with none). " +
            BITMASK_INPUT
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of boards to return"),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Number of boards to skip (use with limit)"),
    },
  },
  {
    name: "get_board_counts",
    description:
      "Count the boards in the library. Returns { total, withoutTechniques } (boards not yet analyzed).",
    route: `GET ${BOARDS}/counts`,
  },
  {
    name: "get_board_counts_by_technique",
    description:
      "Count boards per technique. Returns a map of technique id (1-60) to the number of boards that " +
      "need it. Slow: it runs one query per technique.",
    route: `GET ${BOARDS}/counts/by-technique`,
  },
  {
    name: "get_random_board",
    description:
      `Get one random puzzle board, optionally at a given level. Returns ${BOARD_SHAPE}. 404 when no ` +
      "board matches. Use this to hand the user a puzzle of a chosen difficulty." +
      SOLUTION_NOTE,
    route: `GET ${BOARDS}/random`,
    input: {
      level: levelNumber
        .optional()
        .describe("Difficulty level 1-12; omit for any level"),
      symmetrical: z
        .boolean()
        .optional()
        .describe("true to return only boards with a symmetrical clue pattern"),
    },
  },
  {
    name: "get_board",
    description:
      `Get one board by UUID. Returns ${BOARD_SHAPE}. 404 if unknown.` +
      SOLUTION_NOTE,
    route: `GET ${BOARDS}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "update_board_stats",
    description:
      "Recompute `percentage` on every level and technique from the boards in the library (the share of " +
      "analyzed boards at each level, and needing each technique). Overwrites the stored values. Returns " +
      "{ levels, techniques } maps of the new ratios." +
      ADMIN,
    route: `POST ${BOARDS}/update-stats`,
  },
  {
    name: "create_board",
    description:
      "Add a puzzle board to the library. Run validate_puzzle first and store its level, techniques " +
      "bitmask and difficulty_score. Returns the new board." +
      ADMIN,
    route: `POST ${BOARDS}`,
    input: {
      board: board81,
      solution: solution81,
      level: levelNumber
        .nullish()
        .describe("Difficulty level 1-12 (the level must exist)"),
      symmetrical: z
        .boolean()
        .optional()
        .describe("Whether the clue pattern is symmetrical (default false)"),
      techniques: bitmask.optional().describe(BITMASK_INPUT + ". Default 0"),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "update_board",
    description:
      "Update a board; only the fields given change. Returns the updated board." +
      ADMIN,
    route: `PUT ${BOARDS}/:uuid`,
    input: {
      uuid: uuidArg,
      board: board81.optional(),
      solution: solution81.optional(),
      level: levelNumber.nullish().describe("Difficulty level 1-12"),
      symmetrical: z
        .boolean()
        .optional()
        .describe("Whether the clue pattern is symmetrical"),
      techniques: bitmask.optional().describe(BITMASK_INPUT),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "delete_board",
    description:
      "Delete a board from the library. IRREVERSIBLE. Dailies, challenges and examples that reference it " +
      "keep their own copy of the puzzle. Returns the deleted board." +
      ADMIN,
    route: `DELETE ${BOARDS}/:uuid`,
    input: { uuid: uuidArg },
  },
];
