import { ApiError } from "./errors";
import { createAdminSupabaseClient } from "./supabase";

export type RateLimitKind = "create_room" | "join" | "action" | "stream";

const LIMITS: Record<RateLimitKind, { windowSeconds: number; maxHits: number }> = {
  create_room: { windowSeconds: 600, maxHits: 5 },
  join: { windowSeconds: 60, maxHits: 10 },
  action: { windowSeconds: 1, maxHits: 5 },
  stream: { windowSeconds: 60, maxHits: 20 },
};

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]!.trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function enforceRateLimit(
  kind: RateLimitKind,
  identifier: string,
): Promise<void> {
  const rule = LIMITS[kind];
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: `${kind}:${identifier}`,
    p_window_seconds: rule.windowSeconds,
    p_max_hits: rule.maxHits,
  });

  if (error) {
    throw error;
  }
  if (data === false) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many requests; please wait a moment and try again.",
    );
  }
}
