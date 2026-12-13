import { describe, expect, it } from "vitest";
import { formatAdsTxtLine, isValidAdSenseClient } from "@/lib/ads";

describe("AdSense configuration helpers", () => {
  it("validates publisher client IDs cleanly", () => {
    expect(isValidAdSenseClient("ca-pub-1234567890123456")).toBe(true);
    expect(isValidAdSenseClient("")).toBe(false);
    expect(isValidAdSenseClient("pub-1234567890123456")).toBe(false);
    expect(isValidAdSenseClient("ca-pub-abc")).toBe(false);
  });

  it("formats ads.txt record from ca-pub or pub client IDs", () => {
    expect(formatAdsTxtLine("ca-pub-1234567890123456")).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
    );
    expect(formatAdsTxtLine("pub-1234567890123456")).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
    );
    expect(formatAdsTxtLine(undefined)).toBeNull();
    expect(formatAdsTxtLine("invalid")).toBeNull();
  });
});
