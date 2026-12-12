# Expected Outcome (Version 1)

## 1. Goal
Friends can play the custom Ludo together online, reliably, from a browser.

## 2. Deliverables
- Web app on Vercel with a Supabase backend.
- Rule engine with tests.
- Database migrations and scheduled jobs.
- CI/CD pipeline and these documents.

## 3. Player Experience
1. The host creates a room and shares the link.
2. Friends join as guests or with Google and pick colours.
3. The host chooses the number of houses and starts.
4. Players roll, move pairs or single tokens, and capture, with animations.
5. Inactive players are skipped, then removed.
6. Placings are shown; signed-in players keep the result.

## 4. Success Criteria (Proposed)

| Area | Target |
|---|---|
| Correctness | All rule tests pass; no open rule bug |
| Speed | Updates within 2 seconds, 95% of the time |
| Capacity | 8 rooms of 8 players for 30 minutes |
| Reliability | No acknowledged action lost |
| Timer | Expiry within 5 seconds of the deadline |
| Storage | No room data older than about 1 month plus 1 day |
| Devices | Works on desktop and mobile browsers |

## 5. Milestones

| Milestone | Evidence |
|---|---|
| M1 Rules | Rule tests green |
| M2 Rooms | Sign-in and lobby demo |
| M3 Playable game | Full 4-house online game |
| M4 Reliability | Timer, rejoin, outage and cleanup tests green |
| M5 Complete UI | 5 to 8 houses, theme, animations |
| M6 Launch | Load and security tests passed |

## 6. Risks

| Risk | Response |
|---|---|
| Complex rules cause bugs | Build and test the engine first |
| Open streams raise Vercel usage | Measure early in staging |
| 8-house board is crowded on phones | Prototype early; allow zoom |
| Long turns with 8 players | Watch game length in playtests |
| Free tier limits | Review before launch |

## 7. Later Versions
Installable or native mobile app, matchmaking, bots, leaderboard, Go where load testing shows a need.
