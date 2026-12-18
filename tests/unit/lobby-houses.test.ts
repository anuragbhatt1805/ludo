import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/server/errors";
import {
  type RoomPlayerRow,
  type RoomRow,
  updateRoomHouseCount,
} from "@/lib/server/repo";
import { houseCountSchema } from "@/lib/server/validation";

function makeRoom(overrides: Partial<RoomRow> = {}): RoomRow {
  return {
    id: "room-1",
    invite_code: "ABCD2345",
    host_id: "host-1",
    house_count: 4,
    status: "lobby",
    lobby_version: 1,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

function makePlayers(count: number): RoomPlayerRow[] {
  const colours = [
    "red",
    "green",
    "yellow",
    "blue",
    "orange",
    "purple",
    "pink",
    "teal",
  ] as const;
  return Array.from({ length: count }, (_, idx) => ({
    room_id: "room-1",
    user_id: idx === 0 ? "host-1" : `guest-${idx}`,
    seat: idx,
    colour: colours[idx % colours.length] ?? "red",
    ready: false,
    miss_count: 0,
    state: "active",
    rank: null,
    seat_token_hash: "hash",
    stream_id: null,
    joined_at: new Date().toISOString(),
  }));
}

describe("Lobby houseCount validation and guards", () => {
  it("accepts integer house counts between 4 and 8 and rejects out-of-range values", () => {
    for (const valid of [4, 5, 6, 7, 8]) {
      expect(houseCountSchema.safeParse({ houseCount: valid }).success).toBe(true);
    }
    for (const invalid of [3, 9, 4.5, -1]) {
      expect(houseCountSchema.safeParse({ houseCount: invalid }).success).toBe(false);
    }
  });

  it("rejects houseCount updates once the game has left the lobby", async () => {
    const err = await updateRoomHouseCount(
      makeRoom({ status: "playing" }),
      "host-1",
      6,
      makePlayers(2),
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe("ALREADY_STARTED");
    expect((err as ApiError).status).toBe(409);
  });

  it("rejects houseCount updates from non-host players", async () => {
    const err = await updateRoomHouseCount(
      makeRoom(),
      "guest-1",
      8,
      makePlayers(2),
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe("NOT_HOST");
    expect((err as ApiError).status).toBe(403);
  });

  it("rejects house counts smaller than the current player count or above 8", async () => {
    const tooSmall = await updateRoomHouseCount(
      makeRoom({ house_count: 6 }),
      "host-1",
      5,
      makePlayers(6),
    ).catch((e) => e);
    expect(tooSmall).toBeInstanceOf(ApiError);
    expect((tooSmall as ApiError).code).toBe("ILLEGAL_MOVE");
    expect((tooSmall as ApiError).status).toBe(422);

    const tooLarge = await updateRoomHouseCount(
      makeRoom(),
      "host-1",
      9,
      makePlayers(2),
    ).catch((e) => e);
    expect(tooLarge).toBeInstanceOf(ApiError);
    expect((tooLarge as ApiError).code).toBe("ILLEGAL_MOVE");
    expect((tooLarge as ApiError).status).toBe(422);
  });
});
