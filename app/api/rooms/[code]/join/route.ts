import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { joinRoom } from "@/lib/server/repo";
import { assertSameOrigin, joinRoomSchema, parseJsonBody } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    const body = await parseJsonBody(request, joinRoomSchema);
    const joined = await joinRoom(code, user.id, user.isAnonymous, body.displayName);

    return NextResponse.json(joined);
  } catch (err) {
    return jsonError(err);
  }
}
