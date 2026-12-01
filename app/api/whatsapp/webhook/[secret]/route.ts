import { NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabase/server";
import { after } from "next/server";
import { normalize } from "@/lib/whatsapp";
import { runBot } from "@/lib/funnel";

export const dynamic = "force-dynamic";

/* 360dialog sends every incoming message, echo (sent from the phone app) and status here */
export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const payload = await req.json().catch(() => null);
  const rows = normalize(payload);
  if (rows.length) {
    const { error } = await supabasePublic()!.rpc("wa_ingest", { p_secret: secret, p_rows: rows });
    if (error?.message.includes("forbidden")) return new NextResponse(null, { status: 403 });
    if (error) console.error("wa_ingest:", error.message);
    else after(() => runBot(secret, rows).catch((e) => console.error("bot:", e)));
  }
  return NextResponse.json({ ok: true });
}
export async function GET() {
  return NextResponse.json({ ok: true });
}
