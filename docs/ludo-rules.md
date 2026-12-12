# Ludo: Game Rules (v2.2)

## 1. Terms

| Term | Meaning |
|---|---|
| House | One colour's section of the board |
| Home / Ghar | Where a house's 4 tokens start |
| Start Square | Square where a token enters the track |
| Safe / Stop Square | Square where tokens cannot be captured |
| Goal / Safe Column | Last column before the Goal, only for its own colour |
| Goal | Final destination |
| Lone token | The only token of its colour on a square |
| Pair | Two tokens of the same colour on one square |
| Roll sequence | Rolls made one after another until a non-6 |

## 2. Players and Board
- 2 to 8 players, each playing alone, with one house, one colour and 4 tokens.
- A board has 4 to 8 houses, never fewer than the players. The room host chooses at the start.
- Unused houses stay empty.
- Each house adds 13 squares to the track; each colour has a 5-square Goal/Safe Column.

| Houses | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|
| Track squares | 52 | 65 | 78 | 91 | 104 |
| Safe squares | 8 | 10 | 12 | 14 | 16 |

| Players | Allowed houses |
|---|---|
| 2 to 4 | 4 to 8 |
| 5 | 5 to 8 |
| 6 | 6 to 8 |
| 7 | 7 or 8 |
| 8 | 8 |

## 3. Starting
- All tokens start in Ghar.
- Each player's starting roll is compared; the highest starts. Ties roll again.
- Turns go clockwise.

## 4. Rolling
- One six-sided die.
- On a 6, roll again, until you get a number other than 6.
- Move only after rolling ends. All numbers rolled are then available.

## 5. Moving
- A 6 brings a token from Ghar to your Start Square and is used up.
- Tokens move clockwise, then enter their own Goal/Safe Column.
- A number cannot be split. It is used by one token or one pair.
- Different numbers can go to different tokens, or the same one, in any order.
- If a number can be used, you must use it. A number with no legal move is lost.

## 6. Stacks and Pairs
- Your tokens can stack on any square.
- With an **even** number and 2 or more tokens on a square, choose:
  - **Pair:** both move half the number (2 → 1, 4 → 2, 6 → 3).
  - **Single:** one token moves the full number.
- With an **odd** number, only one token moves.
- With 3 or 4 stacked, move only one pair or one token per number.
- Pairs and single tokens can pass one another.
- A pair can enter the Goal/Safe Column and reach the Goal together.

## 7. Capturing
- Only landing exactly on a square captures. Passing does not.
- A captured token returns to Ghar.
- A lone token can be captured.
- A pair is protected from single tokens, even if two arrive one after another.
- Only an opponent's pair moving together can capture a pair.
- If one opponent token is sharing a square with a pair and another opponent token arrives, the first lone token is captured. The pair stays.
- No captures on Safe/Stop Squares or in the Goal/Safe Column.

## 8. Safe / Stop Squares
Each house has 2: its Start Square and the square 8 ahead of it.

## 9. Bonus Rolls
- Capturing, or reaching the Goal, gives a new roll, taken immediately.
- The count of 6s restarts.
- New numbers are added to unused ones.

## 10. Three Sixes
- Three 6s in a row make that roll sequence invalid.
- **At the start of a turn:** the turn is lost.
- **After a bonus roll:** earlier moves and captures stay, kept numbers can still be used, then the turn passes.

## 11. Goal and Winning
- An exact number is needed to reach the Goal.
- The first player with all 4 tokens in the Goal wins. Others play on for later places.

## 12. Online Play
- Each roll and move has 30 seconds.
- On timeout, unused numbers are lost and the turn passes.
- 5 timeouts in a row remove the player and their tokens. Any action resets the count.
- The first player removed ranks last.
- After a service outage, the game resumes with a fresh 30 seconds.

## 13. Examples

| Situation | Result |
|---|---|
| Roll 6, 6, 5 | All three numbers usable |
| 6 and 4 | Leave Ghar with 6, then move any token 4 |
| Pair rolls 4 | Pair moves 2, or one token moves 4 |
| Pair rolls 5 | One token moves 5 |
| Keep 6, 5 after capture, then roll three 6s | Only 6 and 5 usable, then turn passes |
| Token is 3 squares from Goal, rolls 4 | That token cannot use the 4 |
