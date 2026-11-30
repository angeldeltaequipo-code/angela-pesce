import { getAdmin, type Client } from "@/lib/admin";
import ClientsBoard from "@/components/admin/ClientsBoard";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ nuevo?: string }> }) {
  const { nuevo } = await searchParams;
  const { sb } = await getAdmin();
  const { data } = await sb.from("clients").select("*").order("updated_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Clientes</h1><p className="muted">Personas y empresas que te escriben, con su estado y tus notas.</p></div>
      </div>
      <ClientsBoard initial={(data ?? []) as Client[]} openNew={nuevo === "1"} />
    </div>
  );
}
