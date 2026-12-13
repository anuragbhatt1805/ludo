import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { requireRoomMember, updatePlayerReady } from "@/lib/server/repo";
import { assertSameOrigin, parseJsonBody, readySchema } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, readySchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const { room } = await requireRoomMember(code, user.id, seatToken);
    const snapshot = await updatePlayerReady(room, user.id, body.ready);

    return NextResponse.json({ snapshot });
  } catch (err) {
    return jsonError(err);
  }
}
