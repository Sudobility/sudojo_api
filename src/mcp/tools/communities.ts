/** @fileoverview Community directory tools (`src/routes/communities.ts`). KEEP IN SYNC with the routes. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { ADMIN, V1, uuid } from "./shared";

const COMMUNITIES = `${V1}/communities`;
const uuidArg = uuid.describe("Community UUID (from list_communities)");

const fields = {
  name_english: z
    .string()
    .max(500)
    .nullish()
    .describe("English name, when `name` is in another language"),
  sort_order: z
    .number()
    .int()
    .optional()
    .describe("Order within its language, ascending (default 0)"),
  icon_url: z.string().nullish().describe("URL of the community's icon"),
};

export const communityTools: ToolSpec[] = [
  {
    name: "list_communities",
    description:
      "List the curated Sudoku communities and forums Sudojo recommends. Each has uuid, language_code, " +
      "name, name_english, description, url, platform, sort_order, icon_url.",
    route: `GET ${COMMUNITIES}`,
    input: {
      language: z
        .string()
        .optional()
        .describe(
          "Only communities with this language_code, e.g. 'en' or 'ja'"
        ),
    },
  },
  {
    name: "get_community",
    description: "Get one community by UUID. 404 if unknown.",
    route: `GET ${COMMUNITIES}/:uuid`,
    input: { uuid: uuidArg },
  },
  {
    name: "create_community",
    description:
      "Add a community to the directory. Returns the new row." + ADMIN,
    route: `POST ${COMMUNITIES}`,
    input: {
      language_code: z
        .string()
        .min(2)
        .max(10)
        .describe("Language the community uses, e.g. 'en'"),
      name: z
        .string()
        .min(1)
        .max(500)
        .describe("Community name, in its own language"),
      description: z
        .string()
        .min(1)
        .describe("What the community is and who it is for"),
      url: z.string().min(1).describe("Link to the community"),
      platform: z
        .string()
        .min(1)
        .max(50)
        .describe("Where it lives, e.g. 'reddit', 'discord', 'forum'"),
      ...fields,
    },
  },
  {
    name: "update_community",
    description:
      "Update a community; only the fields given change. Returns the updated row." +
      ADMIN,
    route: `PUT ${COMMUNITIES}/:uuid`,
    input: {
      uuid: uuidArg,
      language_code: z
        .string()
        .min(2)
        .max(10)
        .optional()
        .describe("Language the community uses"),
      name: z.string().min(1).max(500).optional().describe("Community name"),
      description: z
        .string()
        .min(1)
        .optional()
        .describe("What the community is"),
      url: z.string().min(1).optional().describe("Link to the community"),
      platform: z.string().min(1).max(50).optional().describe("Where it lives"),
      ...fields,
    },
  },
  {
    name: "delete_community",
    description:
      "Remove a community from the directory. IRREVERSIBLE. Returns the deleted row." +
      ADMIN,
    route: `DELETE ${COMMUNITIES}/:uuid`,
    input: { uuid: uuidArg },
  },
];
