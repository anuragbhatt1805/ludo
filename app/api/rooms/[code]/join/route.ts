import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { logEvent } from "@/lib/server/logger";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { joinRoom } from "@/lib/server/repo";
import { assertSameOrigin, joinRoomSchema, parseJsonBody } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit("join", getClientIp(request));
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    const body = await parseJsonBody(request, joinRoomSchema);
    const joined = await joinRoom(code, user.id, user.isAnonymous, body.displayName);
    logEvent("info", "room.joined", {
      route: "/api/rooms/[code]/join",
      userId: user.id,
      roomId: joined.snapshot.roomId,
      role: joined.role,
    });

    return NextResponse.json(joined);
  } catch (err) {
    return jsonError(err, { route: "/api/rooms/[code]/join", method: "POST" });
  }
}
