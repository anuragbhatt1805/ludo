import { NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { executeMoveByCode } from "@/lib/server/game-service";
import { assertSameOrigin, moveActionSchema, parseJsonBody } from "@/lib/server/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    assertSameOrigin(request);
    const { code } = await context.params;
    const [user, body] = await Promise.all([
      requireVerifiedUser(),
      parseJsonBody(request, moveActionSchema),
    ]);
    const seatToken = request.headers.get("x-seat-token");
    const payload = await executeMoveByCode(
      code,
      user.id,
      seatToken,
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
