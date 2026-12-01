/* 360dialog (WhatsApp Cloud API) helpers */
export const D360 = "https://waba-v2.360dialog.io";

export type Row = { kind: "msg"; id: string; wa_id: string; name?: string; direction: "in" | "out"; via: string; type: string; body: string; ts: string; reply_id?: string; media_url?: string } | { kind: "status"; id: string; status: string };

function textOf(m: Record<string, any>): string {
  switch (m.type) {
    case "text": return m.text?.body ?? "";
    case "button": return m.button?.text ?? "[botón]";
    case "interactive": return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "[respuesta]";
    case "image": return m.image?.caption ? `📷 ${m.image.caption}` : "📷 Foto";
    case "video": return m.video?.caption ? `🎥 ${m.video.caption}` : "🎥 Video";
    case "audio": return "🎤 Audio";
    case "document": return `📄 ${m.document?.filename ?? "Documento"}`;
    case "sticker": return "Sticker";
    case "location": return "📍 Ubicación";
    case "contacts": return "👤 Contacto";
    case "reaction": return `Reaccionó ${m.reaction?.emoji ?? ""}`;
    default: return `[${m.type ?? "mensaje"}]`;
  }
}

/* Turns a Cloud API webhook payload into flat rows for the database */
export function normalize(payload: any): Row[] {
  const rows: Row[] = [];
  for (const entry of payload?.entry ?? []) {
    for (const ch of entry?.changes ?? []) {
      const v = ch?.value ?? {};
      const names = new Map<string, string>((v.contacts ?? []).map((c: any) => [String(c.wa_id), c.profile?.name ?? ""]));
      for (const m of v.messages ?? []) {
        rows.push({ kind: "msg", id: m.id, wa_id: String(m.from), name: names.get(String(m.from)), direction: "in", via: "api", type: m.type, body: textOf(m), ts: new Date(Number(m.timestamp) * 1000).toISOString(), reply_id: m.interactive?.list_reply?.id ?? m.interactive?.button_reply?.id ?? m.button?.payload });
      }
      for (const m of v.message_echoes ?? []) {
        rows.push({ kind: "msg", id: m.id, wa_id: String(m.to), direction: "out", via: "app", type: m.type, body: textOf(m), ts: new Date(Number(m.timestamp) * 1000).toISOString() });
      }
      for (const s of v.statuses ?? []) rows.push({ kind: "status", id: s.id, status: s.status });
    }
  }
  return rows;
}
