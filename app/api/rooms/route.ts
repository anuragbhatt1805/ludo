import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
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

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
