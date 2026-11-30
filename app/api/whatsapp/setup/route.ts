import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/supabase/env";
import { D360 } from "@/lib/whatsapp";

async function admin() {
  const sb = await supabaseServer();
  const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  return sb && data.user?.email && ADMIN_EMAILS.includes(data.user.email.toLowerCase()) ? sb : null;
}

/* Saves the 360dialog API key (pasted by Angela) and registers this site's webhook */
export async function POST(req: Request) {
  const sb = await admin();
  if (!sb) return NextResponse.json({ ok: false }, { status: 401 });
  const { apiKey, disconnect } = await req.json().catch(() => ({}));
  if (disconnect) {
    await sb.from("settings").delete().in("key", ["wa_api_key", "wa_webhook_secret", "wa_phone"]);
    return NextResponse.json({ ok: true });
  }
  if (typeof apiKey !== "string" || apiKey.trim().length < 10) return NextResponse.json({ ok: false, error: "Pega la API key de 360dialog." }, { status: 400 });
  const key = apiKey.trim();
  const secret = randomBytes(24).toString("hex");
  const origin = new URL(req.url).origin;
  const hook = `${origin}/api/whatsapp/webhook/${secret}`;
  const r = await fetch(`${D360}/v1/configs/webhook`, {
    method: "POST", headers: { "D360-API-KEY": key, "content-type": "application/json" }, body: JSON.stringify({ url: hook }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => "");
    return NextResponse.json({ ok: false, error: r.status === 401 ? "La API key no es válida." : `360dialog respondió ${r.status}. ${t.slice(0, 160)}` }, { status: 400 });
  }
  let phone: string | null = null;
  try {
    const p = await fetch(`${D360}/v1/configs/phone_number`, { headers: { "D360-API-KEY": key } });
    if (p.ok) { const j = await p.json(); phone = j.phone_number ?? j.display_phone_number ?? null; }
  } catch { /* optional */ }
  const { error } = await sb.from("settings").upsert([
    { key: "wa_api_key", value: key }, { key: "wa_webhook_secret", value: secret }, { key: "wa_phone", value: phone },
  ]);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, phone });
}
