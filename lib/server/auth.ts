import crypto from "node:crypto";
import { ApiError } from "./errors";
import { createServerSupabaseClient } from "./supabase";

export interface VerifiedUser {
  id: string;
  isAnonymous: boolean;
  email: string | null;
}

export async function requireVerifiedUser(): Promise<VerifiedUser> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    throw new ApiError(401, "NOT_SIGNED_IN", "Please sign in or continue as guest.");
  }

  const claims = data.claims;
  return {
    id: claims.sub,
    isAnonymous: Boolean(claims.is_anonymous),
    email: typeof claims.email === "string" ? claims.email : null,
  };
}

export function generateSeatToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, hash: hashSeatToken(token) };
}

export function hashSeatToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function verifySeatToken(token: string | null, expectedHash: string): boolean {
  if (!token) {
    return false;
  }
  const actualBuf = Buffer.from(hashSeatToken(token), "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function timingSafeEqualText(a: string | null, b: string): boolean {
  if (!a) {
    return false;
  }
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
