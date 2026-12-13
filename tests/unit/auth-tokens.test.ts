import { describe, expect, it } from "vitest";
import {
  generateSeatToken,
  hashSeatToken,
  timingSafeEqualText,
  verifySeatToken,
} from "@/lib/server/auth";

describe("Auth token helpers", () => {
  it("generates random 32-byte seat tokens and verifies against SHA-256 hash", () => {
    const first = generateSeatToken();
    const second = generateSeatToken();

    expect(first.token).not.toBe(second.token);
    expect(first.hash).toBe(hashSeatToken(first.token));
    expect(verifySeatToken(first.token, first.hash)).toBe(true);
    expect(verifySeatToken(second.token, first.hash)).toBe(false);
    expect(verifySeatToken(null, first.hash)).toBe(false);
  });

  it("performs constant-time text comparison", () => {
    expect(timingSafeEqualText("secret-123", "secret-123")).toBe(true);
    expect(timingSafeEqualText("secret-123", "secret-124")).toBe(false);
    expect(timingSafeEqualText("short", "much-longer")).toBe(false);
    expect(timingSafeEqualText(null, "secret")).toBe(false);
  });
});
