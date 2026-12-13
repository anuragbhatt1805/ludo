import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { getGamePayloadSinceFromLoaded } from "@/lib/server/game-service";
import { getRoomSnapshotFromLoaded, requireRoomMember } from "@/lib/server/repo";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    const seatToken = request.headers.get("x-seat-token");
    const { room, player, players } = await requireRoomMember(
      code,
      user.id,
      seatToken,
    );
    const role: "player" | "viewer" =
      player.state === "removed" ? "viewer" : "player";

    if (room.status === "lobby") {
      const snapshot = await getRoomSnapshotFromLoaded(
        room,
        players,
        user.id,
        role,
      );
      return NextResponse.json({ snapshot, game: null });
    }

    const url = new URL(request.url);
    const rawAfter = Number(url.searchParams.get("afterVersion") ?? "0");
    const afterVersion =
      Number.isFinite(rawAfter) && rawAfter >= 0 ? Math.floor(rawAfter) : 0;

    const game = await getGamePayloadSinceFromLoaded(
      room,
      players,
      user.id,
      role,
      afterVersion,
    );

    return NextResponse.json({
      snapshot: game.room,
      game,
    });
  } catch (err) {
    return jsonError(err);
  }
}
