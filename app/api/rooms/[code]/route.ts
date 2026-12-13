import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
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
    const role = player.state === "removed" ? "viewer" : "player";
    const snapshot = await getRoomSnapshot(room.id, user.id, role);

    return NextResponse.json({ snapshot });
  } catch (err) {
    return jsonError(err);
  }
}
