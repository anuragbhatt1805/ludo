# Implementation Plan (Version 1)

## 1. Stack

| Layer | Choice |
|---|---|
| App | Next.js 16.5.x (App Router), TypeScript, on Vercel |
| Database, Auth | Supabase Postgres and Supabase Auth |
| Live updates | Server-Sent Events |
| Scheduled jobs | pg_cron and pg_net |
| Libraries | @supabase/supabase-js, @supabase/ssr, zod |
| Tests | Vitest, Playwright |

## 2. Architecture

```
Browser --POST action--> Route handler --rule engine--> Postgres function (transaction)
Browser <----SSE-------- Stream handler <--version poll-- Postgres
pg_cron --every 5s--> /api/internal/tick
pg_cron --daily-----> delete old room data
```

The database is the only source of truth. No game state lives in server memory.

## 3. Folder Structure

```
app/
  page.tsx                     home: create or join
  join/[code]/page.tsx         name and sign-in
  room/[code]/page.tsx         lobby, board, results
  auth/callback/route.ts       Google redirect
  api/rooms/route.ts
  api/rooms/[code]/{join,ready,colour,start,roll,move,leave,stream}/route.ts
  api/internal/tick/route.ts
lib/game/    types, board, moves, capture, turn (pure, no I/O)
lib/server/  supabase, auth, repo, expiry
lib/client/  stream, api
components/  Board, Token, Die, Lobby, Timer, Results, animations/
supabase/migrations/
tests/       unit, integration, e2e, load
proxy.ts     Supabase session refresh
```

## 4. Database

```sql
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 20),
  created_at timestamptz not null default now()
);

create table rooms (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  host_id uuid not null references auth.users,
  house_count int check (house_count between 4 and 8),
  status text not null default 'lobby' check (status in ('lobby','playing','finished')),
  created_at timestamptz not null default now()
);
create index on rooms (created_at);

create table room_players (
  room_id uuid not null references rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  seat int not null check (seat between 0 and 7),
  colour text not null,
  ready boolean not null default false,
  miss_count int not null default 0,
  state text not null default 'active' check (state in ('active','removed','finished')),
  rank int,
  seat_token_hash text not null,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat),
  unique (room_id, colour)
);

create table game_states (
  room_id uuid primary key references rooms on delete cascade,
  version bigint not null default 1,
  state jsonb not null,
  turn_seat int not null,
  deadline_at timestamptz
);
create index on game_states (deadline_at);

create table game_events (
  room_id uuid not null references rooms on delete cascade,
  version bigint not null,
  seq int not null,
  type text not null,
  payload jsonb not null,
  primary key (room_id, version, seq)
);

create table processed_actions (
  room_id uuid not null references rooms on delete cascade,
  action_id uuid not null,
  primary key (room_id, action_id)
);

-- Kept permanently: no foreign key to rooms
create table match_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  room_id uuid not null,
  players int not null,
  rank int not null,
  finished_at timestamptz not null default now(),
  unique (user_id, room_id)
);

create table system_heartbeat (
  id int primary key default 1 check (id = 1),
  last_tick_at timestamptz not null default now()
);
```

### Atomic Save
`commit_game(room_id, expected_version, action_id, state, turn_seat, deadline_at, events, player_updates)`:
1. Insert `action_id`; if it exists, return `duplicate`.
2. Update `game_states` where `version = expected_version`; if no row, raise `conflict` (which also undoes step 1).
3. Insert events, update players, and write match history if the game ended.

All in one transaction. Only the server role may execute it.

## 5. Game State

```json
{
  "houseCount": 4,
  "turnSeat": 0,
  "phase": "rolling",
  "sequence": [6, 6],
  "pending": [],
  "endAfterPending": false,
  "tokens": { "0": [-1, -1, 4, 4], "1": [10, -1, -1, 56] },
  "finishOrder": [],
  "removedOrder": []
}
```

### Positions (N = house count)

| Progress | Meaning |
|---|---|
| -1 | Ghar |
| 0 | Start Square |
| 0 to 13N-2 | Shared track |
| 13N-1 to 13N+3 | Goal/Safe Column |
| 13N+4 | Goal |

Board square on the track = `(houseIndex * 13 + progress) % (13 * N)`. Safe squares are `h * 13` and `h * 13 + 8` for every house `h`.

## 6. Rule Engine

Pure functions, with the die value passed in so tests are repeatable:

```ts
applyRoll(state, die): Result
legalMoves(state): Move[]        // { tokenIds, number, mode: 'single' | 'pair' }
applyMove(state, move): Result   // { state, events }
applyTimeout(state): Result
```

### Roll
1. Add the die to `sequence`.
2. If it is a 6 and the sequence now has three 6s: clear `sequence`. If `pending` is not empty, set `endAfterPending` and go to `moving`; otherwise end the turn.
3. If it is another 6: stay in `rolling`.
4. Otherwise: move `sequence` into `pending` and go to `moving`.
5. If no pending number has a legal move, end the turn.

### Legal Moves
- From Ghar: only with a 6.
- Single: `progress + n <= 13N+4`.
- Pair: two tokens on the same square, `n` even, `progress + n/2 <= 13N+4`.

### Capture (track squares that are not safe)
- Single token arriving: capture each opponent colour that has exactly one token there.
- Pair arriving: capture each opponent colour that has one or two tokens there.

### After a Move
1. Remove the used number.
2. Apply captures.
3. If there was a capture or a Goal, and `endAfterPending` is false: go to `rolling` with an empty sequence, keeping `pending`.
4. If the player has all 4 in Goal: add to `finishOrder` and end the turn.
5. If no number is left or usable: end the turn.

### End of Turn
Clear sequence, pending and flag; move to the next active, unfinished seat. The game ends when only one such player remains.

## 7. API

All POSTs take JSON with `actionId` (UUID) and `version` for game actions, plus the `x-seat-token` header once joined.

| Endpoint | Body | Notes |
|---|---|---|
| POST /api/rooms | displayName | Returns code and seat token |
| POST /api/rooms/:code/join | displayName | Join or rejoin |
| POST /api/rooms/:code/colour | colour | Lobby only |
| POST /api/rooms/:code/ready | ready | Lobby only |
| POST /api/rooms/:code/start | houseCount | Host only |
| POST /api/rooms/:code/roll | actionId, version | Current player |
| POST /api/rooms/:code/move | actionId, version, tokenIds, number, mode | Current player |
| POST /api/rooms/:code/leave | none | Lobby or game |
| GET /api/rooms/:code/stream | none | SSE |
| POST /api/internal/tick | none | Secret header |

Errors: `{ "error": { "code": "NOT_YOUR_TURN", "message": "..." } }`

| Status | Codes |
|---|---|
| 401 | NOT_SIGNED_IN |
| 403 | NOT_IN_ROOM, BAD_SEAT_TOKEN, NOT_YOUR_TURN, NOT_HOST, VIEW_ONLY |
| 404 | ROOM_NOT_FOUND |
| 409 | VERSION_CONFLICT, ROOM_FULL, ALREADY_STARTED, COLOUR_TAKEN |
| 422 | ILLEGAL_MOVE |
| 429 | RATE_LIMITED |

## 8. Live Updates (SSE)

```
id: 42
event: state
data: {"version":42,"state":{...},"deadlineAt":"...","serverTime":"...","events":[...]}
```

- Send a full `state` snapshot on connect and on each version change (the state is small). Lobby changes are sent as `lobby` events.
- Poll the database once a second.
- Send a `: ping` comment every 15 seconds.
- Set `maxDuration = 300`; close cleanly at 280 seconds.
- The client uses `fetch` streaming to send the seat token, and reconnects after 1, 2, then 5 seconds.
- The client ignores versions older than its own and animates from `events`.

## 9. Authentication and Seats
- Guest: `signInAnonymously()` with a CAPTCHA token.
- Google: `signInWithOAuth`, or `linkIdentity` to upgrade a current guest and keep the same user ID. If that Google account already exists, sign in to it instead; the guest information is skipped.
- A join returns a random 32-byte seat token; the database stores its hash.
- Guests keep the token in memory only, so a reload loses the seat.
- Signed-in users get a new token on rejoin, which cuts off the older window.

## 10. Timer and Outage Handling
- Every action that needs a next action sets `deadline_at = now() + 30s`, using database time.
- Expiry is checked by incoming actions, open streams and the tick job. The version check stops double processing.
- On timeout: add a miss; at 5, remove the player and their tokens; end the turn.
- A successful action resets the miss count.
- The tick writes the heartbeat. If the previous one is over 30 seconds old, reset all deadlines and count no misses. All expiry paths check heartbeat age first.

## 11. Old Room Cleanup
Deletes rooms created more than 1 month ago. Cascades remove players, state, events and action IDs. `auth.users`, `profiles` and `match_history` are not touched.

```sql
select cron.schedule('delete-old-rooms', '30 20 * * *',  -- 02:00 IST
  $$ delete from public.rooms where created_at < now() - interval '1 month' $$);

select cron.schedule('trim-cron-log', '45 20 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$);
```

Postgres reuses the freed space after autovacuum, but the reported database size may not shrink straight away.

## 12. Screens and Animations

| Screen | Contents |
|---|---|
| Home | Create room, enter code, sign in |
| Join | Display name, guest or Google |
| Lobby | Code and share link, players, colour, ready, house count, start |
| Board | Board, die, unused numbers, timer, pair/single prompt |
| Results | Placings, leave |
| Viewer | Board without controls |

- Board drawn in SVG, generated for 4 to 8 houses.
- Colours and symbols: red circle, green square, yellow triangle, blue diamond, purple star, orange hexagon, pink heart, teal cross.
- Theme: maroon `#5A0F1B` background, red `#A4161A` accents, white die.
- Events `leave_ghar`, `capture`, `enter_column`, `goal`, `win`: 2 to 3 variants each, picked at random on each client, about 1 second, never blocking input.

## 13. Build Phases

| Phase | Work | Done when |
|---|---|---|
| 1 | Rule engine | Rule tests pass |
| 2 | Schema, RLS, auth | Guest and Google sign-in work |
| 3 | Rooms and lobby | Two browsers can start a game |
| 4 | Actions and SSE | Full 4-house game playable |
| 5 | Timer, rejoin, outage, cleanup | Online tests pass |
| 6 | 5 to 8 houses, theme, animations | UI complete |
| 7 | Load and security tests, launch | Release checklist passed |
