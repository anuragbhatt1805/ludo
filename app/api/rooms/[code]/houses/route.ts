import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { requireRoomMember, updateRoomHouseCount } from "@/lib/server/repo";
import {
  assertSameOrigin,
  houseCountSchema,
  parseJsonBody,
} from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, houseCountSchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const { room, players } = await requireRoomMember(code, user.id, seatToken);
    const snapshot = await updateRoomHouseCount(
      room,
      user.id,
      body.houseCount,
      players,
    );

    return NextResponse.json({ snapshot });
  } catch (err) {
    return jsonError(err);
  }
}
