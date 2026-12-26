/** @fileoverview Lesson content tools (`src/routes/learning.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, V1, techniqueId, uuid } from "./shared";

const LEARNING = `${V1}/learning`;
const uuidArg = uuid.describe("Learning entry UUID (from list_learning)");

export const learningTools: ToolSpec[] = [
  {
    name: "list_learning",
    description:
      "List lesson entries: the ordered steps (text and optional image) that teach a technique. Each has " +
      "uuid, technique, index (step order), language_code, text, image_url, and `localization` keys. " +
      "Filter by technique to read one lesson in order.",
    route: `GET ${LEARNING}`,
    input: {
      technique: techniqueId
        .optional()
        .describe("Only entries for this technique id"),
      language_code: z
        .string()
        .min(2)
        .max(10)
        .optional()
        .describe("Only entries in this language, e.g. 'en'"),
    },
  },
  {
    name: "get_learning",
    description: "Get one lesson entry by UUID. 404 if unknown.",
    route: `GET ${LEARNING}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_learning",
    description:
      "Create a lesson entry for a technique. Returns the new row." + ADMIN,
    route: `POST ${LEARNING}`,
    input: {
      technique: techniqueId.describe(
        "Technique id the entry teaches (must exist)"
      ),
      index: z
        .number()
        .int()
        .describe("Position of this step within the technique's lesson"),
      language_code: z
        .string()
        .min(2)
        .max(10)
        .nullish()
        .describe("Language of the text; defaults to 'en'"),
      text: z.string().nullish().describe("The step's text"),
      image_url: z
        .string()
        .url()
        .nullish()
        .describe("URL of an illustration for the step"),
    },
  },
  {
    name: "update_learning",
    description:
      "Update a lesson entry; only the fields given change. Returns the updated row." +
      ADMIN,
    route: `PUT ${LEARNING}/:uuid`,
    input: {
      uuid: uuidArg,
      technique: techniqueId
        .optional()
        .describe("Technique id the entry teaches"),
      index: z
        .number()
        .int()
        .optional()
        .describe("Position of this step within the lesson"),
      language_code: z
        .string()
        .min(2)
        .max(10)
        .nullish()
        .describe("Language of the text"),
      text: z.string().nullish().describe("The step's text"),
      image_url: z
        .string()
        .url()
        .nullish()
        .describe("URL of an illustration; null removes it"),
    },
  },
  {
    name: "delete_learning",
    description:
      "Delete a lesson entry. IRREVERSIBLE. Returns the deleted row." + ADMIN,
    route: `DELETE ${LEARNING}/:uuid`,
    input: { uuid: uuidArg },
  },
];
