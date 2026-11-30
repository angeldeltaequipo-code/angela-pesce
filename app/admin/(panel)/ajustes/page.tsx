import { getAdmin, getSetting } from "@/lib/admin";
import SettingsForm from "@/components/admin/SettingsForm";

export default async function Ajustes() {
  const { sb } = await getAdmin();
  const ics = await getSetting(sb, "ics_url");
  return (
    <div className="dash">
      <div className="dash-head"><div><h1>Ajustes</h1><p className="muted">Conexión con tu Google Calendar.</p></div></div>
      <SettingsForm ics={ics ?? ""} />
    </div>
  );
}
