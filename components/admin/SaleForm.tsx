"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const SERVICES = ["Sesión inicial", "Mentoría 1:1", "Taller para empresa", "Charla", "Otro"];

export default function SaleForm({ clients }: { clients: { id: string; name: string; company: string | null }[] }) {
  const router = useRouter();
  const [clientId, setClientId] = useState("");
  const [service, setService] = useState(SERVICES[0]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(value.replace(/\./g, "").replace(",", "."));
    if (!v || v <= 0) return setMsg({ t: "err", m: "Ingresa el monto de la venta." });
    setBusy(true); setMsg(null);
    const r = await fetch("/api/track/purchase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId, service, value: v, currency: "CLP" }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ t: "err", m: j.error || "No se pudo registrar." });
    setMsg({ t: "ok", m: j.sentToMeta ? "Venta registrada y enviada a Meta." : "Venta registrada." });
    setValue("");
    router.refresh();
  };

  return (
    <form className="form-g" onSubmit={save}>
      <label htmlFor="s-cl">Cliente<select id="s-cl" value={clientId} onChange={(e) => setClientId(e.target.value)}>
        <option value="">Sin cliente asociado</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
      </select></label>
      <label htmlFor="s-sv">Servicio<select id="s-sv" value={service} onChange={(e) => setService(e.target.value)}>{SERVICES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label htmlFor="s-v" className="full">Monto (CLP)<input id="s-v" inputMode="numeric" placeholder="Ej. 80000" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <div className="full row-a"><button className="btn" disabled={busy}>{busy ? "Guardando…" : "Registrar venta"}</button>{msg && <span className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</span>}</div>
    </form>
  );
}
