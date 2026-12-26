/**
 * @fileoverview Input fields and phrases shared by the MCP tools.
 *
 * KEEP IN SYNC with `src/schemas/index.ts`: these mirror the request schemas
 * the routes validate with. The route is still the authority (the tool calls
 * it and reports its 400), but the model only sees what is declared here.
 */

import { z } from "zod";

export const V1 = "/api/v1";

/** Appended to the description of every tool whose route uses adminMiddleware. */
export const ADMIN =
  " Requires a site-admin account (email in SITEADMIN_EMAILS); anyone else gets 403.";

/** Appended to the description of every tool whose route uses firebaseAuthMiddleware. */
export const USER = " Acts on the signed-in user's own data only.";

export const SOLUTION_NOTE =
  " `solution` may come back encrypted (`enc:` + base64, AES-256-GCM) when the server has a solution key.";

export const BITMASK_NOTE =
  " Technique bitmasks set bit N for technique id N; read the exact decimal string in `*_bitmask`, " +
  "the numeric field is lossy above 2^53.";

export const levelNumber = z.number().int().min(1).max(12);

export const techniqueId = z.number().int().min(1).max(66);

export const uuid = z.string().uuid();

export const board81 = z
  .string()
  .length(81)
  .describe(
    "The puzzle's given digits: 81 characters, row by row, 1-9 with 0 for an empty cell"
  );

export const solution81 = z
  .string()
  .length(81)
  .describe("The solved grid: 81 digits 1-9, row by row");

/**
 * A technique bitmask as the routes accept it in a body: a JSON number up to
 * 2^53 - 1 or a decimal string (required once any technique id >= 54 is set).
 * Deliberately not the routes' own schema, which transforms to a bigint.
 */
export const bitmask = z.union([
  z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  z.string().regex(/^\d{1,39}$/),
]);

export const BITMASK_INPUT =
  "Technique bitmask (bit N set = technique id N, i.e. sum of 2^id): a non-negative integer, " +
  "or a decimal string, which is required above 2^53 (any technique id >= 54)";

export const difficultyScore = z
  .number()
  .int()
  .describe(
    "The solver's difficulty_score for the puzzle (from validate_puzzle)"
  );
