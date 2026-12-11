/* Editable texts of the landing: every element with data-e="section.n" in content/*.html
   can be overridden from settings.site_content (panel → Mi web, or Angela's Claude). */
import fs from "node:fs";
import path from "node:path";
import { supabasePublic } from "@/lib/supabase/server";

import type { Faq, SiteContent, Block } from "@/lib/content-check";
export type { Faq, SiteContent, Block } from "@/lib/content-check";
export { checkContent, riskyText } from "@/lib/content-check";

export const SECTIONS: Record<string, string> = {
  header: "Menú superior", hero: "Portada", "para-quien": "Para quién es", sobre: "Sobre mí", video: "Video",
  grafico: "Aprende a leer el gráfico", asesorias: "Asesorías", viajes: "Viajes JIFU", equipo: "Comunidad JIFU",
  instagram: "Instagram", preguntas: "Preguntas frecuentes", cierre: "Llamado final", footer: "Pie de página",
};
/* Sections Angela can hide; the hero, services, FAQ and footer always stay */
export const HIDEABLE = ["para-quien", "video", "grafico", "viajes", "equipo", "instagram"];

const FILES = ["landing-top.html", "landing-bottom.html"];
export const readTemplate = (f: string) => fs.readFileSync(path.join(process.cwd(), "content", f), "utf8");

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* *texto* → cursiva destacada (otra tipografía) */
const rich = (s: string) => esc(s).replace(/\*([^*\n]{1,120})\*/g, "<em class=\"hl\">$1</em>");
const ELEM = /<(\w+)\b[^>]*\bdata-e="([^"]+)"[^>]*>([^<]*)<\/\1>/g;

export function defaultBlocks(): Block[] {
  const out: Block[] = [];
  for (const f of FILES) for (const m of readTemplate(f).matchAll(ELEM)) out.push({ key: m[2], section: m[2].split(".")[0], tag: m[1], text: decode(m[3]).trim() });
  return out;
}

export function defaultFaq(): Faq[] {
  const html = readTemplate("landing-bottom.html");
  const region = html.slice(html.indexOf("<!--FAQ_START-->"), html.indexOf("<!--FAQ_END-->"));
  return [...region.matchAll(/<summary[^>]*>([^<]*)<\/summary><p[^>]*>([^<]*)<\/p>/g)].map((m) => ({ q: decode(m[1]).trim(), a: decode(m[2]).trim() }));
}

export function parseContent(raw: string | null | undefined): SiteContent {
  try {
    const c = raw ? JSON.parse(raw) : {};
    return {
      texts: c && typeof c.texts === "object" && c.texts ? c.texts : {},
      faq: Array.isArray(c?.faq) ? c.faq.filter((x: Faq) => x && x.q && x.a) : null,
      hidden: Array.isArray(c?.hidden) ? c.hidden.filter((h: string) => HIDEABLE.includes(h)) : [],
    };
  } catch {
    return { texts: {}, faq: null, hidden: [] };
  }
}

export async function getSiteContent(): Promise<SiteContent> {
  const sb = supabasePublic();
  if (!sb) return parseContent(null);
  const { data } = await sb.rpc("public_settings");
  return parseContent((data as { site_content?: string | null } | null)?.site_content);
}

export function applyContent(html: string, c: SiteContent) {
  let out = html.replace(ELEM, (all, tag: string, key: string) => {
    const t = c.texts[key];
    return typeof t === "string" && t.trim() ? all.replace(/>[^<]*<\/\w+>$/, `>${rich(t.trim())}</${tag}>`) : all;
  });
  if (c.faq && out.includes("<!--FAQ_START-->")) {
    const items = c.faq.map((f, i) => `<details${i === 0 ? " open" : ""}><summary>${rich(f.q)}</summary><p>${rich(f.a)}</p></details>`).join("\n        ");
    out = out.replace(/<!--FAQ_START-->[\s\S]*?<!--FAQ_END-->/, `<!--FAQ_START-->\n        ${items}\n<!--FAQ_END-->`);
  }
  return out;
}

export function hiddenCss(c: SiteContent) {
  if (!c.hidden.length) return "";
  return c.hidden.map((h) => `#${h},a[href="#${h}"],header li:has(>a[href="#${h}"]){display:none!important}`).join("");
}

