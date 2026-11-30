import Link from "next/link";
import { site } from "@/lib/config";

export function SiteHeader() {
  return (
    <header>
      <div className="wrap nav">
        <Link className="logo" href="/">Angela Pesce</Link>
        <ul>
          <li><Link href="/#sobre">Sobre mí</Link></li>
          <li><Link href="/#asesorias">Asesorías</Link></li>
          <li><Link href="/blog">Blog</Link></li>
        </ul>
        <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hola Angela 👋 Vi tu blog y me gustaría agendar una llamada contigo.")}`}>Agendar llamada</a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <p className="risk">
          Aviso: el trading y la inversión implican riesgo de pérdida de capital. El contenido tiene fines educativos y no
          constituye recomendación de inversión.
        </p>
      </div>
      <div className="wrap">
        <span>© {new Date().getFullYear()} Angela Pesce · Chile</span>
        <span>
          <a href={site.instagram} target="_blank" rel="noopener">Instagram</a> ·{" "}
          <a href={site.linkedin} target="_blank" rel="noopener">LinkedIn</a>
        </span>
      </div>
    </footer>
  );
}
