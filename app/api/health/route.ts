import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    secretKey: Boolean(process.env.SUPABASE_SECRET_KEY),
    tickSecret: Boolean(process.env.TICK_SECRET),
    axiomConfigured: Boolean(process.env.AXIOM_TOKEN && process.env.AXIOM_DATASET),
    dbConnected: false,
    rateLimitRpcReady: false,
  };

  if (checks.supabaseUrl && checks.secretKey) {
    try {
      const admin = createAdminSupabaseClient();
      const { error: hbErr } = await admin
        .from("system_heartbeat")
        .select("id")
        .limit(1);
      checks.dbConnected = !hbErr;

      const { error: rlErr } = await admin.rpc("check_rate_limit", {
        p_key: "healthcheck",
        p_window_seconds: 60,
        p_max_hits: 10000,
      });
      checks.rateLimitRpcReady = !rlErr;
    } catch {
      checks.dbConnected = false;
    }
  }

  const healthy =
    checks.supabaseUrl &&
    checks.publishableKey &&
    checks.secretKey &&
    checks.dbConnected &&
    checks.rateLimitRpcReady;

  return NextResponse.json({ ok: healthy, checks }, { status: healthy ? 200 : 503 });
}
