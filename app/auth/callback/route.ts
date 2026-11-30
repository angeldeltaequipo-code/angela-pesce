import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/* Google returns here after sign-in; we swap the code for a session cookie */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const sb = await supabaseServer();
  if (code && sb) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/admin", url.origin));
  }
  return NextResponse.redirect(new URL("/admin/login?error=google", url.origin));
}
