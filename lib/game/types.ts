export type HouseCount = 4 | 5 | 6 | 7 | 8;

export type Phase = "rolling" | "moving" | "finished";

export type MoveMode = "single" | "pair";

export type TokenTuple = [number, number, number, number];

export interface GameState {
  houseCount: number;
  turnSeat: number;
  phase: Phase;
  sequence: number[];
  pending: number[];
  endAfterPending: boolean;
  tokens: Record<string, TokenTuple>;
  /** Maps seat -> houseIndex (0..houseCount-1). Defaults to seat index if omitted. */
  houses?: Record<string, number>;
  finishOrder: number[];
  removedOrder: number[];
}

export interface Move {
  tokenIds: number[];
  number: number;
  mode: MoveMode;
}

export interface CapturedVictim {
  seat: number;
  tokenIds: number[];
  square: number;
}

export type TurnEndReason =
  | "done"
  | "no_moves"
  | "three_sixes"
  | "timeout"
  | "finished";

export type GameEvent =
  | { type: "starting_roll"; rolls: Record<string, number[]>; winnerSeat: number }
  | { type: "roll"; seat: number; die: number }
  | { type: "three_sixes"; seat: number; keptPending: boolean }
  | { type: "leave_ghar"; seat: number; tokenIds: number[]; square: number }
  | {
      type: "move";
      seat: number;
      tokenIds: number[];
      number: number;
      mode: MoveMode;
      from: number;
      to: number;
    }
  | { type: "capture"; seat: number; victims: CapturedVictim[] }
  | { type: "enter_column"; seat: number; tokenIds: number[]; progress: number }
  | { type: "goal"; seat: number; tokenIds: number[] }
  | { type: "bonus_roll"; seat: number; reason: "capture" | "goal" }
  | { type: "player_finished"; seat: number; rank: number }
  | {
      type: "turn_ended";
      seat: number;
      nextSeat: number | null;
      reason: TurnEndReason;
    }
  | { type: "timeout"; seat: number; missCount: number }
  | { type: "player_removed"; seat: number; reason?: "leave" | "timeout" }
  | {
      type: "win";
      seat: number;
      finishOrder: number[];
      removedOrder: number[];
    };

export interface RuleResult {
  state: GameState;
  events: GameEvent[];
}

export interface TimeoutResult extends RuleResult {
  newMissCount: number;
  removed: boolean;
}

export type RuleErrorCode =
  | "INVALID_SETUP"
  | "NOT_ROLLING"
  | "NOT_MOVING"
  | "INVALID_DIE"
  | "ILLEGAL_MOVE"
  | "GAME_FINISHED";

export class RuleError extends Error {
  readonly code: RuleErrorCode;

  constructor(code: RuleErrorCode, message: string) {
    super(message);
    this.name = "RuleError";
    this.code = code;
  }
}
