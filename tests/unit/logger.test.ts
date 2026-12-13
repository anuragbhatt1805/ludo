import { describe, expect, it } from "vitest";
import { ApiError, jsonError } from "@/lib/server/errors";
import { createRequestId, sanitizeError } from "@/lib/server/logger";

describe("Server logger and error correlation", () => {
  it("generates short request IDs and attaches them to API errors", async () => {
    const id = createRequestId();
    expect(id).toHaveLength(8);

    const res = jsonError(new ApiError(403, "NOT_HOST", "Only host can start."), {
      route: "/api/rooms/ABCD1234/start",
      method: "POST",
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as {
      error: { code: string; message: string; requestId: string };
    };
    expect(body.error.code).toBe("NOT_HOST");
    expect(body.error.requestId).toHaveLength(8);
  });

  it("sanitizes Postgres-like errors without throwing", () => {
    const clean = sanitizeError({
      message: "function check_rate_limit does not exist",
      code: "42883",
      hint: "Run migration 0003",
    });
    expect(clean.code).toBe("42883");
    expect(clean.message).toContain("check_rate_limit");
  });
});
