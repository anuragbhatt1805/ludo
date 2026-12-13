import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { performMoveAction } from "@/lib/server/game-service";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { requireRoomMember } from "@/lib/server/repo";
import { assertSameOrigin, moveActionSchema, parseJsonBody } from "@/lib/server/validation";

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
    await enforceRateLimit("action", `${room.id}:${player.seat}`);
    const body = await parseJsonBody(request, moveActionSchema);
    const payload = await performMoveAction(
      room,
      player,
      body.actionId,
      body.version,
      {
        tokenIds: body.tokenIds,
        number: body.number,
        mode: body.mode,
      },
    );

    return NextResponse.json(payload);
  } catch (err) {
    return jsonError(err, { route: "/api/rooms/[code]/move", method: "POST" });
  }
}
