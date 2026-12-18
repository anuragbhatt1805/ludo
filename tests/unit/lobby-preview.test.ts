import { describe, expect, it } from "vitest";
import { assignPreviewHouses } from "@/components/LobbyBoardPreview";

describe("assignPreviewHouses", () => {
  it("places a single waiting player at house 0", () => {
    expect(assignPreviewHouses([{ seat: 0 }], 6)).toEqual({ "0": 0 });
  });

  it("places 2 players across opposite houses on 4, 6, and 8 house boards", () => {
    expect(assignPreviewHouses([{ seat: 0 }, { seat: 1 }], 4)).toEqual({
      "0": 0,
      "1": 2,
    });
    expect(assignPreviewHouses([{ seat: 0 }, { seat: 1 }], 6)).toEqual({
      "0": 0,
      "1": 3,
    });
    expect(assignPreviewHouses([{ seat: 0 }, { seat: 1 }], 8)).toEqual({
      "0": 0,
      "1": 4,
    });
  });

  it("assigns distinct houses to all seated players", () => {
    const seats = [0, 1, 2, 3, 4].map((seat) => ({ seat }));
    const mapping = assignPreviewHouses(seats, 7);
    const assigned = Object.values(mapping);
    expect(assigned).toHaveLength(5);
    expect(new Set(assigned).size).toBe(5);
  });
});
