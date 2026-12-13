import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/server/supabase";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const errorDesc = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (errorDesc) {
    const target = new URL(next, url.origin);
    target.searchParams.set("auth_error", errorDesc);
    return NextResponse.redirect(target);
  }

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const target = new URL(next, url.origin);
      target.searchParams.set("auth_error", error.message);
      return NextResponse.redirect(target);
    }
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
