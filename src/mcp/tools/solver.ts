/** @fileoverview Solver tools (`src/routes/solver.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { BITMASK_NOTE, SOLUTION_NOTE, V1 } from "./shared";

const SOLVER = `${V1}/solver`;
const original = z
  .string()
  .length(81)
  .describe(
    "The puzzle's given digits: 81 characters, row by row, 1-9 with 0 for an empty cell"
  );

export const solverTools: ToolSpec[] = [
  {
    name: "get_solver_hint",
    description:
      "Ask the solver for the next logical step in a puzzle. Returns { board, hints }: `board` is the " +
      "grid after the step is applied, and `hints` has " +
      "technique (id; 0 means 'fill in pencilmarks first'), level (1-12), title, and `steps` that " +
      "explain the move cell by cell, each with `localization` string keys. Every hint level is " +
      "available to everyone. Side effect: when the signed-in user has an active play session " +
      "(start_game) on the same `original`, each call awards 2 x hint level points, marks the session " +
      "as hint-assisted (which forfeits the no-hint bonus at finish_game), and adds `points` to the " +
      "result. Fails with 400 '<code>: <message>' when the solver cannot proceed (1 pencilmarks " +
      "required, 2 cannot solve, 3 multiple solutions) and 503 when the solver is down.",
    route: `GET ${SOLVER}/solve`,
    annotations: { readOnlyHint: false },
    input: {
      original,
      user: z
        .string()
        .length(81)
        .optional()
        .describe(
          "Digits the user has entered so far: 81 characters, 0 where the user has entered nothing " +
            "(givens are 0 here too). Default: nothing entered"
        ),
      autopencilmarks: z
        .boolean()
        .optional()
        .describe(
          "true to let the solver fill in all candidates itself (default false)"
        ),
      pencilmarks: z
        .string()
        .optional()
        .describe(
          "The user's candidate notes: 81 comma-separated cells, each the candidate digits or empty " +
            "(e.g. '12,,459,...'). Default: none"
        ),
      techniques: z
        .string()
        .regex(/^\d+(,\d+)*$/)
        .optional()
        .describe(
          "Comma-separated technique ids to prefer, e.g. '7,8'. If no such step exists the solver's " +
            "normal next step is returned instead"
        ),
    },
  },
  {
    name: "validate_puzzle",
    description:
      "Check that a puzzle has exactly one solution and grade it. Returns { board: { level, techniques, " +
      "techniques_bitmask, difficulty_score, solution, ... } }. Fails with 400 '<code>: <message>' when " +
      "the puzzle is invalid (2 cannot solve, 3 multiple solutions) and 503 when the solver is down. Can " +
      "take many seconds on hard puzzles." +
      BITMASK_NOTE +
      SOLUTION_NOTE,
    route: `GET ${SOLVER}/validate`,
    input: {
      original,
      brutalForce: z
        .boolean()
        .optional()
        .describe(
          "Verify uniqueness by brute force as well as by logic (default true)"
        ),
    },
  },
  {
    name: "generate_puzzle",
    description:
      "Generate a brand-new random puzzle with the solver. Returns { board: { board/original, solution, " +
      "level, techniques, techniques_bitmask, difficulty_score, ... } }. The difficulty cannot be " +
      "chosen: for a puzzle at a given level use get_random_board. Nothing is stored. 500 when " +
      "generation fails, 503 when the solver is down." +
      BITMASK_NOTE +
      SOLUTION_NOTE,
    route: `GET ${SOLVER}/generate`,
    input: {
      symmetrical: z
        .boolean()
        .optional()
        .describe("true to generate a puzzle with a symmetrical clue pattern"),
    },
  },
];
