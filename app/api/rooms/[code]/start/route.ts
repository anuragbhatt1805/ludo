import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { startRoomGame } from "@/lib/server/game-service";
import { logEvent } from "@/lib/server/logger";
import { requireRoomMember } from "@/lib/server/repo";
import { assertSameOrigin, parseJsonBody, startGameSchema } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, startGameSchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const { room } = await requireRoomMember(code, user.id, seatToken);
    const payload = await startRoomGame(room, user.id, body.houseCount);
    logEvent("info", "game.started", {
      route: "/api/rooms/[code]/start",
      roomId: room.id,
      houseCount: body.houseCount,
      players: payload.room.players.length,
    });

    return NextResponse.json(payload);
  } catch (err) {
    return jsonError(err, { route: "/api/rooms/[code]/start", method: "POST" });
  }
}
