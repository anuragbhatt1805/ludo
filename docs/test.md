# Test Plan

## 1. Levels

| Level | Tool | Scope | When |
|---|---|---|---|
| Unit | Vitest | Rule engine | Every commit |
| Integration | Vitest + local Supabase | API, database, RLS | Every pull request |
| End to end | Playwright | Multi-browser games | Every pull request |
| Load | Node script | Streams and actions | Before release |
| Manual | Real devices | UI and animations | Before release |

Rule tests pass die values in directly. Timer tests move `deadline_at` into the past instead of waiting.

## 2. Rule Tests

| ID | Setup and action | Expected |
|---|---|---|
| R01 | All in Ghar, roll 3 | Turn passes |
| R02 | Roll 6 then 4 | Both numbers pending |
| R03 | Leave with 6, move 4 | Token at progress 4 |
| R04 | Roll 6, 6, 6 | Turn lost, no movement |
| R05 | Capture, then three 6s | Kept numbers usable, then turn passes |
| R06 | Keep 6, 5; bonus 6, 6, 5 | Pending 6, 5, 6, 6, 5 |
| R07 | Pair, number 4 | Pair moves 2 or single moves 4 |
| R08 | Pair, number 5 | Single only |
| R09 | Three stacked, number 6 | One pair or one token moves |
| R10 | Single lands on lone opponent | Captured, bonus roll |
| R11 | Single lands on pair | No capture |
| R12 | Second single of same colour lands on your pair | Pair stays |
| R13 | Pair lands on pair | Captured |
| R14 | Third colour lands on pair plus lone token | Lone token captured only |
| R15 | Land on either safe square type | No capture |
| R16 | Pass over an opponent | No capture |
| R17 | 3 from Goal, number 4 | Not allowed |
| R18 | Exact number to Goal | Goal and bonus roll |
| R19 | Pair with exact half number | Both reach Goal |
| R20 | Enter own column | Path correct, opponents never enter |
| R21 | No usable number | Turn passes |
| R22 | Fourth token reaches Goal | Player placed, seat skipped |
| R23 | One active player left | Game ends |
| R24 | Each house count 4 to 8 | Track length, columns, safe squares correct |
| R25 | Invalid player and house combination | Rejected |

## 3. Integration Tests

| ID | Case | Expected |
|---|---|---|
| I01 | Guest creates, another joins by code and link | Both in lobby |
| I02 | Same colour chosen twice | Second rejected |
| I03 | Start before all ready, or by non-host | Rejected |
| I04 | Join a full or started room | Rejected |
| I05 | Same action ID twice | Applied once |
| I06 | Two saves with the same version | One succeeds |
| I07 | Move out of turn | 403 |
| I08 | Deadline passed | Turn skipped, miss counted |
| I09 | 5 misses | Removed and ranked last |
| I10 | Action after misses | Count resets |
| I11 | Heartbeat older than 30 seconds | Fresh deadline, no miss |
| I12 | Room created 32 days ago, run cleanup | Room data gone |
| I13 | Same run | Profiles, accounts and history remain |
| I14 | Room created 20 days ago | Kept |
| I15 | Guest upgrades to Google | Same user ID and name |

## 4. End-to-End Tests

| ID | Flow | Expected |
|---|---|---|
| E01 | Full 2-player game | Placings shown |
| E02 | 8 players on 8 houses | Board usable |
| E03 | Guest reloads mid-game | Cannot re-enter |
| E04 | Signed-in user reloads | Same state restored |
| E05 | Signed-in user opens a second window | New window controls |
| E06 | Removed signed-in user returns | View only |
| E07 | Network off for 10 seconds | Reconnects with latest state |
| E08 | Stream runs past 280 seconds | No gap or duplicate animation |
| E09 | Server restart mid-turn | Progress intact |
| E10 | 360 px screen, keyboard only, reduced motion | Playable |

## 5. Security Tests
- Client reads and writes to every game table are denied.
- Client cannot call `commit_game`.
- Wrong seat token or tick secret is rejected.
- Script in a display name shows as text.
- Rate limits return 429.

## 6. Load Test
64 streams (8 rooms × 8 players), one action per room every 3 seconds, 30 minutes.

Pass: 95% of updates within 2 seconds, error rate below 1%, no lost updates, database connections and Vercel usage within plan limits.

## 7. Release Criteria
All unit, integration, end-to-end and security tests pass on preview; the load test passes; no open high-severity bug.
