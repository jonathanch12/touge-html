# Touge HTML

A top-down 2D, cartoon-style time attack racing game for the browser.

> **Unofficial fan project.** Inspired by the touge racing genre and the Initial D series.
> It is not affiliated with or endorsed by any rights holder, and uses no official art,
> music, logos or badges.

**Status:** in development. All six courses are playable in both directions, with menus,
results and online leaderboards, five cars, day and night looks, a graphics setting and sound.

## Tech stack

| Part | Choice |
|---|---|
| Site, menus and API | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Game rendering | HTML Canvas 2D |
| Sound | Web Audio API, generated in code |
| API documentation | OpenAPI 3 with Swagger UI |
| Tests, lint, format | Vitest, ESLint, Prettier |
| Database | PostgreSQL with `pg`: hosted on Aiven, or a local PostgreSQL |
| Hosting (planned) | Vercel |

## Setup and run

Requires Node.js 22.18 or newer. The game runs without a database, but times and names
are then not saved.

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

Needed for saved times and names, and for the database tests. The game uses a hosted
PostgreSQL database (Aiven) or a local one; the tests always use a local one.

1. Copy `.env.example` to `.env.local` and fill in the values. Never commit `.env.local`
2. Run `npm run db:migrate`

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | The database the game and the `db:` scripts use |
| `AIVEN_CA_CERT` | Hosted database only: the CA certificate from the Aiven console, so the connection is encrypted and the server is checked. Put the PEM on one line, with `\n` where its line breaks were. Not used for `localhost` |
| `TEST_DATABASE_URL` | The tests' database. Its name must end in `_test`. Default: `DATABASE_URL` with `_test` added |

**Local only:** with PostgreSQL running, create two empty databases, `touge` and
`touge_test`, and point `DATABASE_URL` at `touge`.

**Aiven:** set `DATABASE_URL` to the service URI (it ends in `?sslmode=require`) and
`AIVEN_CA_CERT` to the certificate. Also set `TEST_DATABASE_URL` to a local `touge_test`:
the tests drop and create schemas, and do not use the certificate.

With `DATABASE_URL` on Aiven, `db:reset` and `db:remove-player` change the hosted
database.

| Command | Purpose |
|---|---|
| `npm run db:migrate` | Create or update the schema |
| `npm run db:seed` | Replace the test records (local databases only) |
| `npm run db:reset -- <course>` | Count one course's records, both directions; add `--yes` to delete them |
| `npm run db:reset -- --all` | The same for all twelve leaderboards |
| `npm run db:remove-player -- <name>` | Count a player's records; add `--yes` to delete the player and their records |
| `npm run db:remove-player -- --flagged` | List claimed names that the offensive name filter would refuse |

The course names are `lake-haruna`, `haruna`, `asagiri`, `hazaka`, `peak-drome` and
`peninsula`.
Database tests are skipped when no database is configured.

### API documentation

With the app running, open <http://localhost:3000/api-docs> for Swagger UI. The OpenAPI
document itself is at `/api/openapi`. "Try it out" writes to your database.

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
| Car lights off or on (night only) | L |

**Tuning** in the pause menu (Esc) changes handling values. Players can change
every value except top speed (`maxSpeed`) and `acceleration`, which are locked and
set per course (Peak Drome and Peninsula: 57 m/s, about 200 km/h; the others:
52 m/s, about 180 km/h). The tune is saved in the browser. In development builds,
**Copy** puts the values on the clipboard; to make them the defaults, paste
them into `game/core/handling.ts`.

## Technical details

### Folders

| Folder | Contents |
|---|---|
| `app/` | Pages, React components and API routes |
| `game/` | Game logic and drawing, independent of React |
| `tracks/` | Track JSON files |
| `tests/` | Unit tests |
| `lib/` | Shared rules; `lib/client/` is browser logic, `lib/server/` database and API logic |
| `db/` | Migrations and database scripts |

### Game flow
Home, name (first visit only), car, course, loading, race, results. The leaderboard is a
separate page at `/leaderboard`.

- A run token is requested as each countdown starts, and the time is sent at the finish
- Without a server the game stays playable. A name chosen offline is claimed when the
  connection returns, if it is still free
- The browser's local storage keeps the last choices, personal bests (cleared when a track
  changes) and the player name. The secret key stays in a cookie scripts cannot read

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

### Art
All art is original and drawn in code; there are no image files.

- **Style:** cartoon, with dark ink outlines and bright flat colours (`game/render/theme.ts`)
- **Cars:** SVG path shapes in metres (`cars.ts`), shared by the race and the car menu. All
  five have the same size, matching the collision size
- **Courses:** each has its own colours and scenery (lakeside, cedar forest, misty pass,
  autumn). Scenery is placed from the track file, always outside the guardrails, and arrow
  boards mark sharp corners
- **Night:** the scene is darkened, with headlights, tail lights, reflectors and lamps at
  the start, section and finish lines
- **Effects:** drift smoke, skid marks and guardrail sparks. They never change the physics
- **Speed:** only what is near the camera is drawn, trees and glows are drawn once and
  reused, and the night layer is drawn at a third of the screen size

### Sound
All sounds are generated in code with the Web Audio API; there are no audio files.

- **Engine:** pitch follows speed through five simulated gears. Each car has its own mix
  of waves, tone, burble and turbo whistle (`game/audio/model.ts`)
- **Race:** tyre screech while drifting, impact sounds on guardrail hits, and countdown
  and GO beeps. Menu buttons click
- **Controls:** mute and volume are on the menus, the leaderboard page and the pause menu,
  and are saved in the browser
- Audio starts with the first click or key press, as browsers require, and stops on pause,
  quit and a hidden tab. It only reads the race, so it cannot affect handling or times

### Graphics levels
Low, Medium and Max (default), chosen on the course screen or in the pause menu
(`game/render/quality.ts`). Lower levels draw fewer pixels and less scenery. Handling and
times are the same at every level. On a slow computer, use Low.

### Track format

| Field | Meaning |
|---|---|
| `id`, `name` | Identifier and in-game name |
| `revision` | Increase when the layout changes |
| `closed` | `true` for a loop |
| `width` | Metres between the guardrails |
| `points` | Control points in metres, smoothed with a centripetal Catmull-Rom spline |
| `startDistance` | Start line, in metres along the road |
| `laps` | Loops only; each lap is one section (Lake Haruna has 2, the newer loops 1) |
| `sectionDistances`, `finishDistance` | Point to point only |

One file serves both directions.

| Course | Format | Road length | Test autopilot |
|---|---|---|---|
| Lake Haruna | Loop, 2 laps | 1.9 km a lap | 1:42 |
| Haruna | Point to point | 3.9 km | 1:51 |
| Asagiri | Point to point | 4.0 km | 1:45 |
| Hazaka | Point to point | 3.2 km | 1:55 |
| Peak Drome | Loop, 1 lap | 7.5 km | 2:52 |
| Peninsula | Loop, 1 lap | 6.9 km | 2:41 |

### Track editor
In development, open <http://localhost:3000/editor>. It draws and adjusts roads, places
the lines, checks the layout and exports the JSON file. It is not served by production
builds.

To change a course, replace its file in `tracks/`. If it already has records, also raise
`revision` and run `npm run db:reset -- <course> --yes`. `npm test` checks that every
layout is usable and can be completed.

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

The server (`lib/server/db.ts`) and the `db:` scripts (`db/scripts/connection.mts`) build
their connection the same way, in `lib/server/connection-config.ts`. A local database is
used as its URL says. A hosted one, when `AIVEN_CA_CERT` is set, is reached over TLS that
checks the server against that certificate; `sslmode` is then removed from the URL,
because `pg` would let it replace these settings. Without the certificate, the URL's
`sslmode` applies unchanged.

### API

| Request | Purpose |
|---|---|
| `POST /api/players` | Claim a name; set the cookie and return the recovery code |
| `GET /api/players/me` | Return the returning player |
| `POST /api/players/recover` | Restore a name with its recovery code |
| `POST /api/runs` | Issue a one-time token as a run starts |
| `GET /api/leaderboard/[course]/[direction]?page=` | 10 records and the page count |
| `POST /api/leaderboard/[course]/[direction]` | Submit a finished run |

Request and response formats and error codes are in Swagger UI. The description is in
`lib/server/openapi.ts`; update it when a route changes.

- Players are identified by a random key in an `HttpOnly` cookie. Only hashes of the key
  and the recovery code are stored. Recovering a name signs the previous browser out
- A submission runs in one transaction with a lock per leaderboard, so simultaneous
  finishes cannot leave more than 100 records
- A name with no records is freed after 30 days of inactivity, when someone else claims it
- Offensive names are refused by a word filter (`lib/name-filter.ts`) in the browser and
  on the server. It reads digits as look-alike letters and ignores spaces, capitals and
  repeated letters. Short words that hide inside ordinary ones ("ass" in "class") are
  blocked only as the whole name. Names it misses are removed by hand with
  `npm run db:remove-player`
- Errors are JSON with a `code` and `message`; an unreachable database gives `503`

### Anti-cheat
- Section times must be positive, add up to the total and be above a minimum for that
  section: the shortest line through it at top speed, worked out from the track file
- Each run token works once, for one course and direction and the current track revision
- A time cannot be longer than the time since its token was issued
- Name claims, recovery, run starts and submissions are rate limited

This stops casual cheating only. The minimum times reject impossible runs, not merely
unlikely ones.

### Secrets
- The secrets are `DATABASE_URL` and `TEST_DATABASE_URL`, read on the server and by the
  scripts only. `AIVEN_CA_CERT` is not secret but is kept with them. They are in
  `.env.local`, which Git ignores; `.env.example` lists the variables with placeholder
  values
- `lib/server/db.ts` imports `server-only`, so the build fails if browser code ever imports
  the database module
- No secret uses the `NEXT_PUBLIC_` prefix, which would copy it into the browser bundle

## CHANGELOG

Newest first.

### 0.11.3 (11 December 2026): Hosted database on Aiven
- The game can use a hosted PostgreSQL database on Aiven. It replaces Supabase as the
  planned production database. The game itself is not deployed yet
- New optional variable `AIVEN_CA_CERT`: Aiven's CA certificate, used to encrypt the
  connection and check the server
- Fixed: the API could not connect to Aiven ("self-signed certificate in certificate
  chain"). Only the scripts read the certificate; the server and the scripts now share
  one connection setup (`lib/server/connection-config.ts`)
- A local database never uses the certificate, even when it is set
- Setup explains `TEST_DATABASE_URL`, which keeps the tests on a local database
- Test autopilot times for Peak Drome and Peninsula updated to the 0.11.2 top speed

### 0.11.2 (10 December 2026): Player tuning and faster loops
- Players can tune handling from a Tuning page in the pause menu: every value except
  top speed and acceleration, which are locked and set per course. The tune is saved in
  the browser. The floating development Tuning button is gone
- Peak Drome and Peninsula: top speed raised to 57 m/s (about 200 km/h, at most
  205 km/h); the other courses are unchanged (about 180 km/h)
- Minimum valid section times on the server follow each course's own top speed
- Existing Peak Drome and Peninsula records were driven at the old top speed and are
  not cleared

### 0.11.1 (10 December 2026): Name filter and security check
- Offensive names are refused, in the name form and by `POST /api/players` (new error
  code `name_not_allowed`)
- A name saved offline by an older version and refused when finally claimed asks for a
  new name, with its own message
- New `npm run db:remove-player` to remove a player by hand, and to list claimed names
  the filter would refuse
- Security check: no secret in the Git history, the tracked files or the browser bundle;
  no known vulnerable dependencies (`npm audit`)
- The database module is marked `server-only` (new dependency `server-only`)

### 0.11.0 (9 December 2026): Peak Drome and Peninsula
- Two new one-lap loop courses, each in both directions (clockwise and counter-clockwise)
- Their leaderboards start empty, so there are now twelve
- Migration `0002` adds the courses and allows a one-section record; run `npm run db:migrate`
- Both are much longer than the first four courses (about 3 minutes for the test autopilot)
- Peninsula: removed a duplicate last control point that made a kink at the start line

### 0.10.0 (8 December 2026): Sound
- Engine sound with simulated gear changes, different for each car
- Tyre screech, guardrail impacts, countdown and GO beeps, and menu clicks
- Mute and volume controls, saved in the browser
- Sound stops on pause, quit and a hidden tab
- Esc now resumes even while a slider has focus

### 0.9.1 (8 December 2026): Graphics setting and blind attack
- Graphics setting: Low, Medium or Max (default), for low-end computers
- At night, L switches the car's lights off and on; brake lights still work when off

### 0.9.0 (8 December 2026): Cars and gameplay visuals
- Original artwork for the five cars, also used in car select
- Scenery and colours for each course, and new road and guardrail art
- Day and night looks, with car lights at night
- Drift smoke, skid marks and a guardrail hit effect
- Faster drawing and course preparation

### 0.8.0 (7 December 2026): All courses and track editor
- First drafts of Haruna, Asagiri and Hazaka, point to point with three sections
- Track editor for development
- Minimum valid times worked out from each track

### 0.7.0 (7 December 2026): Menus and game flow
- Home menu, name entry with recovery code, car and course select, loading screen
- Results screen, run submission and the paged leaderboard page
- Offline play, saved choices and personal bests
- Car colours are placeholders; day and night do not look different yet
- The temporary test loop is no longer selectable

### 0.6.0 (7 December 2026): Leaderboard API
- Endpoints for names, recovery, run tokens and leaderboards
- Top 100 rules, anti-cheat checks and rate limits
- Swagger UI at `/api-docs`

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
