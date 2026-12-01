import { getAdmin } from "@/lib/admin";
import TeamBoard, { type Member } from "@/components/admin/TeamBoard";

export default async function Equipo() {
  const { sb } = await getAdmin();
  const { data } = await sb.from("team_members").select("*").order("updated_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Comunidad JIFU</h1><p className="muted">Miembros que disfrutan los beneficios y socios que comparten JIFU contigo: qué les interesa, su avance y tus próximos seguimientos.</p></div>
        <a className="out sm" href="https://shop.jifu.com/angelapesce" target="_blank" rel="noopener">Abrir mi tienda JIFU ↗</a>
      </div>
      <TeamBoard initial={(data ?? []) as Member[]} />
    </div>
  );
}
