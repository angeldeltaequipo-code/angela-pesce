import { getAdmin } from "@/lib/admin";
import TokenManager from "@/components/admin/TokenManager";

export default async function ClaudePage() {
  const { sb } = await getAdmin();
  const { data } = await sb.from("api_tokens").select("id,name,created_at,last_used_at").order("created_at", { ascending: false });
  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h1>Conectar Claude</h1>
          <p className="muted">Conecta tu Claude a este panel para que vea tu agenda, actualice clientes, marque tus reuniones, escriba borradores del blog y te arme informes.</p>
        </div>
      </div>
      <TokenManager initial={data ?? []} />
      <section className="card-p">
        <h2>Qué le puedes pedir</h2>
        <div className="ideas-grid">
          <div><b>Informes</b><p className="muted">«Hazme un informe de mi semana: reuniones, clientes nuevos y pendientes.»</p></div>
          <div><b>Agenda</b><p className="muted">«¿Qué reuniones tengo mañana y con quién?»</p></div>
          <div><b>Checklist</b><p className="muted">«Marca como realizada la reunión de hoy a las 16:00.»</p></div>
          <div><b>Clientes</b><p className="muted">«Agrega a María Soto de Constructora Sur, llegó por LinkedIn.»</p></div>
          <div><b>Blog</b><p className="muted">«Escribe un borrador sobre cómo empezar a invertir con poco capital.»</p></div>
          <div><b>Seguimiento</b><p className="muted">«¿Qué clientes llevan más de una semana en conversación?»</p></div>
          <div><b>Cambios al sitio</b><p className="muted">«Pídele a Angel que cambie el precio de la mentoría en la web.»</p></div>
          <div><b>Viajes y equipo</b><p className="muted">«¿Qué cuentas de viaje vencen este mes?»</p></div>
          <div><b>Estado de pedidos</b><p className="muted">«¿En qué van mis solicitudes de cambios?»</p></div>
        </div>
      </section>
    </div>
  );
}
