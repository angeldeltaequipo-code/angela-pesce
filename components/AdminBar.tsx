"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function AdminBar({ email }: { email?: string }) {
  const router = useRouter();
  const out = async () => {
    await supabaseBrowser().auth.signOut();
    router.replace("/admin/login");
  };
  return (
    <header className="admin-bar">
      <div className="wrap nav">
        <Link className="logo" href="/admin">Panel · Angela Pesce</Link>
        <div className="admin-actions">
          <Link href="/" target="_blank">Ver sitio</Link>
          <span className="muted">{email}</span>
          <button className="out sm" onClick={out}>Salir</button>
        </div>
      </div>
    </header>
  );
}
