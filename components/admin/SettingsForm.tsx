"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function SettingsForm({ ics }: { ics: string }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const router = useRouter();
  const [val, setVal] = useState(ics);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const v = val.trim();
    if (v && !/^https:\/\/calendar\.google\.com\/calendar\/ical\/.+\.ics$/.test(v))
      return setMsg({ t: "err", m: "Ese no parece el enlace iCal de Google Calendar. Debe empezar con https://calendar.google.com/calendar/ical/ y terminar en .ics" });
    setBusy(true);
    const { error } = await sb.from("settings").upsert({ key: "ics_url", value: v || null });
    setBusy(false);
    if (error) return setMsg({ t: "err", m: error.message });
    setMsg({ t: "ok", m: v ? "Calendario conectado. Tus citas ya aparecen en el Resumen y la Agenda." : "Calendario desconectado." });
    router.refresh();
  };

  return (
    <section className="card-p">
      <h2>Google Calendar</h2>
      <ol className="steps-ol">
        <li>Abre <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noopener">la configuración de Google Calendar</a> en el computador.</li>
        <li>A la izquierda, en <b>Configuración de mis calendarios</b>, elige tu calendario (el de tu nombre).</li>
        <li>Baja hasta <b>Integrar el calendario</b> y copia la <b>Dirección secreta en formato iCal</b>.</li>
        <li>Pégala aquí y guarda.</li>
      </ol>
      <label htmlFor="ics" className="lbl">Dirección secreta iCal</label>
      <div className="row-a">
        <input id="ics" className="search" type="url" value={val} onChange={(e) => setVal(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" />
        <button className="btn" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</button>
      </div>
      <p className="muted small">Este enlace es privado: permite leer tu calendario. Solo se guarda en tu base de datos y solo tú puedes verlo. Si alguna vez lo compartes por error, en Google Calendar puedes restablecerlo.</p>
      {msg && <p className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</p>}
    </section>
  );
}
