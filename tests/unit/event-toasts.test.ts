import { describe, expect, it } from "vitest";
import { buildToastForEvent } from "@/components/animations/EventAnimator";
import type { LobbyPlayerView } from "@/lib/server/repo";

const players: LobbyPlayerView[] = [
  {
    userId: "u0",
    displayName: "Anurag",
    seat: 0,
    colour: "red",
    ready: true,
    state: "active",
    rank: null,
    isHost: true,
  },
  {
    userId: "u1",
    displayName: "Riya",
    seat: 1,
    colour: "blue",
    ready: true,
    state: "active",
    rank: null,
    isHost: false,
  },
];

describe("EventAnimator contextual toast formatting", () => {
  it("formats capture, roll 6, three sixes, timeout, and win with player names", () => {
    const cap = buildToastForEvent(
      {
        type: "capture",
        seat: 0,
        victims: [{ seat: 1, tokenIds: [0], square: 14 }],
      },
      players,
      0,
    );
    expect(cap?.text).toContain("Anurag");
    expect(cap?.text).toContain("Riya");
    expect(cap?.colour).toBe("red");

    const roll6 = buildToastForEvent({ type: "roll", seat: 1, die: 6 }, players);
    expect(roll6?.text).toContain("Riya rolled a 6");

    const roll3 = buildToastForEvent({ type: "roll", seat: 1, die: 3 }, players);
    expect(roll3).toBeNull();

    const timeout = buildToastForEvent(
      { type: "timeout", seat: 1, missCount: 3 },
      players,
    );
    expect(timeout?.text).toBe("Riya timed out (3/5 misses)");

    const left = buildToastForEvent(
      { type: "player_removed", seat: 1, reason: "leave" },
      players,
    );
    expect(left?.text).toBe("Riya left the room");

    const win = buildToastForEvent(
      { type: "win", seat: 0, finishOrder: [0, 1], removedOrder: [] },
      players,
      0,
    );
    expect(win?.text).toContain("Anurag");
    expect(win?.tone).toBe("gold");
  });
});
