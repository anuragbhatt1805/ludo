import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { executeRollByCode } from "@/lib/server/game-service";
import { assertSameOrigin, parseJsonBody, rollActionSchema } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, rollActionSchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const payload = await executeRollByCode(
      code,
      user.id,
      seatToken,
      body.actionId,
      body.version,
    );

    return NextResponse.json(payload);
  } catch (err) {
    return jsonError(err, { route: "/api/rooms/[code]/roll", method: "POST" });
  }
}
