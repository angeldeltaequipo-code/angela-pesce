import { getAdmin } from "@/lib/admin";
import TravelBoard, { type Account, type Commission } from "@/components/admin/TravelBoard";

export default async function Viajes() {
  const { sb } = await getAdmin();
  const [a, c] = await Promise.all([
    sb.from("travel_accounts").select("*").order("created_at", { ascending: true }),
    sb.from("travel_commissions").select("*").order("received_at", { ascending: false }),
  ]);
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Viajes</h1><p className="muted">Tus cuentas del portal de viajes, a quién se las entregaste y tus comisiones.</p></div>
      </div>
      <TravelBoard accounts={(a.data ?? []) as Account[]} commissions={(c.data ?? []) as Commission[]} />
    </div>
  );
}
