import { getAdmin, getSetting } from "@/lib/admin";
import WhatsAppInbox, { type Contact } from "@/components/admin/WhatsAppInbox";
import WhatsAppSetup from "@/components/admin/WhatsAppSetup";

export default async function WhatsApp() {
  const { sb } = await getAdmin();
  const [key, phone, cal] = await Promise.all([getSetting(sb, "wa_api_key"), getSetting(sb, "wa_phone"), getSetting(sb, "calendar_url")]);
  const connected = Boolean(key);
  const { data } = connected
    ? await sb.from("wa_contacts").select("*").order("last_message_at", { ascending: false, nullsFirst: false }).limit(300)
    : { data: [] };
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>WhatsApp</h1><p className="muted">{connected ? `Tus conversaciones de WhatsApp${phone ? ` (${phone})` : ""}, sincronizadas con tu teléfono.` : "Conecta tu WhatsApp Business para ver y responder tus chats desde el panel."}</p></div>
        {connected && <WhatsAppSetup connected />}
      </div>
      {connected ? <WhatsAppInbox initial={(data ?? []) as Contact[]} calendarUrl={cal} /> : <WhatsAppSetup connected={false} />}
    </div>
  );
}
