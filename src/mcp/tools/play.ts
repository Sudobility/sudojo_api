/** @fileoverview Play session tools (`src/routes/play.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  BITMASK_INPUT,
  USER,
  V1,
  bitmask,
  board81,
  levelNumber,
  solution81,
} from "./shared";

const PLAY = `${V1}/play`;

export const playTools: ToolSpec[] = [
  {
    name: "start_game",
    description:
      "Start a play session for a puzzle, so that finishing it earns points. A user has one session at " +
      "a time: starting a new one discards any unfinished one. Returns { sessionId, startedAt }. The " +
      "server times the game from this call." +
      USER,
    route: `POST ${PLAY}/start`,
    input: {
      board: board81,
      solution: solution81.describe(
        "The solved grid, 81 digits, unencrypted (from the puzzle's `solution`)"
      ),
      level: levelNumber.describe(
        "The puzzle's difficulty level, 1-12; it sets the points at stake"
      ),
      techniques: bitmask
        .optional()
        .describe("The puzzle's technique bitmask. " + BITMASK_INPUT),
      difficultyScore: z
        .number()
        .int()
        .optional()
        .describe("The puzzle's difficulty_score (default 0)"),
      puzzleType: z
        .enum(["daily", "level"])
        .describe(
          "'daily' for a daily puzzle, 'level' for a board picked by level"
        ),
      puzzleId: z
        .string()
        .max(100)
        .optional()
        .describe(
          "Identifier of the puzzle, e.g. the daily's date or the board's uuid"
        ),
    },
  },
  {
    name: "finish_game",
    description:
      "Finish the user's active play session and award points. Points = 2^level, x10 if no hint was " +
      "used, x2 if the game was not interrupted (the reported time is within 1 second of the server's). " +
      "A perfect game can raise the user's level and earn a level badge; games-completed milestones " +
      "earn badges too. Returns { points: { basePoints, noHintMultiplier, noInterruptionMultiplier, " +
      "totalPoints }, level?: { newUserLevel }, badges? }. The session is removed, so this cannot be " +
      "repeated or undone. 400 when there is no active session. The server does not check the grid: " +
      "only call this when the user has actually solved the puzzle." +
      USER,
    route: `POST ${PLAY}/finish`,
    input: {
      elapsedTime: z
        .number()
        .int()
        .min(0)
        .describe("Seconds the user spent solving, by the client's own timer"),
    },
  },
];
