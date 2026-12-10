"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const NAV = [
  { href: "/admin", label: "Resumen", icon: "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z" },
  { href: "/admin/agenda", label: "Agenda", icon: "M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5z" },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7a11.5 11.5 0 0 1-4.5-4c-.3-.5-1-1.4-1-2.7s.7-1.9.9-2.2a1 1 0 0 1 .7-.3h.5c.2 0 .4 0 .6.5l.9 2.1a.6.6 0 0 1 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6a7 7 0 0 0 1.3 1.6 6.3 6.3 0 0 0 1.9 1.2c.2.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l2 1c.3.1.5.2.5.3a2.5 2.5 0 0 1-.2 1.4z" },
  { href: "/admin/web", label: "Mi web", icon: "M3 4h18v14H3zm2 2v10h14V6zm2 13h10v2H7z" },
  { href: "/admin/embudo", label: "Embudo WhatsApp", icon: "M3 4h18l-7 8v6l-4 2v-8z" },
  { href: "/admin/clientes", label: "Clientes", icon: "M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-8 1.3-8 4v3h8v-3c0-1.1.5-2.1 1.3-2.9A11 11 0 0 0 8 13zm8 0c-2.7 0-8 1.3-8 4v3h16v-3c0-2.7-5.3-4-8-4z" },
  { href: "/admin/viajes", label: "JIFU Viajes", icon: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" },
  { href: "/admin/equipo", label: "Comunidad JIFU", icon: "M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-7 9v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1zm14-9a3 3 0 1 0-2.2-5A5.9 5.9 0 0 1 17 8a6 6 0 0 1-.7 2.8A3 3 0 0 0 19 12zm1 2h-1.2a7.9 7.9 0 0 1 2.2 5.4V21h3v-1a5 5 0 0 0-4-6z" },
  { href: "/admin/marketing", label: "Marketing", icon: "M3 17l6-6 4 4 8-8v6h2V3h-10v2h6l-6 6-4-4-8 8z" },
  { href: "/admin/blog", label: "Blog", icon: "M4 4h16v2H4zm0 4h10v2H4zm0 4h16v2H4zm0 4h10v2H4z" },
  { href: "/admin/solicitudes", label: "Cambios y mejoras", icon: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" },
  { href: "/admin/claude", label: "Conectar Claude", icon: "M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" },
  { href: "/admin/ajustes", label: "Ajustes", icon: "M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.4-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5A3.5 3.5 0 1 1 16.5 12 3.5 3.5 0 0 1 13 15.5z" },
];

export default function Sidebar({ email }: { email?: string }) {
  const path = usePathname();
  const router = useRouter();
  const out = async () => {
    await supabaseBrowser().auth.signOut();
    router.replace("/admin/login");
  };
  const active = (h: string) => (h === "/admin" ? path === "/admin" : path.startsWith(h) || (h === "/admin/blog" && path.startsWith("/admin/editor")));
  return (
    <aside className="side">
      <Link href="/admin" className="side-brand">
        <img src="/img/hero.jpg" alt="" />
        <span><b>Angela Pesce</b><small>Panel de gestión</small></span>
      </Link>
      <nav>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={active(n.href) ? "on" : ""}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} fill="currentColor" /></svg>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="side-foot">
        <a href="/" target="_blank" rel="noopener">Ver sitio ↗</a>
        <a href="https://shop.jifu.com/angelapesce" target="_blank" rel="noopener">Mi tienda JIFU ↗</a>
        <span className="muted small">{email}</span>
        <button className="out sm" onClick={out}>Cerrar sesión</button>
      </div>
    </aside>
  );
}
