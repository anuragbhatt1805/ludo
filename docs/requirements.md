# Requirements (Version 1)

Game behaviour is in [ludo-rules.md](ludo-rules.md), design in [implementation.md](implementation.md). **(Proposed)** marks items not yet confirmed.

## 1. Product Summary
An online, web-first Ludo game played in private rooms by 2 to 8 players, with custom pair, dice and capture rules.

## 2. Users

| Role | Can do |
|---|---|
| Guest | Create or join a room and play. Cannot re-enter a started game. |
| Signed-in (Google) | All of the above, plus rejoin and keep match history. |
| Host | The room creator: chooses house count and starts the game. |
| Viewer | A removed signed-in player: watches only. |

## 3. Functional Requirements

### Accounts
- **FR-01** A user can continue as a guest with a display name of 2 to 20 characters. **(Proposed limit)**
- **FR-02** A user can sign in with Google through Supabase Auth.
- **FR-03** A guest who signs in with Google keeps the information still held by the browser. If none is held, it is skipped.

### Rooms and Lobby
- **FR-04** A user can create a private room and receives an invite code and a link.
- **FR-05** Guests and signed-in users can join with either.
- **FR-06** A room holds at most 8 players. A full or started room rejects new players with a clear message.
- **FR-07** The lobby shows each player's name, colour, symbol and ready state.
- **FR-08** Each player picks a unique colour. Everyone sees all colours.
- **FR-09** The host can start only when there are at least 2 players and all are ready.
- **FR-10** At start, the host chooses 4 to 8 houses, never fewer than the number of players.
- **FR-11** If the host leaves the lobby, the longest-waiting player becomes host. **(Proposed)**

### Gameplay
- **FR-12** The server rolls the die and validates every move.
- **FR-13** The screen shows unused numbers and highlights the tokens that can use them.
- **FR-14** On an even number with 2 or more tokens stacked, the player chooses: pair or single token.
- **FR-15** All rules in `ludo-rules.md` are enforced.

### Timer, Removal and Rejoin
- **FR-16** Each roll and each move has 30 seconds, shown as a countdown to all players.
- **FR-17** A missed timer skips the turn. Nothing is played automatically.
- **FR-18** After 5 consecutive misses the player is removed, marked offline and ranked last.
- **FR-19** A guest who reloads or exits a started game cannot re-enter.
- **FR-20** A signed-in user can rejoin with the code or link after a restart or from another window.
- **FR-21** A removed signed-in user can rejoin only as a viewer.
- **FR-22** The newest window of a signed-in user takes control. **(Proposed)**
- **FR-23** If only one active player remains, that player wins. **(Proposed)**

### Results and Data
- **FR-24** At the end, all placings are shown.
- **FR-25** Each signed-in player's result is saved to their match history.
- **FR-26** Room data older than 1 month (by creation date) is deleted daily.
- **FR-27** That cleanup never deletes user accounts, profiles or match history.

### Look and Feel
- **FR-28** Red/maroon background, white die, multi-colour board.
- **FR-29** 2 to 3 random animations each for: leaving Ghar, capture, entering the Goal/Safe Column, completing the round to Goal, and winning.
- **FR-30** No chat or emoji.

## 4. Non-Functional Requirements
- **NFR-01 Performance:** other players see an action within 2 seconds (95%). **(Proposed)**
- **NFR-02 Capacity:** expected 6 to 8 rooms of 3 to 6 players; designed and tested for 8 rooms of 8.
- **NFR-03 Durability:** an acknowledged action is never lost on restart or redeploy.
- **NFR-04 Outage:** the game pauses, then gives a fresh 30 seconds with no miss counted.
- **NFR-05 Devices:** current Chrome, Edge, Safari and Firefox, from 360 px width.
- **NFR-06 Accessibility:** colour plus symbol for each player, keyboard play, reduced-motion support.
- **NFR-07 Security:** as in [security.md](security.md).

## 5. Constraints
- Next.js 16.5.x on Vercel; Supabase for database and auth.
- TypeScript only. No Go in version 1.
- Server-Sent Events for live updates. No WebSockets.

## 6. Out of Scope
Matchmaking, bots, same-device play, teams, chat, leaderboard, native mobile apps.

## 7. Open Questions

| Question | Current assumption |
|---|---|
| Three 6s after a capture: if a kept number captures again, is there a new roll? | No, the turn ends after the kept numbers |
| Can a moving pair capture a stack of 3 or 4? | No |
| Do two captures by one pair give one bonus roll or two? | One |
