"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function MarketingSettings({ pixel, capi }: { pixel: string; capi: boolean }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const router = useRouter();
  const [val, setVal] = useState(pixel);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const save = async () => {
    const v = val.trim();
    if (v && !/^\d{6,20}$/.test(v)) return setMsg({ t: "err", m: "El ID del Pixel son solo números (ej. 123456789012345)." });
    setBusy(true);
    const { error } = await sb.from("settings").upsert({ key: "meta_pixel_id", value: v || null });
    setBusy(false);
    if (error) return setMsg({ t: "err", m: error.message });
    setMsg({ t: "ok", m: v ? "Pixel conectado. Se activa en tu sitio en aproximadamente 1 minuto." : "Pixel desconectado." });
    router.refresh();
  };

  return (
    <section className="card-p">
      <h2>Conectar Pixel de Meta</h2>
      <div className="howto-grid">
        <div>
          <b>1. Pixel (navegador)</b>
          <ol>
            <li>Entra a <a href="https://business.facebook.com/events_manager2" target="_blank" rel="noopener">Administrador de eventos de Meta</a>.</li>
            <li>Elige tu Pixel (o crea uno en <i>Conectar orígenes de datos → Web</i>).</li>
            <li>Copia el <b>Identificador</b> (solo números) y pégalo aquí.</li>
          </ol>
          <div className="row-a">
            <input className="search" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} placeholder="ID del Pixel, ej. 123456789012345" aria-label="ID del Pixel" />
            <button className="btn" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</button>
          </div>
          {msg && <p className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</p>}
        </div>
        <div>
          <b>2. API de conversiones (recomendado)</b>
          <p className="small">Estado: <span className={`pill ${capi ? "s-cliente" : "s-cerrado"}`}>{capi ? "Activa" : "No activada"}</span></p>
          <p className="muted small">Envía cada lead y venta directo desde el servidor, aunque el visitante use bloqueador de anuncios o iPhone. Así Meta mide mejor y tus anuncios se optimizan.</p>
          {!capi && <p className="muted small">Para activarla, pídele a Angel que agregue el token de acceso de la API de conversiones (Administrador de eventos → Configuración → <i>Generar token de acceso</i>) en el hosting del sitio. Por seguridad, ese token no se pega en el panel.</p>}
        </div>
      </div>
      <p className="muted small">Qué se mide: <b>PageView</b> en cada página, <b>Lead</b> en cada clic a WhatsApp (con el nombre del botón) y <b>Purchase</b> cuando registras una venta. En tus anuncios, optimiza la campaña por el evento <b>Lead</b>.</p>
    </section>
  );
}
