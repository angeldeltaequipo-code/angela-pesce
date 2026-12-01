import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/supabase/env";
import { D360 } from "@/lib/whatsapp";

/* Sends a text from the panel through the API; it also shows up in the phone app */
export async function POST(req: Request) {
  const sb = await supabaseServer();
  const { data: { user } } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  if (!sb || !user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) return NextResponse.json({ ok: false }, { status: 401 });
  const { to, text } = await req.json().catch(() => ({}));
  const wa = String(to ?? "").replace(/\D/g, "");
  const body = typeof text === "string" ? text.trim().slice(0, 4000) : "";
  if (!wa || !body) return NextResponse.json({ ok: false, error: "Falta el destinatario o el mensaje." }, { status: 400 });
  const { data: k } = await sb.from("settings").select("value").eq("key", "wa_api_key").maybeSingle();
  if (!k?.value) return NextResponse.json({ ok: false, error: "WhatsApp no está conectado." }, { status: 400 });

  const r = await fetch(`${D360}/messages`, {
    method: "POST", headers: { "D360-API-KEY": k.value, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: wa, type: "text", text: { body } }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = j?.error?.code ?? j?.errors?.[0]?.code;
    const msg = code === 131047 || /24 hours|re-engagement/i.test(JSON.stringify(j))
      ? "Pasaron más de 24 h desde su último mensaje: WhatsApp solo permite responder desde la app de tu teléfono o con una plantilla aprobada."
      : j?.error?.message || "No se pudo enviar.";
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
  const id = j?.messages?.[0]?.id ?? null;
  const now = new Date().toISOString();
  await sb.from("wa_messages").insert({ wa_message_id: id, wa_id: wa, direction: "out", via: "panel", type: "text", body, status: "sent", created_at: now });
  await sb.from("wa_contacts").update({ last_message_at: now, last_preview: body.slice(0, 140), unread: 0, bot_state: "humano" }).eq("wa_id", wa);
  return NextResponse.json({ ok: true, id });
}
