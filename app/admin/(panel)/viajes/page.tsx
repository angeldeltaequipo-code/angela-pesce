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
        <div><h1>JIFU Viajes</h1><p className="muted">Tus accesos al portal de viajes JIFU, a quién se los entregaste y tus comisiones o créditos de viaje.</p></div>
        <a className="out sm" href="https://shop.jifu.com/angelapesce" target="_blank" rel="noopener">Abrir mi tienda JIFU ↗</a>
      </div>
      <TravelBoard accounts={(a.data ?? []) as Account[]} commissions={(c.data ?? []) as Commission[]} />
    </div>
  );
}
