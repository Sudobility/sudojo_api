/** @fileoverview Resources catalog tool (`src/routes/resources.ts`). KEEP IN SYNC with the route. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { V1 } from "./shared";

export const resourceTools: ToolSpec[] = [
  {
    name: "get_resources",
    description:
      "Get Sudojo's resources catalog, grouped into sections: { sections: [...] }. Read-only here; the " +
      "catalog is curated centrally and forwarded from the Sudobility API. Returns an empty list when " +
      "that service cannot be reached.",
    route: `GET ${V1}/resources/data`,
    input: {
      lang: z
        .string()
        .optional()
        .describe("Language code for the catalog text (default 'en')"),
    },
  },
];
