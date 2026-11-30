"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

const OPTS = [
  { v: "realizada", label: "Se hizo", cls: "ok" },
  { v: "no asistió", label: "No asistió", cls: "bad" },
  { v: "reagendada", label: "Reagendada", cls: "warn" },
];

export default function MeetingCheck({ uid, title, start, attendee, status: initial, compact = false }: {
  uid: string; title: string; start: string; attendee: string | null; status: string; compact?: boolean;
}) {
  const [status, setStatus] = useState(initial);
  const [err, setErr] = useState("");
  const set = async (v: string) => {
    const next = status === v ? "pendiente" : v;
    const prev = status;
    setStatus(next);
    setErr("");
    const { error } = await supabaseBrowser()
      .from("meetings")
      .upsert({ event_uid: uid, title, starts_at: start, attendee, status: next }, { onConflict: "event_uid" });
    if (error) { setStatus(prev); setErr("No se pudo guardar"); }
  };
  return (
    <div className={compact ? "mchk compact" : "mchk"}>
      {OPTS.map((o) => (
        <button key={o.v} type="button" className={`chk ${o.cls} ${status === o.v ? "on" : ""}`} aria-pressed={status === o.v} onClick={() => set(o.v)}>
          {status === o.v && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>}
          {o.label}
        </button>
      ))}
      {err && <span className="err small">{err}</span>}
    </div>
  );
}
