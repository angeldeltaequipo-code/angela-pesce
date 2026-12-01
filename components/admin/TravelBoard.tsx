"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Account = { id: string; holder_name: string | null; holder_contact: string | null; status: string; price: number | null; currency: string; activated_at: string | null; expires_at: string | null; notes: string | null; created_at: string };
export type Commission = { id: string; received_at: string; amount: number; currency: string; kind: string; traveler: string | null; notes: string | null };

const money = (n: number, c = "USD") => new Intl.NumberFormat("es-CL", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
const fmt = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "—");
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
const plusYear = (d: string) => { const x = new Date(d + "T12:00:00"); x.setFullYear(x.getFullYear() + 1); return x.toISOString().slice(0, 10); };

export default function TravelBoard({ accounts, commissions }: { accounts: Account[]; commissions: Commission[] }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [acc, setAcc] = useState(accounts);
  const [com, setCom] = useState(commissions);
  const [filter, setFilter] = useState("todas");
  const [edit, setEdit] = useState<Account | null>(null);
  const [bulk, setBulk] = useState("50");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [nc, setNc] = useState({ amount: "", kind: "dinero", traveler: "", received_at: today() });

  const cnt = (s: string) => acc.filter((a) => a.status === s).length;
  const sold = acc.filter((a) => a.status === "vendida").reduce((s, a) => s + Number(a.price || 0), 0);
  const comMoney = com.filter((c) => c.kind === "dinero").reduce((s, c) => s + Number(c.amount), 0);
  const comPts = com.filter((c) => c.kind === "puntos").reduce((s, c) => s + Number(c.amount), 0);
  const soon = acc.filter((a) => a.expires_at && a.status !== "disponible" && (+new Date(a.expires_at) - Date.now()) / 86400000 < 30 && +new Date(a.expires_at) > Date.now() - 86400000);
  const shown = acc.filter((a) => filter === "todas" || a.status === filter);

  const addBulk = async () => {
    const n = Math.min(200, Math.max(1, parseInt(bulk) || 0));
    setBusy(true); setErr("");
    const { data, error } = await sb.from("travel_accounts").insert(Array.from({ length: n }, () => ({ status: "disponible" }))).select();
    setBusy(false);
    if (error) return setErr(error.message);
    setAcc((l) => [...l, ...((data ?? []) as Account[])]);
  };

  const saveAcc = async () => {
    if (!edit) return;
    setBusy(true); setErr("");
    const activated = edit.status !== "disponible" ? edit.activated_at || today() : null;
    const row = {
      holder_name: edit.holder_name || null, holder_contact: edit.holder_contact || null, status: edit.status,
      price: edit.status === "vendida" && edit.price ? Number(edit.price) : null, currency: edit.currency || "USD",
      activated_at: activated, expires_at: activated ? edit.expires_at || plusYear(activated) : null, notes: edit.notes || null,
    };
    const { data, error } = await sb.from("travel_accounts").update(row).eq("id", edit.id).select().single();
    setBusy(false);
    if (error) return setErr(error.message);
    setAcc((l) => l.map((a) => (a.id === edit.id ? (data as Account) : a)));
    setEdit(null);
  };

  const addCom = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(nc.amount.replace(/\./g, "").replace(",", "."));
    if (!amount || amount <= 0) return setErr("Ingresa el monto de la comisión.");
    setBusy(true); setErr("");
    const { data, error } = await sb.from("travel_commissions").insert({ amount, kind: nc.kind, traveler: nc.traveler || null, received_at: nc.received_at }).select().single();
    setBusy(false);
    if (error) return setErr(error.message);
    setCom((l) => [data as Commission, ...l]);
    setNc({ amount: "", kind: nc.kind, traveler: "", received_at: today() });
  };

  return (
    <>
      <div className="kpis">
        <div className="kpi"><span>Accesos disponibles</span><b>{cnt("disponible")}</b><small>de {acc.length} en total</small></div>
        <div className="kpi"><span>Entregadas</span><b>{cnt("vendida") + cnt("regalada")}</b><small>{cnt("vendida")} vendidas · {cnt("regalada")} regaladas</small></div>
        <div className="kpi"><span>Venta de accesos</span><b>{money(sold)}</b><small>total registrado</small></div>
        <div className="kpi"><span>Comisiones</span><b>{money(comMoney)}</b><small>{comPts ? `+ ${comPts.toLocaleString("es-CL")} puntos` : "por viajes y membresías"}</small></div>
      </div>

      {soon.length > 0 && <div className="callout warn"><p><b>{soon.length} {soon.length === 1 ? "cuenta vence" : "cuentas vencen"} en los próximos 30 días.</b> Buen momento para ofrecer la renovación: {soon.slice(0, 4).map((a) => a.holder_name).filter(Boolean).join(", ")}</p></div>}

      <div className="grid-2 wide-left">
        <section className="card-p">
          <div className="card-h"><h2>Accesos al portal</h2>
            <div className="seg">{["todas", "disponible", "vendida", "regalada"].map((s) => <button key={s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
          </div>
          {acc.length === 0 ? (
            <div className="empty-box">
              <h3>Carga tus accesos de JIFU Viajes</h3>
              <p className="muted">Crea los accesos que te entrega JIFU y luego asígnalos a cada persona que quiere probar el portal.</p>
              <div className="row-a"><input className="search" style={{ maxWidth: 120 }} inputMode="numeric" value={bulk} onChange={(e) => setBulk(e.target.value)} aria-label="Cantidad de cuentas" /><button className="btn" disabled={busy} onClick={addBulk}>Crear accesos</button></div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>#</th><th>Titular</th><th>Estado</th><th>Vence</th><th></th></tr></thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id}>
                      <td className="muted">{acc.indexOf(a) + 1}</td>
                      <td>{a.holder_name ? <><b>{a.holder_name}</b>{a.holder_contact && <><br /><span className="muted small">{a.holder_contact}</span></>}</> : <span className="muted">Sin asignar</span>}</td>
                      <td><span className={`pill ${a.status === "disponible" ? "s-cerrado" : a.status === "vendida" ? "s-cliente" : "s-nuevo"}`}>{a.status}{a.status === "vendida" && a.price ? ` · ${money(Number(a.price), a.currency)}` : ""}</span></td>
                      <td className="nowrap small">{fmt(a.expires_at)}</td>
                      <td><button className="link" onClick={() => { setErr(""); setEdit({ ...a }); }}>{a.status === "disponible" ? "Asignar" : "Editar"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {acc.length > 0 && <div className="row-a"><input className="search" style={{ maxWidth: 100 }} inputMode="numeric" value={bulk} onChange={(e) => setBulk(e.target.value)} aria-label="Cantidad" /><button className="out sm" disabled={busy} onClick={addBulk}>+ Agregar accesos</button></div>}
        </section>

        <section className="card-p">
          <h2>Comisiones</h2>
          <form className="form-g" onSubmit={addCom}>
            <label htmlFor="c-a">Monto<input id="c-a" inputMode="decimal" placeholder="Ej. 25" value={nc.amount} onChange={(e) => setNc({ ...nc, amount: e.target.value })} /></label>
            <label htmlFor="c-k">Tipo<select id="c-k" value={nc.kind} onChange={(e) => setNc({ ...nc, kind: e.target.value })}><option value="dinero">Dinero (USD)</option><option value="puntos">Créditos de viaje / puntos</option></select></label>
            <label htmlFor="c-t">Quién viajó<input id="c-t" value={nc.traveler} onChange={(e) => setNc({ ...nc, traveler: e.target.value })} placeholder="Opcional" /></label>
            <label htmlFor="c-d">Fecha<input id="c-d" type="date" value={nc.received_at} onChange={(e) => setNc({ ...nc, received_at: e.target.value })} /></label>
            <div className="full"><button className="btn" disabled={busy}>Registrar comisión</button></div>
          </form>
          {com.length === 0 ? <p className="muted empty-s">Aún no registras comisiones.</p> : (
            <ul className="rank">{com.slice(0, 12).map((c) => <li key={c.id}><span>{c.traveler || "Comisión"}<small className="muted"> · {fmt(c.received_at)}</small></span><b>{c.kind === "puntos" ? `${Number(c.amount).toLocaleString("es-CL")} pts` : money(Number(c.amount), c.currency)}</b></li>)}</ul>
          )}
        </section>
      </div>
      {err && <p className="err">{err}</p>}

      {edit && (
        <div className="drawer-bg" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <div className="drawer" role="dialog" aria-label="Acceso a JIFU Viajes">
            <div className="card-h"><h2>Cuenta #{acc.findIndex((a) => a.id === edit.id) + 1}</h2><button className="x" onClick={() => setEdit(null)} aria-label="Cerrar">×</button></div>
            <div className="form-g">
              <label htmlFor="t-st" className="full">Estado<select id="t-st" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="disponible">Disponible</option><option value="vendida">Vendida</option><option value="regalada">Regalada</option></select></label>
              <label htmlFor="t-n">Titular<input id="t-n" value={edit.holder_name ?? ""} onChange={(e) => setEdit({ ...edit, holder_name: e.target.value })} /></label>
              <label htmlFor="t-c">WhatsApp o correo<input id="t-c" value={edit.holder_contact ?? ""} onChange={(e) => setEdit({ ...edit, holder_contact: e.target.value })} /></label>
              {edit.status === "vendida" && <label htmlFor="t-p">Precio (USD)<input id="t-p" inputMode="decimal" value={edit.price ?? ""} onChange={(e) => setEdit({ ...edit, price: e.target.value as unknown as number })} /></label>}
              {edit.status !== "disponible" && <label htmlFor="t-ac">Activada el<input id="t-ac" type="date" value={edit.activated_at ?? today()} onChange={(e) => setEdit({ ...edit, activated_at: e.target.value, expires_at: plusYear(e.target.value) })} /></label>}
              <label htmlFor="t-no" className="full">Notas<textarea id="t-no" rows={3} value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></label>
            </div>
            <p className="muted small">Por defecto el acceso dura 12 meses desde su activación; puedes cambiar la fecha de vencimiento si tu acceso dura otro plazo (por ejemplo, 4 semanas).</p>
            {err && <p className="err">{err}</p>}
            <div className="row2"><button className="out" onClick={() => setEdit(null)}>Cancelar</button><button className="btn" disabled={busy} onClick={saveAcc}>{busy ? "Guardando…" : "Guardar"}</button></div>
          </div>
        </div>
      )}
    </>
  );
}
