import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/supabase/env";
import { getPixelId, sendCapi } from "@/lib/tracking";

/* Admin registers a sale; it is stored and sent to Meta as a Purchase */
export async function POST(req: Request) {
  const sb = await supabaseServer();
  const { data: { user } } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  if (!sb || !user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) return NextResponse.json({ ok: false }, { status: 401 });

  const b = await req.json().catch(() => ({}));
  const value = Number(b.value);
  if (!Number.isFinite(value) || value <= 0) return NextResponse.json({ ok: false, error: "Monto inválido" }, { status: 400 });
  const currency = typeof b.currency === "string" && /^[A-Z]{3}$/.test(b.currency) ? b.currency : "CLP";
  const clientId = typeof b.clientId === "string" && b.clientId ? b.clientId : null;
  const service = typeof b.service === "string" ? b.service.slice(0, 80) : null;

  let client: { email: string | null; phone: string | null; source: string | null } | null = null;
  if (clientId) {
    const { data } = await sb.from("clients").select("email,phone,source").eq("id", clientId).maybeSingle();
    client = data;
  }
  const eventId = crypto.randomUUID();
  const sent = await sendCapi(await getPixelId(), {
    name: "Purchase", eventId, value, currency, contentName: service ?? undefined, actionSource: "chat",
    email: client?.email, phone: client?.phone,
  });
  const src = (client?.source || "").toLowerCase();
  const { error } = await sb.from("track_events").insert({
    event: "Purchase", event_id: eventId, button: service, value, currency, client_id: clientId, sent_to_meta: sent,
    source: src || null, from_meta: src.includes("instagram") || src.includes("facebook") || src.includes("meta"),
  });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  revalidatePath("/admin/marketing");
  return NextResponse.json({ ok: true, sentToMeta: sent });
}
