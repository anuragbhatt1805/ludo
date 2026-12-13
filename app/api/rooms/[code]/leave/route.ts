import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { leaveActiveGame } from "@/lib/server/game-service";
import { leaveLobbyRoom, requireRoomMember } from "@/lib/server/repo";
import { assertSameOrigin } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    const seatToken = request.headers.get("x-seat-token");
    const { room, player } = await requireRoomMember(code, user.id, seatToken);

    if (room.status === "lobby") {
      await leaveLobbyRoom(room, user.id);
    } else if (room.status === "playing") {
      await leaveActiveGame(room, player);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
