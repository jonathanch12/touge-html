# Touge HTML: Design Document

**Version:** 0.3 (draft for review)
**Date:** 7 December 2026
**Author:** John

Items marked *(proposed)* are suggestions that still need your decision.

## 1. Overview

Touge HTML is a top-down 2D, cartoon-style time attack game that runs in the browser, inspired by the Initial D series. Players drive alone against the clock and compete through shared online leaderboards for each course and direction. It is also a portfolio project, with the source on GitHub.

## 2. Goals and non-goals

**Goals**
- Fun, readable drifting in top-down 2D
- Friendly, engaging cartoon visuals that are light enough for low-end computers
- Easy to start: open a link, enter a name, race
- Competitive through a top 100 leaderboard per course and direction
- Low running cost
- Shows game loop, physics and full-stack (API and database) skills

**Not in the first version**
- Multiplayer (see section 13)
- 3D or realistic graphics
- Accounts and login
- Car tuning or upgrades
- Built-in voice or text chat *(proposed)*
- Mobile touch controls *(proposed)*

## 3. Game mode: Time Attack

Single player only. The player picks a car, course, direction and time of day, then drives for the fastest time.

- A 3-second countdown, then the timer starts
- The time of every section is recorded, along with the total
- Instant restart
- Finished times can enter the online top 100 for that course and direction (section 7)
- Personal bests also saved in the browser, including times outside the top 100 *(proposed)*
- Ghost car replaying your best run *(proposed, after release)*

## 4. Game flow

1. The player visits the game URL and sees the home menu
2. The player clicks the circular yellow **START** button
3. **Name entry (first visit):** 1 to 6 characters, cannot be empty, and must not already be taken. A name made only of spaces counts as empty, and capitals are ignored when comparing (`John` and `JOHN` are the same name) *(proposed)*. Returning players see their saved name and skip this step *(proposed)*
4. **Car select**
5. **Course select**, then direction and time of day (day or night)
6. **Loading screen:** a horizontal figure-8, like an infinity symbol, with lights circling its two loops
7. **Race screen** with the HUD
8. **Countdown** in the centre: 3, 2, 1 (one second each), then "GO", which disappears as the run starts
9. **Results screen** *(proposed)*: total time, section times and leaderboard rank, with Retry, Change course and Main menu

The home menu also has a button to view the leaderboards *(proposed)*. A pause menu lets the player resume, restart or quit *(proposed)*.

## 5. Courses

Listed from easiest to hardest, which is also the build order. Layouts are inspired by the originals (about 50% similarity), not copied. Only the in-game names appear in the game.

| # | In-game name | Inspired by | Difficulty | Format | Directions | Sections | Character |
|---|---|---|---|---|---|---|---|
| 1 | Lake Haruna | Lake Akina | Very Easy | Loop, 2 laps | Clockwise (CW) or Counter-clockwise (CCW) | 2 (one per lap) | Flowing, circular course |
| 2 | Haruna | Akina | Easy | Point to point, 1 run | Forward or Reverse | 3 | Includes five hairpins in a row *(proposed)* |
| 3 | Asagiri | Akagi | Challenging | Point to point, 1 run | Forward or Reverse | 3 | Mid-to-high-speed corners *(proposed)* |
| 4 | Hazaka | Irohazaka | Extreme | Point to point, 1 run | Forward or Reverse | 3 | Many sharp corners |

- Total time is the sum of the section times
- Forward is the downhill direction in the series, and Reverse is uphill
- Slope has no effect: car speed and acceleration are the same in both directions
- Target time is 1 to 2 minutes per run *(proposed)*

### Day and night

| Setting | Look | Car lights |
|---|---|---|
| Day | Daytime | Off |
| Night | Night-time | On |

The setting is visual only and does not change handling.

## 6. Cars

Five cars, all available from the start. Artwork is original, with no badges or logos.

| In-game name | Inspired by |
|---|---|
| 86 | Toyota AE86 |
| RC7 | Mazda RX-7 FC3S |
| RD7 | Mazda RX-7 FD3S |
| 32 BN | Nissan Skyline R32 |
| GC | Subaru Impreza GC8 |

Each car has a different balance of top speed, acceleration and grip, tuned so that all five can set competitive times *(proposed)*. Development starts with one car.

## 7. Leaderboard

### The eight leaderboards

| Course | Leaderboard 1 | Leaderboard 2 |
|---|---|---|
| Lake Haruna | Forward (CW) | Reverse (CCW) |
| Haruna | Forward | Reverse |
| Asagiri | Forward | Reverse |
| Hazaka | Forward | Reverse |

### Rules
- Each leaderboard holds at most 100 records, so 800 records in total
- **A player holds at most one place on each leaderboard**, and can appear on all eight
- If the player is already on the leaderboard, a faster run replaces their record; a slower or equal run changes nothing
- If the player is not on it and it has fewer than 100 records, any completed run is added, however fast or slow
- If the player is not on it and it is full, the run is added only if it is faster than the 100th record, which is then removed
- Between equal times, the earlier one ranks higher *(proposed)*
- Cars and day/night share the same leaderboard
- Restarted or abandoned runs are not submitted

### Player identity (no login) *(proposed)*

One player means one claimed name.

| Where | What is kept |
|---|---|
| Database | The unique name and a hashed secret key |
| Cookie | The secret key, set by the server and unreadable by page scripts (`HttpOnly`, `Secure`) |
| Local storage | Settings, last car and course, personal bests |

1. On first visit, the player enters a name and the server checks it against all claimed names
2. If it is free, the server saves it and sends the browser a random secret key in a long-lived cookie
3. Each submitted time is matched to the player by this key, not by the typed name, so nobody can overwrite another player's record by using the same name
4. The game shows a one-time **recovery code** to restore the name on another browser or after clearing data. A new code is issued after each use

**Why not local storage alone:** it cannot check uniqueness across players, and anything in it can be read or edited. Some browsers, notably Safari, can also delete it after about a week without a visit. A cookie set by the server is less exposed to this.

**Limits:** a person can still claim a second name in another browser or after clearing cookies, and so hold two places. Preventing that would need real accounts. A player who loses both the cookie and the recovery code loses the name.

### Data stored per record

| Field | Notes |
|---|---|
| Player | Link to the claimed name; unique per course and direction |
| Course | One of four |
| Direction | CW/CCW or Forward/Reverse |
| Time of day | Day or night |
| Car | One of five |
| Section times | 2 values for Lake Haruna, 3 for the others, in milliseconds |
| Total time | Milliseconds |
| Date set | Set by the server |
| Game version *(proposed)* | Identifies times set before handling or track changes |

## 8. Driving and controls

| Action | Keyboard *(proposed)* |
|---|---|
| Accelerate | W or Up |
| Brake / reverse | S or Down |
| Steer | A, D or Left, Right |
| Handbrake (drift) | Space |
| Restart | R |
| Pause | Esc |

- Arcade-style handling rather than a realistic simulation
- **Guardrail penalty:** hitting a guardrail reduces acceleration for 500 ms. No damage
- Hitting again during the penalty restarts the 500 ms; penalties do not stack *(proposed)*
- Gamepad support later

## 9. Visuals and interface

**Art style:** cartoon, not realistic, with bold outlines and bright flat colours *(proposed)*.

**Camera:** follows the car and rotates with it, with a fixed-angle option *(proposed)*.

**HUD**
- Circular speedometer with a needle, km/h only
- Time: running total, plus completed section times *(proposed)*
- Time attack details: course name, direction, day or night
- Player name and car name

**Screens:** home menu, name entry, car select, course select, loading, race, results *(proposed)*, leaderboard *(proposed)*.

## 10. Technical design *(proposed)*

| Part | Choice |
|---|---|
| Site, menus and API | Next.js, TypeScript, Tailwind CSS |
| Game rendering | HTML Canvas 2D |
| Hosting | Vercel (decided) |
| Database | PostgreSQL on Supabase (Aiven is the alternative) |
| Track data | JSON files |

Vercel replaces the earlier VPS plan to keep costs down. With multiplayer out of scope, no always-on server or Socket.IO is needed.

**Key decisions**
- Physics runs at a fixed 60 steps per second, separate from drawing
- Race time is counted in physics steps, so frame rate does not affect it
- Game logic is kept independent of React
- One track file serves both directions
- The browser never connects to the database directly; credentials stay on the server
- Use a pooled database connection, since Vercel functions are short-lived
- The top 100 check, insert or replacement and removal happen in one transaction with a lock per leaderboard, so two simultaneous finishes cannot leave 101 records
- The database enforces unique names, and one record per player, course and direction
- If the database is unreachable, the game stays playable and says the time was not saved. A new player's name is claimed once the connection returns, if still free

### API

| Request | Purpose |
|---|---|
| `POST /api/players` | Claim a name; set the cookie and return the recovery code |
| `GET /api/players/me` | Return the returning player's name |
| `POST /api/players/recover` | Restore a name with its recovery code |
| `POST /api/runs` | Issue a one-time token when a run starts |
| `GET /api/leaderboard/[course]/[direction]` | Return that top 100 |
| `POST /api/leaderboard/[course]/[direction]` | Submit a finished run with its token |

### Cheating

The game runs in the player's browser, so submitted times can be faked. Basic protection for the first version:
- The server identifies the player from the cookie and validates the course, direction and car
- Name claims and recovery attempts are rate limited
- Section times must be positive, add up to the total and be above a minimum for the course
- Each run token works once, and the reported time cannot exceed the time elapsed since it was issued
- Submissions are rate limited

This stops casual cheating only. Stronger protection would mean recording the player's inputs and replaying them on the server.

### Folder structure

```
touge-html/
├── app/             # pages, menus and API routes
├── game/            # loop, physics, rendering, input
├── lib/             # database access, validation, shared types
├── tracks/          # track JSON files
├── public/          # original art and audio
└── README.md
```

## 11. Milestones

| # | Milestone | Done when |
|---|---|---|
| 1 | Driving prototype | Drifting on a test loop is fun, including the guardrail penalty |
| 2 | Lake Haruna time attack | Countdown, two laps, CW/CCW, section times and HUD work |
| 3 | Online leaderboard | The deployed Vercel site claims unique names and keeps a correct top 100 for each direction, with one place per player |
| 4 | Full game flow | START to results works, with name entry, loading screen and day/night |
| 5 | Track editor and other courses | All four courses are playable in both directions |
| 6 | All cars | Five cars are selectable and balanced |
| 7 | Polish and release | Art, sound, README and fan project note are done |

## 12. Risks

| Risk | Response |
|---|---|
| Handling does not feel fun | Do not move past milestone 1 until it does |
| Fake times on the leaderboard | Server checks (section 10); be able to delete records manually |
| Offensive player names | Word filter and manual removal *(proposed)* |
| Free hosting limits | Check current Vercel and database free-plan terms before building; free plans may restrict commercial use or pause idle databases |
| One car dominates the leaderboards | Balance testing |
| A player loses their name, or claims several | Recovery code; rate limit name claims. Accepted limit without login |
| Scope grows too large | Keep to one mode, four courses and five cars |
| Intellectual property | Original names and art; no official music, logos or badges; add an unofficial fan project note. This lowers the risk but does not remove it |

## 13. Future ideas (out of scope)

- **Multiplayer battle, 2 to 4 players:** rooms with invite codes, synchronised countdown, results and rematch. This needs a real-time service in addition to the current setup
- **Catch-up boost** for players who fall behind in multiplayer (you answered yes to this)
- Ghost cars, gamepad support, more courses

## 14. Decisions and open questions

### Decided

| Topic | Decision |
|---|---|
| Mode | Single player time attack only |
| Laps | Lake Haruna: 2 laps. Other courses: 1 run |
| Cars | Five, listed in section 6 |
| Language | English only |
| Names | Original in-game names for cars and courses, still recognisably referencing the series |
| Hosting | Vercel |
| Leaderboards | Eight: one per course and direction |
| Places per player | One per leaderboard |
| Player names | Unique, checked against the database |
| Akagi alias | Asagiri |
| "86" car name | Kept, accepting that it matches the Toyota 86 model name |

### Open questions

1. **Do you accept the identity approach in section 7** (server cookie plus recovery code)? Dropping the recovery code is simpler, but names are then lost with the cookie.
2. **Can players change their name?** Suggested: not in the first version.
3. **Should unused names be freed?** Suggested: release a name after 90 days if it has no leaderboard record and has not been used.
4. **Should the cars perform differently,** or only look different?
5. **How strong is the guardrail penalty?** Suggested start: 50% acceleration for 500 ms. Should the impact also cut current speed immediately?
6. **Should the HUD include a minimap?** It was in version 0.1 but not in your new HUD list, so it is left out.
7. **Supabase or Aiven?** Suggested: Supabase.
8. **When handling or a track changes, should that leaderboard be reset?**
9. **Which characters are allowed in names?** Suggested: letters, numbers and spaces.

