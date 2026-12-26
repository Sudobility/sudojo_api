---
name: sudojo-content-admin
description: Use when a Sudojo site admin wants to manage Sudojo's content through the API - adding or editing puzzle boards, scheduling daily puzzles, managing challenges, technique examples and practice puzzles, editing levels, techniques, strategies, lesson (learning) entries, the community directory, or badge definitions, and running the maintenance jobs (board statistics, hint regeneration). Trigger on /sudojo-content-admin, "schedule the Sudojo daily for next week", "add this puzzle to the Sudojo library", "which dates have no daily", "how many boards per technique", "add a lesson step for X-Wing", "add a community to Sudojo", "create a badge", "recompute level percentages", or "regenerate practice hints".
---

# Sudojo content administration

Manage the content behind the Sudojo apps through the Sudojo MCP server at
`{{MCP_URL}}`. For playing, solving and learning, use the `sudojo-play` skill.

Every write here changes what all Sudojo users see, immediately. There is no
draft state and no undo. Say what you are about to change and get the user's
go-ahead before any create, update or delete; never run a bulk or irreversible
tool on your own initiative.

If the tools are missing, the MCP server is not connected: ask the user to
enable the Sudojo plugin (or add `{{MCP_URL}}` as an HTTP MCP server) and stop.

## Who may do this

Write tools require the signed-in user's email to be on the API's site-admin
list. Anyone else gets `403 Admin access required`: that is the answer, not a
fault. Reading is open to every signed-in user.

## The content model

```
levels (1-12) ──< techniques (id 1-60) ──< learning entries (lesson steps)
                        │                └─< practices
strategies ────────────<┘ (strategy_id)
boards (the library) ··· dailies, challenges, examples keep their own copy of
                         the puzzle plus an optional board_uuid back-reference
badge definitions (level_<n>, games_<n>)        communities (by language)
```

- **Puzzle strings** are 81 characters, row by row, `0` = empty.
- **Technique bitmasks** set bit N for technique id N. Send them as decimal
  strings (required above 2^53, i.e. any id of 54 or more) and read the
  `*_bitmask` string fields, never the lossy numeric ones.
- **Levels are computed, not stored opinions.** A technique's level, and so a
  board's level (its hardest technique), is fixed in the API's code.
  `update_level` and `update_technique` edit labels and display data; they do
  not regrade puzzles.
- **`solution` in read results may be encrypted** (`enc:...`). Write tools
  need the plain 81 digits: take them from `validate_puzzle` on a server
  without a solution key, or from the user.

## Workflows

### Add a puzzle to the library

```
validate_puzzle { original }      → unique? plus level, techniques_bitmask,
                                    difficulty_score, solution
create_board { board, solution, level, techniques, difficulty_score, symmetrical }
```

Never store a board that did not validate. Copy `level`, `techniques` (the
`techniques_bitmask` string) and `difficulty_score` from the validation result
rather than estimating them.

### Schedule daily puzzles

```
list_dailies                          → dates already scheduled (newest first)
get_random_board { level }            → a candidate (levels 3-5 are the usual range)
create_daily { date, board, solution, board_uuid, level, techniques, difficulty_score }
```

- Dates are `YYYY-MM-DD` in UTC. A date with no daily serves a random,
  unstored fallback puzzle (`uuid` starting `fallback-`), different on every
  request, so players do not share a puzzle that day.
- To find gaps, compare the dates from `list_dailies` with the calendar;
  `get_daily_by_date` returning a `fallback-` uuid confirms a gap.
- Do not reuse a board that is already a daily: check `board_uuid` in
  `list_dailies` first.

### Technique examples and practices

```
get_example_counts / get_practice_counts     → where content is thin
get_solver_hint { original, user, pencilmarks } → the hint for a position
create_example { board, solution, techniques_bitfield, primary_technique, pencilmarks, hint_data }
create_practice { technique, board, solution, pencilmarks, hint_data, source_example_uuid }
```

`board` here is the position at the moment the technique applies, not the
original puzzle. `hint_data` is the solver's hint as a JSON string. There is no
tool that lists practices: use `get_practice_counts` and `get_random_practice`.

### Lessons, strategies, communities, badges

- Lesson steps: `list_learning { technique }` then `create_learning` /
  `update_learning` / `delete_learning`. `index` orders the steps within a
  technique; `language_code` defaults to `en`.
- Strategy groups: `list_strategies`, then `update_technique { strategy_id }`
  to file a technique under one.
- Communities: `list_communities { language }`, `create_community`, ...
  `sort_order` orders them within a language.
- Badges: `list_badges`, `create_badge`, `update_badge`, `delete_badge`. Only
  `level_<n>` and `games_<n>` keys are ever awarded by the game; other keys are
  definitions only.

### Maintenance jobs

- `update_board_stats` recomputes the `percentage` shown on every level and
  technique from the library. Run it after adding or regrading many boards.
- `regenerate_practice_hints` re-runs the solver over every example and
  practice and overwrites their `hint_data`. It takes a long time and touches
  every row: run it only when the hint format has changed, and report the
  `failures` it returns.
- `get_board_counts` and `get_board_counts_by_technique` (slow: 60 queries)
  show library coverage.

## Irreversible and cascading operations

| Tool | What is lost |
|---|---|
| `delete_level` | The level, **its techniques, and their lessons and practices**. Boards, dailies and challenges keep going with `level: null` |
| `delete_technique` | The technique, its lesson entries and its practices |
| `delete_all_practices` | Every practice puzzle for every technique |
| `delete_board`, `delete_daily`, `delete_challenge`, `delete_example`, `delete_practice`, `delete_learning`, `delete_community`, `delete_strategy` | That row |
| `delete_badge` | The definition; fails while any user holds the badge |
| `regenerate_practice_hints` | The previous `hint_data` of every example and practice |
| `delete_user_account` | Not a content tool: it deletes the signed-in admin's own account. Never use it here |

Each delete returns the deleted row: show it to the user, since that output is
the only copy left.

## Gotchas

- A validation failure comes back as HTTP 400 with the schema's complaint in
  the details; fix the named field and retry.
- `list_boards` has no default page size: always pass `limit` (and `offset`).
  Its `technique_bit` filter matches boards needing any technique in the mask;
  `techniques` is an exact match.
- `create_level`, `create_technique` and `create_strategy` exist, but the level
  and technique sets mirror the solver and the apps: adding ids the apps do not
  know has no visible effect. Editing existing rows is the normal case.
- Solver-backed tools (`validate_puzzle`, `get_solver_hint`,
  `regenerate_practice_hints`) return `503` when the solver service is down.

## MCP server used

- **Server:** Sudojo, at `{{MCP_URL}}` (HTTP), part of the Sudojo API at
  `{{API_URL}}`. Nothing runs locally.
- **Sign-in:** on first use the client opens a browser page where the user
  signs in to Sudojo and approves the connection. The tools then act as that
  user, so admin tools work only when the user signed in with a site-admin
  account. To switch accounts, disconnect the server in the client and connect
  again.
