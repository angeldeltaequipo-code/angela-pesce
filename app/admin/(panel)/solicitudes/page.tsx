import { getAdmin } from "@/lib/admin";
import RequestsBoard, { type Req } from "@/components/admin/RequestsBoard";

export default async function Solicitudes() {
  const { sb } = await getAdmin();
  const { data } = await sb.from("change_requests").select("*").order("created_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Cambios y mejoras</h1><p className="muted">Pide cambios para tu sitio o tu panel. Llegan a Angel y aquí ves en qué va cada uno. También puedes pedirlos desde tu Claude.</p></div>
      </div>
      <RequestsBoard initial={(data ?? []) as Req[]} />
    </div>
  );
}
