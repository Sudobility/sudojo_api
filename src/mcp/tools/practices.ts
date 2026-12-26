/** @fileoverview Technique practice tools (`src/routes/practices.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  ADMIN,
  SOLUTION_NOTE,
  V1,
  solution81,
  techniqueId,
  uuid,
} from "./shared";

const PRACTICES = `${V1}/practices`;
const uuidArg = uuid.describe("Practice UUID");
const PRACTICE_SHAPE =
  "uuid, technique, board (the position, 81 chars, 0 = empty), pencilmarks, solution, hint_data, " +
  "source_example_uuid";

export const practiceTools: ToolSpec[] = [
  {
    name: "get_practice_counts",
    description:
      "List every technique with the number of practice puzzles it has. Each item has technique (id), " +
      "technique_title, count, and `localization` keys. There is no route that lists the practices " +
      "themselves: use get_random_practice.",
    route: `GET ${PRACTICES}/counts`,
  },
  {
    name: "get_random_practice",
    description:
      "Get one random practice puzzle for a technique: a position where that technique is the next " +
      `step, for the user to find. Returns ${PRACTICE_SHAPE}. 404 when the technique has none.` +
      SOLUTION_NOTE,
    route: `GET ${PRACTICES}/technique/:technique/random`,
    input: {
      technique: techniqueId.describe(
        "Technique id to practice (from list_techniques)"
      ),
    },
  },
  {
    name: "get_practice",
    description:
      `Get one practice puzzle by UUID. Returns ${PRACTICE_SHAPE}. 404 if unknown.` +
      SOLUTION_NOTE,
    route: `GET ${PRACTICES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_practice",
    description:
      "Add a practice puzzle for a technique. Returns the new practice." +
      ADMIN,
    route: `POST ${PRACTICES}`,
    input: {
      technique: techniqueId.describe(
        "Technique id the puzzle practices (must exist)"
      ),
      board: z
        .string()
        .length(81)
        .describe(
          "The grid at the moment the technique applies: 81 characters, row by row, 0 = empty"
        ),
      solution: solution81,
      pencilmarks: z
        .string()
        .nullish()
        .describe(
          "Candidate notes: 81 comma-separated cells, each the candidate digits or empty"
        ),
      hint_data: z
        .string()
        .nullish()
        .describe("The solver's hint for this position, as a JSON string"),
      source_example_uuid: uuid
        .nullish()
        .describe(
          "UUID of the technique example this practice was made from, if any"
        ),
    },
  },
  {
    name: "delete_all_practices",
    description:
      "Delete EVERY practice puzzle, for all techniques. IRREVERSIBLE and not undoable from the API. " +
      "Returns { deleted, message }. Only call this when the user has explicitly asked to wipe all " +
      "practices." +
      ADMIN,
    route: `DELETE ${PRACTICES}`,
    input: {
      confirm: z
        .literal(true)
        .describe(
          "Must be true. The route refuses with 400 without this confirmation"
        ),
    },
  },
  {
    name: "delete_practice",
    description:
      "Delete one practice puzzle. IRREVERSIBLE. Returns the deleted practice." +
      ADMIN,
    route: `DELETE ${PRACTICES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "regenerate_practice_hints",
    description:
      "Re-run the solver on every technique example and every practice puzzle and overwrite their " +
      "stored `hint_data`. Long-running (one solver call per row) and it rewrites all rows. Returns " +
      "{ examples: { updated, failed, total }, practices: { updated, failed, total }, failures }." +
      ADMIN,
    route: `POST ${PRACTICES}/regenerate-hints`,
  },
];
