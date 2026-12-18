import { describe, expect, it } from "vitest";
import {
  assignPreviewHouses,
  buildPreviewHouseDetails,
  isHouseColourSelectable,
} from "@/components/LobbyBoardPreview";
import type { LobbyPlayerView } from "@/lib/server/repo";

function makePlayer(overrides: Partial<LobbyPlayerView> = {}): LobbyPlayerView {
  return {
    userId: "u1",
    displayName: "Player 1",
    seat: 0,
    colour: "red",
    ready: false,
    state: "active",
    rank: null,
    isHost: true,
    ...overrides,
  };
}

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

  it("allows selecting open homes with unused colours and blocks occupied houses", () => {
    const players = [
      makePlayer({ userId: "p1", seat: 0, colour: "yellow", isHost: true }),
      makePlayer({ userId: "p2", seat: 1, colour: "purple", isHost: false }),
    ];
    const { byHouse, usedColours } = buildPreviewHouseDetails(players, 8);

    expect(usedColours.has("yellow")).toBe(true);
    expect(usedColours.has("purple")).toBe(true);

    const occupiedHouses = [...byHouse.values()].filter((d) => d.player !== null);
    const openHouses = [...byHouse.values()].filter((d) => d.player === null);

    expect(occupiedHouses).toHaveLength(2);
    expect(openHouses).toHaveLength(6);

    for (const detail of occupiedHouses) {
      expect(
        isHouseColourSelectable({
          detail,
          usedColours,
          hasHandler: true,
        }),
      ).toBe(false);
    }

    for (const detail of openHouses) {
      expect(usedColours.has(detail.colour)).toBe(false);
      expect(
        isHouseColourSelectable({
          detail,
          usedColours,
          hasHandler: true,
        }),
      ).toBe(true);
      expect(
        isHouseColourSelectable({
          detail,
          usedColours,
          hasHandler: true,
          disabled: true,
        }),
      ).toBe(false);
      expect(
        isHouseColourSelectable({
          detail,
          usedColours,
          hasHandler: false,
        }),
      ).toBe(false);
    }
  });
});
