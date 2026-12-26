/** @fileoverview Daily puzzle tools (`src/routes/dailies.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import {
  ADMIN,
  BITMASK_INPUT,
  SOLUTION_NOTE,
  V1,
  bitmask,
  board81,
  difficultyScore,
  levelNumber,
  solution81,
  uuid,
} from "./shared";

const DAILIES = `${V1}/dailies`;
const uuidArg = uuid.describe("Daily UUID (from list_dailies)");
const dateArg = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Calendar date as YYYY-MM-DD (UTC)");
const DAILY_SHAPE =
  "uuid, date, board_uuid, level, techniques, techniques_bitmask, difficulty_score, board (81 chars, " +
  "0 = empty), solution";
const FALLBACK =
  " When no daily is scheduled for the date, the API answers with a scrambled random board of level " +
  "3-5 whose uuid is 'fallback-<date>': it is not stored and differs on every call.";
const boardUuid = uuid
  .nullish()
  .describe("UUID of the library board this daily was taken from, if any");

export const dailyTools: ToolSpec[] = [
  {
    name: "list_dailies",
    description:
      `List every scheduled daily puzzle, newest date first. Each has ${DAILY_SHAPE}. The list is not ` +
      "paginated and grows by one per day." +
      SOLUTION_NOTE,
    route: `GET ${DAILIES}`,
  },
  {
    name: "get_todays_daily",
    description:
      `Get today's daily puzzle (today in UTC). Returns ${DAILY_SHAPE}.` +
      FALLBACK +
      SOLUTION_NOTE,
    route: `GET ${DAILIES}/today`,
  },
  {
    name: "get_daily_by_date",
    description:
      `Get the daily puzzle for a date. Returns ${DAILY_SHAPE}.` +
      FALLBACK +
      SOLUTION_NOTE,
    route: `GET ${DAILIES}/date/:date`,
    input: { date: dateArg },
  },
  {
    name: "get_daily",
    description:
      `Get one scheduled daily by UUID. Returns ${DAILY_SHAPE}. 404 if unknown.` +
      SOLUTION_NOTE,
    route: `GET ${DAILIES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_daily",
    description:
      "Schedule the daily puzzle for a date. The puzzle is stored on the daily itself (copy board, " +
      "solution, level, techniques and difficulty_score from the source board). Returns the new daily." +
      ADMIN,
    route: `POST ${DAILIES}`,
    input: {
      date: dateArg,
      board: board81,
      solution: solution81,
      board_uuid: boardUuid,
      level: levelNumber.nullish().describe("Difficulty level 1-12"),
      techniques: bitmask.optional().describe(BITMASK_INPUT + ". Default 0"),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "update_daily",
    description:
      "Update a scheduled daily; only the fields given change. Returns the updated daily." +
      ADMIN,
    route: `PUT ${DAILIES}/:uuid`,
    input: {
      uuid: uuidArg,
      date: dateArg.optional(),
      board: board81.optional(),
      solution: solution81.optional(),
      board_uuid: boardUuid,
      level: levelNumber.nullish().describe("Difficulty level 1-12"),
      techniques: bitmask.optional().describe(BITMASK_INPUT),
      difficulty_score: difficultyScore.optional(),
    },
  },
  {
    name: "delete_daily",
    description:
      "Delete a scheduled daily. IRREVERSIBLE; that date then serves a random fallback puzzle. Returns " +
      "the deleted daily." +
      ADMIN,
    route: `DELETE ${DAILIES}/:uuid`,
    input: { uuid: uuidArg },
  },
];
