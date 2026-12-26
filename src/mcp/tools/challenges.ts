/** @fileoverview Challenge puzzle tools (`src/routes/challenges.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  ADMIN,
  SOLUTION_NOTE,
  V1,
  board81,
  difficultyScore,
  levelNumber,
  solution81,
  uuid,
} from "./shared";

const CHALLENGES = `${V1}/challenges`;
const uuidArg = uuid.describe("Challenge UUID (from list_challenges)");
const difficulty = z.number().int().min(1).max(10);
const CHALLENGE_SHAPE =
  "uuid, board_uuid, level (1-12), difficulty (1-10), difficulty_score, board (81 chars, 0 = empty), solution";
const filters = {
  level: levelNumber
    .optional()
    .describe("Only challenges at this level (1-12)"),
  difficulty: difficulty
    .optional()
    .describe("Only challenges with this difficulty rating (1-10)"),
};
const boardUuid = uuid
  .nullish()
  .describe("UUID of the library board this challenge was taken from, if any");

export const challengeTools: ToolSpec[] = [
  {
    name: "list_challenges",
    description:
      `List challenge puzzles (curated hard puzzles). Each has ${CHALLENGE_SHAPE}. Not paginated.` +
      SOLUTION_NOTE,
    route: `GET ${CHALLENGES}`,
    input: filters,
  },
  {
    name: "get_random_challenge",
    description:
      `Get one random challenge puzzle. Returns ${CHALLENGE_SHAPE}. 404 when none matches.` +
      SOLUTION_NOTE,
    route: `GET ${CHALLENGES}/random`,
    input: filters,
  },
  {
    name: "get_challenge",
    description:
      `Get one challenge by UUID. Returns ${CHALLENGE_SHAPE}. 404 if unknown.` +
      SOLUTION_NOTE,
    route: `GET ${CHALLENGES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_challenge",
    description: "Add a challenge puzzle. Returns the new challenge." + ADMIN,
    route: `POST ${CHALLENGES}`,
    input: {
      board: board81,
      solution: solution81,
      board_uuid: boardUuid,
      level: levelNumber.nullish().describe("Difficulty level 1-12"),
      difficulty: difficulty
        .optional()
        .describe("Difficulty rating 1-10 (default 1)"),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "update_challenge",
    description:
      "Update a challenge; only the fields given change. Returns the updated challenge." +
      ADMIN,
    route: `PUT ${CHALLENGES}/:uuid`,
    input: {
      uuid: uuidArg,
      board: board81.optional(),
      solution: solution81.optional(),
      board_uuid: boardUuid,
      level: levelNumber.nullish().describe("Difficulty level 1-12"),
      difficulty: difficulty.optional().describe("Difficulty rating 1-10"),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "delete_challenge",
    description:
      "Delete a challenge puzzle. IRREVERSIBLE. Returns the deleted challenge." +
      ADMIN,
    route: `DELETE ${CHALLENGES}/:uuid`,
    input: { uuid: uuidArg },
  },
];
