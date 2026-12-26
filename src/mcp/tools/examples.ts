/** @fileoverview Technique example tools (`src/routes/examples.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  ADMIN,
  BITMASK_INPUT,
  SOLUTION_NOTE,
  V1,
  bitmask,
  solution81,
  techniqueId,
  uuid,
} from "./shared";

const EXAMPLES = `${V1}/examples`;
const uuidArg = uuid.describe("Example UUID (from list_examples)");
const EXAMPLE_SHAPE =
  "uuid, board (the position, 81 chars, 0 = empty), pencilmarks, solution, techniques_bitfield, " +
  "techniques_bitfield_bitmask, primary_technique, hint_data, source_board_uuid";

const position = z
  .string()
  .length(81)
  .describe(
    "The grid at the moment the technique applies: 81 characters, row by row, 0 = empty"
  );
const pencilmarks = z
  .string()
  .nullish()
  .describe(
    "Candidate notes for the position: 81 comma-separated cells, each the candidate digits or empty"
  );
const hintData = z
  .string()
  .nullish()
  .describe(
    "The solver's hint for this position, as a JSON string (see get_solver_hint's `hints`)"
  );
const sourceBoard = uuid
  .nullish()
  .describe("UUID of the library board the position came from, if any");

export const exampleTools: ToolSpec[] = [
  {
    name: "list_examples",
    description:
      "List technique examples: mid-solve positions where a given technique is the next step, with the " +
      `solver's hint. Each has ${EXAMPLE_SHAPE}. Newest first, not paginated: filter by technique. If ` +
      "both filters are given, `technique` wins. 400 for an unknown technique id." +
      SOLUTION_NOTE,
    route: `GET ${EXAMPLES}`,
    input: {
      technique: techniqueId
        .optional()
        .describe("Only examples whose primary technique is this id (1-60)"),
      has_technique: techniqueId
        .optional()
        .describe(
          "Only examples whose technique bitmask includes this id (1-60)"
        ),
    },
  },
  {
    name: "get_example_counts",
    description:
      "Count technique examples. Returns a map of primary technique id to the number of examples; " +
      "techniques with none are absent.",
    route: `GET ${EXAMPLES}/counts`,
  },
  {
    name: "get_random_example",
    description:
      `Get one random technique example. Returns ${EXAMPLE_SHAPE}. 404 when none matches, 400 for an ` +
      "unknown technique id." +
      SOLUTION_NOTE,
    route: `GET ${EXAMPLES}/random`,
    input: {
      technique: techniqueId
        .optional()
        .describe(
          "Only examples whose primary technique is this id (1-60); omit for any"
        ),
    },
  },
  {
    name: "get_example",
    description:
      `Get one technique example by UUID. Returns ${EXAMPLE_SHAPE}. 404 if unknown.` +
      SOLUTION_NOTE,
    route: `GET ${EXAMPLES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_example",
    description: "Add a technique example. Returns the new example." + ADMIN,
    route: `POST ${EXAMPLES}`,
    input: {
      board: position,
      solution: solution81,
      techniques_bitfield: bitmask.describe(
        "Techniques the position demonstrates; at least one bit must be set. " +
          BITMASK_INPUT
      ),
      primary_technique: techniqueId.describe(
        "Id of the technique the example mainly teaches"
      ),
      pencilmarks,
      hint_data: hintData,
      source_board_uuid: sourceBoard,
    },
  },
  {
    name: "update_example",
    description:
      "Update a technique example; only the fields given change. Returns the updated example." +
      ADMIN,
    route: `PUT ${EXAMPLES}/:uuid`,
    input: {
      uuid: uuidArg,
      board: position.optional(),
      solution: solution81.optional(),
      techniques_bitfield: bitmask
        .optional()
        .describe(
          "Techniques the position demonstrates; at least one bit. " +
            BITMASK_INPUT
        ),
      primary_technique: techniqueId
        .optional()
        .describe("Id of the technique the example mainly teaches"),
      pencilmarks,
      hint_data: hintData,
      source_board_uuid: sourceBoard,
    },
  },
  {
    name: "delete_example",
    description:
      "Delete a technique example. IRREVERSIBLE. Practices made from it are kept with " +
      "source_example_uuid set to null. Returns the deleted example." +
      ADMIN,
    route: `DELETE ${EXAMPLES}/:uuid`,
    input: { uuid: uuidArg },
  },
];
