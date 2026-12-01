"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/* Record (iPhone/Safari records m4a, which WhatsApp accepts) or upload an audio file */
const OK_TYPES = ["audio/mp4", "audio/mpeg", "audio/ogg", "audio/aac", "audio/amr", "audio/x-m4a", "audio/m4a"];

export default function AudioSlot({ value, onChange, script }: { value: string | null; onChange: (url: string | null) => void; script: string }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showScript, setShowScript] = useState(false);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const upload = async (blob: Blob, ext: string) => {
    setBusy(true); setErr("");
    const path = `embudo/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await sb.storage.from("audios").upload(path, blob, { contentType: blob.type || `audio/${ext}`, cacheControl: "31536000" });
    setBusy(false);
    if (error) return setErr("No se pudo subir: " + error.message);
    onChange(sb.storage.from("audios").getPublicUrl(path).data.publicUrl);
  };

  const start = async () => {
    setErr("");
    const type = ["audio/mp4", "audio/ogg;codecs=opus", "audio/mpeg"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
    if (!type) return setErr("Este navegador no graba en un formato compatible con WhatsApp. Graba desde tu iPhone o sube un archivo (m4a, mp3 u ogg).");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream, { mimeType: type });
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const blob = new Blob(chunks.current, { type: type.split(";")[0] });
        upload(blob, type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "mp3");
        setRec(null);
      };
      r.start();
      setRec(r); setSecs(0);
      timer.current = setInterval(() => setSecs((s) => s + 1), 1000);
    } catch {
      setErr("No se pudo usar el micrófono. Revisa los permisos del navegador.");
    }
  };

  const onFile = (file?: File) => {
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) return setErr("El audio debe pesar menos de 16 MB.");
    if (file.type && !OK_TYPES.includes(file.type)) return setErr("Formato no compatible. Usa m4a, mp3 u ogg.");
    upload(file, (file.name.split(".").pop() || "m4a").toLowerCase());
  };

  return (
    <div className="aslot">
      {value ? (
        <div className="row-a"><audio controls src={value} preload="none" /><button className="out sm" type="button" onClick={() => onChange(null)}>Quitar</button></div>
      ) : rec ? (
        <div className="row-a"><span className="rec-dot" />Grabando… {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}<button className="btn sm" type="button" onClick={() => rec.stop()}>Detener y guardar</button></div>
      ) : (
        <div className="row-a">
          <button className="out sm" type="button" onClick={start} disabled={busy}>🎙️ Grabar audio</button>
          <label className="out sm file">⬆️ Subir archivo<input type="file" accept="audio/*,.m4a,.mp3,.ogg" onChange={(e) => onFile(e.target.files?.[0])} /></label>
          <button className="link" type="button" onClick={() => setShowScript((v) => !v)}>{showScript ? "Ocultar guion" : "Ver guion sugerido"}</button>
          {busy && <span className="muted small">Subiendo…</span>}
        </div>
      )}
      {showScript && !value && <p className="script">{script}</p>}
      {err && <p className="err small">{err}</p>}
    </div>
  );
}
