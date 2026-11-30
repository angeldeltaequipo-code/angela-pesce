import { NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabase/server";
import { getPixelId, sendCapi, classifySource } from "@/lib/tracking";

/* Public endpoint: the site reports WhatsApp clicks (leads) here */
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const s = (k: string, max = 200) => (typeof b[k] === "string" ? (b[k] as string).slice(0, max) : null);
  const event = s("event") === "Contact" ? "Contact" : "Lead";
  const eventId = s("eventId", 80) || crypto.randomUUID();
  const fbclid = Boolean(s("fbclid"));
  const source = classifySource({ utm_source: s("utm_source"), fbclid, referrer: s("referrer", 300) });
  const fromMeta = source === "facebook" || source === "instagram";

  const pixel = await getPixelId();
  const sent = await sendCapi(pixel, {
    name: event, eventId, url: s("url", 500) ?? undefined, contentName: s("button") ?? undefined,
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null,
    ua: req.headers.get("user-agent"), fbc: s("fbc"), fbp: s("fbp"),
  });

  const sb = supabasePublic();
  await sb?.from("track_events").insert({
    event, event_id: eventId, button: s("button", 60), page: s("page", 120), source, from_meta: fromMeta,
    utm_source: s("utm_source", 80), utm_medium: s("utm_medium", 80), utm_campaign: s("utm_campaign", 120), sent_to_meta: sent,
  });
  return NextResponse.json({ ok: true });
}
