import { NextResponse } from "next/server";
import { timingSafeEqualText } from "@/lib/server/auth";
import { ApiError, jsonError } from "@/lib/server/errors";
import { runTickSweep } from "@/lib/server/expiry";

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.TICK_SECRET;
    if (!expectedSecret) {
      throw new Error("TICK_SECRET is not configured.");
    }

    const providedSecret = request.headers.get("x-tick-secret");
    if (!timingSafeEqualText(providedSecret, expectedSecret)) {
      throw new ApiError(403, "BAD_SEAT_TOKEN", "Invalid tick secret.");
    }

    const summary = await runTickSweep();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return jsonError(err);
  }
}
