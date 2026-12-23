# CHANGELOG

Newest first.

### 2.1.0 (23 December 2026): VS Bot mode, pedal telemetry indicators & course overview map
- Added **VS Bot** single-player rival mode with three pure-driving AI difficulties (`Easy`,
  `Medium`, `Hard`) differing strictly by pace and cornering precision — no catch-up boost /
  rubber-banding
- Added side-by-side grid starts, physical car-to-car collisions (`resolveCarCollision`), random
  rival car selection from the existing roster, rival night headlights/taillights and a rival
  marker on the radar minimap
- Added VS Bot HUD telemetry: `1ST` / `2ND` position label on the right side of the Driver info
  box, a matching stacked Bot info box below it (`Bot // Easy|Medium|Hard`, bot car and live
  signed distance gap in metres), and a 5-second post-finish window (figure-8 waiting indicator
  when the player finishes first, or top-centre 5-second finish countdown below the time box when
  the bot finishes first) with automatic `DNF` cutoff
- VS Bot runs are purely interactive (never submitted to the database or Time Trial leaderboards)
  and show `WIN` / `LOSE`, player time (or `DNF`) and bot time (or `DNF`)
- Added segmented **Brake** (left, red: `S` / `Down` / touch Down) and **Accelerate** (right,
  blue: `W` / `Up` / touch Up) vertical pedal telemetry bars immediately to the left of the
  speedometer on both desktop and mobile, with fluid bottom-to-top fill animation in the Daylight
  Telemetry style
- Updated the menu flow to `START` → Name Entry (first visit) → **Mode Select (`VS Bot` /
  `Time Trial`)** → Car Select → Course Select → Loading → Race
- Added an overall **Course Layout** SVG map preview (track outline, start/finish, sections and
  direction arrows) on the Course Select screen for both modes, alongside the Bot Difficulty
  selector in VS Bot mode

### 2.0.1 (22 December 2026): Arcade menu click sound
- Replaced the soft triangle menu blip (`playClick()` in `game/audio/sounds.ts`) with a crisp
  arcade-racer menu synth: a resonant low-pass filtered square-wave upward pitch snap, a subtle
  triangle sub-harmonic body and a short high-passed microswitch noise tick

### 2.0.0 (22 December 2026): Daylight Telemetry visual redesign
- Redesigned the UI, menus, leaderboard, race HUD, overlays, mobile touch controls, favicon
  and development track editor around the **Daylight Telemetry** style: Warm Alabaster
  surfaces, frosted Milky Mist panels, Machined Slate `1px` hairlines, and Tachometer Amber /
  Shift-Red active and peak telemetry cues
- Paired **Space Grotesk** (display) with **JetBrains Mono** (tabular monospace) across both
  DOM screens and Canvas HUD readouts, with crisp mechanical snap transitions, `:focus-visible`
  amber rings and `prefers-reduced-motion` support
- Redesigned the Home, Name entry, Recovery code, Car select, Course select, Loading,
  Leaderboard, Pause, Tuning and Results screens, including cleaner small-screen responsiveness
- Restyled the in-race HUD, speedometer (with amber/shift-red progress arc and redline zone),
  heading-up radar minimap, skewed countdown / `GO` / `WRONG WAY` banners, frosted mobile
  touch buttons and track editor drafting view
- Visual-only update: game physics, track layouts, sound, API endpoints and database schema are
  unchanged

### 1.3.0 (14 December 2026): Touch controls for mobile
- Phones and tablets can now play: on-screen buttons to steer, accelerate, brake and reverse,
  drift, pause and, at night, switch the lights
- The buttons appear only on mobile devices with a window under 1440 × 1440 pixels. Desktop
  is unchanged
- With the buttons on screen, the minimap moves up and the speedometer moves left
- Racing on a mobile device is landscape only: held upright, it pauses and asks you to rotate

### 1.2.0 (14 December 2026): Personal bests and HUD layout
- The minimap moved to the bottom left, and the player and car panel to the top right
- The course panel shows your Personal Best
- The distance left to the finish is shown above the minimap
- Best times now come from the leaderboard instead of the browser, so they match it on any
  device. The course screen also shows the car used. A time outside the top 100 is no
  longer remembered
- A new personal best shows your new rank
- New request: `GET /api/players/me/bests`

### 1.1.0 (14 December 2026): Radar minimap
- The minimap is now a round, heading-up radar: the car is a fixed arrow pointing up and
  the road turns underneath it, showing about 260 m ahead
- It replaces the north-up map of the whole course

### 1.0.0 (12 December 2026): First release
- The game is live on Vercel, with its database on Aiven
- Six courses in both directions, five cars, day and night, twelve online leaderboards,
  handling tuning, three graphics levels and sound
- README rewritten around the game, with a section on deployment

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
