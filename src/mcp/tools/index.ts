/**
 * @fileoverview Every MCP tool, one per API route.
 *
 * One file per route module in `src/routes/` (plus `health.ts` for the two
 * routes in `src/app.ts`). When a route is added, changed or removed, change
 * its tool here in the same change: `tests/unit/mcp-coverage.test.ts` fails
 * otherwise.
 */

import type { ToolSpec } from "@sudobility/mcp_service";
import { boardTools } from "./boards";
import { challengeTools } from "./challenges";
import { communityTools } from "./communities";
import { dailyTools } from "./dailies";
import { exampleTools } from "./examples";
import { gamificationTools } from "./gamification";
import { healthTools } from "./health";
import { learningTools } from "./learning";
import { levelTools } from "./levels";
import { ocrTools } from "./ocr";
import { playTools } from "./play";
import { practiceTools } from "./practices";
import { resourceTools } from "./resources";
import { solverTools } from "./solver";
import { strategyTools } from "./strategies";
import { techniqueTools } from "./techniques";
import { userTools } from "./users";

export const allTools: ToolSpec[] = [
  ...healthTools,
  ...levelTools,
  ...techniqueTools,
  ...strategyTools,
  ...learningTools,
  ...boardTools,
  ...dailyTools,
  ...challengeTools,
  ...exampleTools,
  ...practiceTools,
  ...solverTools,
  ...ocrTools,
  ...playTools,
  ...gamificationTools,
  ...userTools,
  ...communityTools,
  ...resourceTools,
];
