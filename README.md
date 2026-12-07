# Touge HTML

A top-down 2D, cartoon-style time attack racing game for the browser.

> **Unofficial fan project.** Inspired by the touge racing genre and the Initial D series.
> It is not affiliated with or endorsed by any rights holder, and uses no official art,
> music, logos or badges.

**Status:** in development. Driving, Lake Haruna time attack and the HUD are playable.
The online leaderboard, menus, other courses, final art and sound are not built yet.

## Tech stack

| Part | Choice |
|---|---|
| Site, menus and API | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Game rendering | HTML Canvas 2D |
| Tests, lint, format | Vitest, ESLint, Prettier |
| Database (planned) | PostgreSQL: local first, then Supabase |
| Hosting (planned) | Vercel |

## Setup and run

Requires Node.js 22 or newer. No database is needed yet.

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

From Phase 4, copy `.env.example` to `.env.local` and fill in the values.
Never commit `.env.local`.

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
| `lib/`, `db/` | Server and database code (from Phase 4) |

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

### Database, API and anti-cheat
Not built yet.

## CHANGELOG

Newest first.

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
