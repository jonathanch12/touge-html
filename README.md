# Touge HTML

A top-down 2D, cartoon-style touge racing game for the browser. Race solo against the
clock in **Time Trial** to climb the online leaderboards, or battle an AI rival head-to-head
in **VS Bot** mode.

**Play online:** _[live link to be added]_

> **Unofficial fan project.** Inspired by the touge racing genre and the Initial D series.
> It is not affiliated with or endorsed by any rights holder, and uses no official art,
> music, logos or badges.

## About the game

Choose between **VS Bot** (head-to-head against an Easy, Medium or Hard AI rival with pure
driving pace and physical collisions) and **Time Trial** (solo against the clock with online
top 100 leaderboards for every course and direction).

- **Two modes:** **VS Bot** (Easy / Medium / Hard, no rubber-banding, side-by-side starts,
  5-second finish window) and **Time Trial** (online Top 100 leaderboards)
- **Six courses**, each playable in both directions, with a full course layout preview on
  the Course Select screen
- **Five cars** with their own looks and engine sounds. They all drive the same, so the time
  is down to the driver
- **Arcade drifting & telemetry:** pull the handbrake to break the tyres loose, with smoke,
  skid marks, radar minimap and segmented Brake/Accelerate pedal telemetry bars next to the
  speedometer
- **Day or night**, with headlights, tail lights and roadside reflectors after dark
- **Online leaderboards** with no account or password: just claim a name
- **Runs in the browser** with a keyboard or, on phones and tablets, touch controls, with
  three graphics levels for slower devices

## How to play

1. Press **START** on the home menu
2. Enter a name (first visit only) and keep the recovery code you are shown
3. Choose a mode (**VS Bot** or **Time Trial**), then pick a car, course, direction, time of
   day (and bot difficulty in VS Bot)
4. Wait for **3, 2, 1, GO** and drive to the finish
5. In **Time Trial**, see your total and section times and your rank if the run made the top
   100; in **VS Bot**, see `WIN` / `LOSE`, your time and the bot's time (or `DNF`)

### Controls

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

**Phones and tablets** (window under 1440 × 1440 pixels): race in landscape. Left and right
arrows are bottom left; accelerate, brake / reverse and **DRIFT** (handbrake) are on the
right, with **LIGHT** above them at night. The pause button is at the top, and its menu has
restart, camera and quit. Held upright, the race pauses.

### Things to know

- **Guardrails** do no damage, but a hit cuts your speed and weakens acceleration for half a
  second
- **Wrong way** driving earns no progress, and the game warns you
- **Blind attack:** at night, press L to switch your lights off. Your brake lights still work
- The game pauses by itself when you switch to another tab

## Courses

| Course | Difficulty | Format | Length | Timed sections |
|---|---|---|---|---|
| Lake Haruna | Very Easy | Loop, 2 laps | 1.9 km a lap | 2 (one per lap) |
| Haruna | Easy | Point to point | 3.9 km | 3 |
| Asagiri | Challenging | Point to point | 4.0 km | 3 |
| Hazaka | Extreme | Point to point | 3.2 km | 3 |
| Peak Drome | Hard | Loop, 1 lap | 7.5 km | 1 |
| Peninsula | Moderate | Loop, 1 lap | 6.9 km | 1 |

Loops are driven clockwise or counter-clockwise, and point-to-point courses forward or
reverse. Top speed is about 200 km/h on Peak Drome and Peninsula, and about 180 km/h on the
other four.

**Cars:** 86, RC7, RD7, 32 BN and GC.

## Leaderboards

- Twelve leaderboards, one for each course and direction, holding up to 100 times each
- One place per player on each: only a faster run replaces your time
- All cars, day and night, and any handling tune share the same leaderboard
- Names are 1 to 6 letters, numbers or spaces, must be free (capitals are ignored), and
  cannot be changed. Offensive names are refused
- The **recovery code** restores your name on another browser or after clearing cookies. You
  get a new code each time you use it
- A name with no times on any leaderboard is freed after 30 days of inactivity
- If the server cannot be reached you can still race, but the time may not be saved

## Settings

| Setting | Where | What it does |
|---|---|---|
| Graphics: Low, Medium, Max | Course screen or pause menu | Looks only. Use Low on a slow computer |
| Camera: rotating or fixed | Course screen, or C | Follows your direction of travel, or stays still |
| Sound: mute and volume | Menus, leaderboard page, pause menu | All sounds are generated in code |
| Tuning | Pause menu | Changes braking, grip, steering, drifting and the guardrail penalty. Top speed and acceleration are locked |

Settings and last choices are saved in your browser. Your best times are your leaderboard
records.

## Tech stack

| Part | Choice |
|---|---|
| Site, menus and API | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Game rendering | HTML Canvas 2D |
| Sound | Web Audio API, generated in code |
| API documentation | OpenAPI 3 with Swagger UI |
| Tests, lint, format | Vitest, ESLint, Prettier |
| Database | PostgreSQL with `pg`: hosted on Aiven, or a local PostgreSQL |
| Hosting | Vercel |

## Run it locally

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

## Deployment

The app is hosted on Vercel and its database on Aiven.

- Set `DATABASE_URL` and `AIVEN_CA_CERT` in the Vercel project settings, in the formats
  above. `TEST_DATABASE_URL` is not needed there
- When a change adds a migration, run `npm run db:migrate` against the hosted database
- `/api-docs` is served on the live site too, and "Try it out" writes to the live database
- The `db:` scripts act on whichever database `DATABASE_URL` names. With the hosted one,
  that is the live game's data

## Technical details

### Folders

| Folder | Contents |
|---|---|
| `app/` | Pages, React components and API routes |
| `game/` | Game logic, drawing and touch layout, independent of React |
| `tracks/` | Track JSON files |
| `tests/` | Unit tests |
| `lib/` | Shared rules; `lib/client/` is browser logic, `lib/server/` database and API logic |
| `db/` | Migrations and database scripts |

### Game flow
Home, name (first visit only), mode (`VS Bot` or `Time Trial`), car, course (with course
layout preview), loading, race, results. The leaderboard is a separate page at `/leaderboard`.

- A run token is requested as each countdown starts, and the time is sent at the finish
- Without a server the game stays playable. A name chosen offline is claimed when the
  connection returns, if it is still free
- The browser's local storage keeps the last choices and the player name. The secret key
  stays in a cookie scripts cannot read
- Best times are read from the leaderboard records, so a time outside the top 100 is not
  shown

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

Players can change every handling value from the pause menu except top speed (`maxSpeed`)
and `acceleration`, which are locked and set per course (Peak Drome and Peninsula:
57 m/s, the others: 52 m/s). The tune is saved in the browser. In development builds,
**Copy** puts the values on the clipboard; to make them the defaults, paste them into
`game/core/handling.ts`.

### Art
All art is original and drawn in code; there are no image files.

- **UI & HUD:** **Daylight Telemetry** aesthetic — Warm Alabaster (`#F6F5F2`) daylight canvas,
  frosted Milky Mist panels, Machined Slate (`#222428`) `1px` hairlines, and Tachometer Amber
  (`#FF6B00`) / Shift-Red (`#E62E2D`) signal cues, pairing **Space Grotesk** with tabular
  **JetBrains Mono**
- **World style:** cartoon, with Machined Slate ink outlines and bright flat colours (`game/render/theme.ts`)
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
  and GO beeps. Menu buttons play a crisp synthesized arcade-racer blip (`game/audio/sounds.ts`)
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
| `GET /api/players/me/bests` | The player's own records |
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

The changelog of this project which covers recent updates and improvements can be seen in `CHANGELOG.md`.

Current version: 2.1.0 (23 December 2026): VS Bot mode, pedal telemetry indicators & course overview map