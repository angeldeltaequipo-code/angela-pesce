import { getAdmin } from "@/lib/admin";
import TeamBoard, { type Member } from "@/components/admin/TeamBoard";

export default async function Equipo() {
  const { sb } = await getAdmin();
  const { data } = await sb.from("team_members").select("*").order("updated_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Equipo</h1><p className="muted">Las personas que se suman a tu equipo, su avance y tus próximos seguimientos.</p></div>
      </div>
      <TeamBoard initial={(data ?? []) as Member[]} />
    </div>
  );
}
