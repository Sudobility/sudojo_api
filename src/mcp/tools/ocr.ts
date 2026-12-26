/** @fileoverview OCR tool (`src/routes/ocr.ts`). KEEP IN SYNC with the route. */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import { V1 } from "./shared";

export const ocrTools: ToolSpec[] = [
  {
    name: "extract_puzzle_from_image",
    description:
      "Read a Sudoku puzzle from a picture. Returns { board: { original (81 chars), user, pencilmarks }, " +
      "confidence (0-100), digitCount, engine }. Pass `board.original` to validate_puzzle or " +
      "get_solver_hint. Fails with 400 when fewer than 17 digits are found or no grid is recognized, " +
      "and with 503 when image recognition is not configured for that source.",
    route: `POST ${V1}/ocr/extract`,
    input: {
      image: z
        .string()
        .min(1)
        .describe(
          "The image, base64-encoded (a 'data:image/...;base64,' data URL is also accepted)"
        ),
      source: z
        .enum(["camera", "library"])
        .optional()
        .describe(
          "'camera' for a photograph of a real puzzle, 'library' (default) for a screenshot or flat render"
        ),
    },
  },
];
