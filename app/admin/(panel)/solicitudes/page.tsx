import { getAdmin } from "@/lib/admin";
import RequestsBoard, { type Req } from "@/components/admin/RequestsBoard";

export default async function Solicitudes() {
  const { sb } = await getAdmin();
  const { data } = await sb.from("change_requests").select("*").order("created_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Cambios y mejoras</h1><p className="muted">Los textos, las preguntas frecuentes y las secciones los cambias tú misma en Mi web (o con tu Claude). Aquí pide a Angel lo demás: fotos, diseño, secciones o funciones nuevas y arreglos.</p></div>
      </div>
      <RequestsBoard initial={(data ?? []) as Req[]} />
    </div>
  );
}
