import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { requireRoomMember, updatePlayerColour } from "@/lib/server/repo";
import { assertSameOrigin, colourSchema, parseJsonBody } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, colourSchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const { room } = await requireRoomMember(code, user.id, seatToken);
    const snapshot = await updatePlayerColour(room, user.id, body.colour);

    return NextResponse.json({ snapshot });
  } catch (err) {
    return jsonError(err);
  }
}
