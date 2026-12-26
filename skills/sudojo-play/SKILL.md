---
name: sudojo-play
description: Use when the user wants to play, solve, or learn Sudoku with Sudojo - getting a puzzle (today's daily, a puzzle at a chosen level, a freshly generated one, or one read from a photo), asking for the next logical step or a hint, checking that a puzzle is valid and how hard it is, learning or practicing a solving technique (naked pair, X-Wing, XY-Wing, ...), or looking at their Sudojo points, level, and badges. Trigger on /sudojo-play, "give me a sudoku", "today's Sudojo daily", "I'm stuck on this sudoku", "what's the next step", "give me a hint", "is this sudoku valid", "how hard is this puzzle", "teach me X-Wing", "practice hidden pairs", "read this sudoku from the photo", "my Sudojo stats", or "what badges do I have".
---

# Sudojo: play, solve, and learn Sudoku

Sudojo is a Sudoku learning platform. Its solver explains every step with a
named technique, and its library grades puzzles on a 1-12 scale. This skill
drives it through the Sudojo MCP server at `{{MCP_URL}}`.

If the tools named below are missing, the MCP server is not connected: ask the
user to enable the Sudojo plugin (or add `{{MCP_URL}}` as an HTTP MCP server)
and stop.

## The object model

| Thing | What it is | Key fields |
|---|---|---|
| Puzzle string | 81 characters, row by row, top-left to bottom-right; `1`-`9`, `0` = empty | `board` / `original` |
| Level | Difficulty 1 (easiest) to 12 | `level`, `title`, `entitlement` |
| Technique | A named solving move, id 1-60, each at one level | `technique`, `title`, `path`, `level` |
| Strategy | A family of techniques (e.g. fish, wings) | `strategy`, `stub` |
| Board | A graded puzzle in the library | `uuid`, `board`, `solution`, `level`, `techniques_bitmask` |
| Daily | The puzzle of a calendar day (UTC) | `date`, `board`, `solution`, `level` |
| Challenge | A curated hard puzzle | `difficulty` 1-10 |
| Example | A mid-solve position where one technique is the next move, with the hint | `primary_technique`, `hint_data` |
| Practice | The same, served at random per technique for drilling | `technique` |
| Learning entry | One step of a technique's lesson | `technique`, `index`, `text`, `image_url` |
| Play session | One game in progress per user; finishing it earns points | started by `start_game` |

A board's level is the level of the hardest technique its solve needs.

## Show a puzzle properly

Never show the raw 81-character string as the puzzle. Render a 9x9 grid with
3x3 box separators and `.` for empty cells, and name cells as R<row>C<col>
(R1C1 is top-left), which is how the solver's steps refer to them.

## Workflows

### Get a puzzle

```
get_todays_daily                      → today's puzzle (same for everyone)
get_random_board { level }            → a puzzle at a chosen level 1-12
generate_puzzle                       → a new puzzle; its level is whatever comes out
get_random_challenge { difficulty }   → a curated hard one
```

To pick a level with the user, call `list_levels` (titles and descriptions).
Keep the `board`, `solution`, `level`, `techniques_bitmask` and
`difficulty_score` of the puzzle you hand out: later calls need them.

### Read a puzzle the user has

- Typed or pasted: build the 81-character string yourself, `0` for blanks.
- A photo or screenshot: `extract_puzzle_from_image { image: <base64>, source }`
  with `source: "camera"` for a photograph and `"library"` for a screenshot.
  Show the grid you got back and have the user confirm it before solving: OCR
  misreads digits.
- Then `validate_puzzle { original }`. It fails if the puzzle has no solution
  or more than one, and otherwise returns its level and the techniques it needs.

### Help with the next step

```
get_solver_hint { original, user, pencilmarks?, autopencilmarks? }
```

- `original` is the puzzle as given. `user` is 81 characters holding only the
  digits the user has entered since (givens are `0` there).
- Without candidates the solver may answer error `1` ("pencilmarks required")
  for anything past singles. Pass the user's `pencilmarks`, or
  `autopencilmarks: true` to let the solver fill in all candidates.
- `hints.technique` names the move (`get_technique` for its description),
  `hints.level` its difficulty, and `hints.steps` walk through it. `technique: 0`
  means "fill in the candidates first".
- Teach, don't just answer: say which technique applies and where to look
  before revealing the digit, unless the user asked for the answer.
- To solve a whole puzzle step by step, apply the returned `board` state and
  call again. For the full answer in one call, `validate_puzzle` returns the
  solution.

### Learn or drill a technique

```
list_techniques { level? }                 → find the technique id
list_learning { technique, language_code } → its lesson, in `index` order
get_random_example { technique }           → a worked position with the hint
get_random_practice { technique }          → a position for the user to solve
```

`get_practice_counts` shows which techniques have practice puzzles. For a
practice, show the position and let the user find the move; `hint_data` (a
JSON string) holds the answer.

### Play for points

```
start_game { board, solution, level, techniques, puzzleType, puzzleId }
   ... the user solves the puzzle ...
finish_game { elapsedTime }
get_my_stats
```

- Points for finishing: `2^level`, x10 if no hint was used, x2 if the reported
  `elapsedTime` matches the server's clock (within a second).
- While a session is active, each `get_solver_hint` on that puzzle awards
  `2 x hint level` points but forfeits the x10 no-hint bonus. Tell the user
  before the first hint of a scored game.
- A perfect game (no hint, not interrupted) at a level above the user's current
  one raises their level and earns the `level_<n>` badge. Milestone badges
  `games_<n>` come with games completed. `list_badges` shows them all.
- One session per user: `start_game` silently drops an unfinished game.
- `finish_game` does not check the grid. Only call it once the user's grid
  equals the solution.

## Gotchas

- **Encrypted solutions.** On read tools, `solution` may be `enc:...`
  (encrypted for the apps). You cannot decrypt it. To check the user's work,
  compare against hints, or call `validate_puzzle`; if that is encrypted too,
  solve forward with `get_solver_hint` and `autopencilmarks: true`.
  `start_game` needs a plain 81-digit solution: without one, skip scoring.
- **Bitmasks.** `techniques` is a bitmask with bit N set for technique id N.
  Read the exact decimal string in `techniques_bitmask`; the numeric
  `techniques` field loses bits above 2^53. Pass bitmasks back as strings.
- **Fallback dailies.** A daily whose `uuid` starts with `fallback-` was not
  scheduled: it is a random level 3-5 board and changes on every call. Keep the
  one you showed.
- **Hints are free; the apps gate them.** The API gives every hint to everyone.
  A level's `entitlement` (e.g. `blue_belt,red_belt`) is what the Sudojo apps
  check, against `get_user_subscription`, before showing hints at that level.
- **Solver errors** come back as `"<code>: <message>"`: 1 pencilmarks required,
  2 cannot solve (wrong digit entered, or an invalid puzzle), 3 multiple
  solutions. `503` means the solver service is down: try again later.
- **Text is localized by key.** Many results carry `localization` string keys
  rather than prose in the user's language; use the English `title`/`text`
  fields, or your own wording.
- `list_boards` has no default page size and the library is large: always pass
  `limit`.

## MCP server used

- **Server:** Sudojo, at `{{MCP_URL}}` (HTTP). It is part of the Sudojo API:
  nothing runs locally and there is nothing to configure.
- **Sign-in:** on first use the client opens a browser page where the user
  signs in to Sudojo and approves the connection. After that the tools act as
  that user. A guest (anonymous) session cannot approve: the user needs a
  Sudojo account.
- **Who can do what:** every tool needs the connection, but puzzles, hints and
  lessons need no particular account. `start_game`, `finish_game`,
  `get_my_stats`, `get_my_point_history`, `get_user` and
  `get_user_subscription` act on the signed-in user only. Tools that create,
  update or delete content are for Sudojo site admins (see the
  `sudojo-content-admin` skill) and return 403 for everyone else.
