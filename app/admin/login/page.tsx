"use client";
import { useState, use } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import Universe from "@/components/Universe";

const errors: Record<string, string> = {
  "no-autorizado": "Esta cuenta no tiene acceso al panel.",
  google: "No se pudo completar el inicio de sesión con Google. Intenta de nuevo.",
};

export default function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = use(searchParams);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState(error ? errors[error] ?? "Error al iniciar sesión." : "");

  const google = async () => {
    setBusy(true); setMsg("");
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) { setMsg(error.message.includes("not enabled") ? "El acceso con Google aún no está activado. Entra con tu correo y clave." : error.message); setBusy(false); }
  };

  const signInPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password: pass });
    if (error) { setMsg("Correo o clave incorrectos."); setBusy(false); return; }
    window.location.href = "/admin";
  };

  return (
    <main className="login-uni">
      <Universe />
      <div className="login-glass">
        <div className="orbit">
          <span className="ring r1"><i /></span>
          <span className="ring r2"><i /></span>
          <img src="/img/hero.jpg" alt="" />
        </div>
        <p className="eyebrow-l">Panel privado</p>
        <h1>Bienvenida a tu universo, Angela</h1>
        <p className="sub">Tu agenda, tus clientes, tu blog y tu Claude, en un solo lugar.</p>

        <button className="gbtn" onClick={google} disabled={busy}>
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          Continuar con Google
        </button>
        <div className="or"><span>o con tu correo</span></div>
        <form className="login-form" onSubmit={signInPass}>
          <input type="email" required autoComplete="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Correo" />
          <input type="password" required autoComplete="current-password" placeholder="Clave" value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Clave" />
          <button className="btn glow" type="submit" disabled={busy}>{busy ? "Entrando…" : "Entrar a mi panel"}</button>
        </form>
        {msg && <p className="err" role="alert">{msg}</p>}
        <a href="/" className="back">← Volver al sitio</a>
      </div>
    </main>
  );
}
