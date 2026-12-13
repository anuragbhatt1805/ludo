import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { getGamePayloadSince } from "@/lib/server/game-service";
import { getRoomSnapshot, requireRoomMember } from "@/lib/server/repo";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    const seatToken = request.headers.get("x-seat-token");
    const { room, player } = await requireRoomMember(code, user.id, seatToken);
    const role: "player" | "viewer" =
      player.state === "removed" ? "viewer" : "player";

    if (room.status === "lobby") {
      const snapshot = await getRoomSnapshot(room.id, user.id, role);
      return NextResponse.json({ snapshot, game: null });
    }

    const url = new URL(request.url);
    const rawAfter = Number(url.searchParams.get("afterVersion") ?? "0");
    const afterVersion =
      Number.isFinite(rawAfter) && rawAfter >= 0 ? Math.floor(rawAfter) : 0;

    const game = await getGamePayloadSince(
      room.id,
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
