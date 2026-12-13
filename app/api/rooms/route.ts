import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { logEvent } from "@/lib/server/logger";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { createRoom } from "@/lib/server/repo";
import { assertSameOrigin, createRoomSchema, parseJsonBody } from "@/lib/server/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    await enforceRateLimit("create_room", user.id);
    const body = await parseJsonBody(request, createRoomSchema);
    const created = await createRoom(user.id, body.displayName);
    logEvent("info", "room.created", {
      route: "/api/rooms",
      userId: user.id,
      roomId: created.snapshot.roomId,
      inviteCode: created.inviteCode,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return jsonError(err, { route: "/api/rooms", method: "POST" });
  }
}
