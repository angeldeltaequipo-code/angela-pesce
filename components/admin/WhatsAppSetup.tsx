"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function WhatsAppSetup({ connected }: { connected: boolean }) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [confirm, setConfirm] = useState(false);

  const call = async (body: object) => {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/whatsapp/setup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ t: "err", m: j.error || "No se pudo conectar." });
    setKey("");
    router.refresh();
  };

  if (connected) {
    return confirm ? (
      <div className="row-a"><span className="small">¿Desconectar WhatsApp del panel?</span><button className="out sm" onClick={() => setConfirm(false)}>Cancelar</button><button className="danger" disabled={busy} onClick={() => call({ disconnect: true })}>Desconectar</button></div>
    ) : <button className="out sm" onClick={() => setConfirm(true)}>Desconectar</button>;
  }

  return (
    <section className="card-p">
      <h2>Conectar tu WhatsApp Business</h2>
      <p className="muted">Usamos la API oficial de WhatsApp a través de <b>360dialog</b>, proveedor autorizado por Meta. Sigues usando la app de WhatsApp Business en tu teléfono como siempre, y además ves y respondes tus chats aquí. Cada persona nueva que te escriba se agrega sola a tus Clientes.</p>
      <div className="howto-grid">
        <div>
          <b>1. Crea tu cuenta y conecta tu número</b>
          <ol>
            <li>Entra a <a href="https://hub.360dialog.com" target="_blank" rel="noopener">hub.360dialog.com</a> y crea tu cuenta.</li>
            <li>Elige conectar un número que ya usas en la <b>app de WhatsApp Business</b> (coexistencia).</li>
            <li>Inicia sesión con tu Facebook o Meta Business y <b>escanea el código QR</b> desde la app de WhatsApp Business de tu teléfono.</li>
          </ol>
          <p className="muted small">Requisitos de Meta: el número debe llevar al menos 7 días activo en la app de WhatsApp Business y no estar conectado a la bandeja de Meta Business Suite.</p>
        </div>
        <div>
          <b>2. Pega tu API key aquí</b>
          <ol>
            <li>En 360dialog, abre tu número y genera la <b>API key</b>.</li>
            <li>Cópiala y pégala aquí abajo. Se guarda solo en tu base de datos.</li>
          </ol>
          <div className="row-a">
            <input className="search" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="API key de 360dialog" aria-label="API key de 360dialog" />
            <button className="btn" disabled={busy || !key.trim()} onClick={() => call({ apiKey: key })}>{busy ? "Conectando…" : "Conectar"}</button>
          </div>
          {msg && <p className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</p>}
        </div>
      </div>
      <p className="muted small">Costos: 360dialog cobra una suscripción mensual por número y Meta cobra por las conversaciones que tú inicies con plantillas. Responder a quien te escribe dentro de 24 horas no tiene costo de Meta. Revisa los precios vigentes en 360dialog.</p>
    </section>
  );
}
