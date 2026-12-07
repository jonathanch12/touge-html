# Touge HTML

A top-down 2D, cartoon-style time attack racing game for the browser.

> **Unofficial fan project.** Inspired by the touge racing genre and the Initial D series.
> It is not affiliated with or endorsed by any rights holder, and uses no official art,
> music, logos or badges.

**Status:** in development. Driving, Lake Haruna time attack and the HUD are playable.
The database schema is ready. The online leaderboard, menus, other courses, final art and
sound are not built yet.

## Tech stack

| Part | Choice |
|---|---|
| Site, menus and API | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Game rendering | HTML Canvas 2D |
| Tests, lint, format | Vitest, ESLint, Prettier |
| Database | PostgreSQL with `pg`: local first, Supabase later |
| Hosting (planned) | Vercel |

## Setup and run

Requires Node.js 22.18 or newer. The game runs without a database.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm test` | Unit tests |
| `npm run typecheck` | Type check |
| `npm run lint` | Lint |
| `npm run format` | Format code |
| `npm run build` | Production build |

### Database

Needed for database work and its tests. With PostgreSQL running:

1. Create two empty databases, `touge` and `touge_test`
2. Copy `.env.example` to `.env.local` and fill in the values. Never commit `.env.local`
3. Run `npm run db:migrate`

| Command | Purpose |
|---|---|
| `npm run db:migrate` | Create or update the schema |
| `npm run db:seed` | Replace the test records (local databases only) |
| `npm run db:reset -- <course>` | Count one course's records, both directions; add `--yes` to delete them |
| `npm run db:reset -- --all` | The same for all eight leaderboards |

The course names are `lake-haruna`, `haruna`, `asagiri` and `hazaka`.
Database tests are skipped when no database is configured.

## Controls

| Action | Keys |
|---|---|
| Accelerate | W or Up |
| Brake / reverse | S or Down |
| Steer | A, D or Left, Right |
| Handbrake (drift) | Space |
| Restart | R |
| Pause | Esc |
| Camera: rotating or fixed | C |

In development builds, the **Tuning** button changes handling values while driving.
"Copy values" puts them on the clipboard; to keep them, paste them into
`game/core/handling.ts`.

## Technical details

### Folders

| Folder | Contents |
|---|---|
| `app/` | Pages and React components |
| `game/` | Game logic and drawing, independent of React |
| `tracks/` | Track JSON files |
| `tests/` | Unit tests |
| `lib/` | Code shared by the server and scripts |
| `db/` | Migrations and database scripts |

### Game loop
Physics runs at a fixed 60 steps per second. Drawing runs at the screen's refresh rate
and blends the last two steps. Race time is counted in physics steps, so frame rate
does not affect it. A slow frame simulates at most 0.25 s, and the game pauses when the
tab is hidden.

### Physics
An arcade model: velocity is split into forward and sideways parts, tyre grip removes the
sideways part, and the handbrake lowers grip to start a drift. All cars share one set of
values. The car collides with the guardrails as two circles (front and rear). An impact
cuts speed once, then acceleration is reduced for 500 ms. Contact during that time
restarts the timer without another speed cut.

### Track format

| Field | Meaning |
|---|---|
| `id`, `name` | Identifier and in-game name |
| `revision` | Increase when the layout changes |
| `closed` | `true` for a loop |
| `width` | Metres between the guardrails |
| `points` | Control points in metres, smoothed with a centripetal Catmull-Rom spline |
| `startDistance` | Start line, in metres along the road |
| `laps` | Loops only; each lap is one section |
| `sectionDistances`, `finishDistance` | Point to point only |

One file serves both directions.

### Timing
Progress is measured along the middle of the road, so driving backwards over the line
earns nothing, and guardrails prevent shortcuts. Section times always add up to the total.

### Database

| Table | Contents |
|---|---|
| `players` | Name (unique, ignoring capitals), hashed secret key and recovery code, last active time |
| `records` | One per player, course and direction: section times, total, car, day or night, date |
| `run_tokens` | One-time token per run, with the track revision |
| `rate_limits` | Request counts per time window |

The database itself rejects bad names, wrong section counts and totals that do not match
the sections. A player with a record cannot be deleted. Row level security is on with no
policies, so only the table owner (the game's server) can read or write.

Schema changes go in a new file in `db/migrations/`. Course, car and direction names are
listed in `lib/courses.ts` and in the database constraints.

### API and anti-cheat
Not built yet.

## CHANGELOG

Newest first.

### 0.5.0 (7 December 2026): Database schema
- Tables for players, records, run tokens and rate limits, with a migration command
- Leaderboard reset script and test data for local development
- Schema tests against a separate test database

### 0.4.0 (7 December 2026): HUD, minimap and camera
- Needle speedometer, running and section times, course details, player and car name
- Minimap with course outline, car position and start line
- Rotating camera that follows the direction of travel, and a fixed camera
- Player name, car name and day setting are placeholders until menus exist

### 0.3.0 (7 December 2026): Lake Haruna time attack
- Track format and the first draft of Lake Haruna, clockwise and counter-clockwise
- 3, 2, 1, GO countdown, two-lap timing with section times, wrong-way warning
- Restart, pause menu and automatic pause

### 0.2.0 (7 December 2026): Driving prototype
- Fixed-step game loop, keyboard input, drifting and guardrail penalty
- Test loop and development tuning panel
- Handling is awaiting play-test approval

### 0.1.0 (7 December 2026): Project setup
- Next.js app, lint, format and test tools
- README and `.env.example`
