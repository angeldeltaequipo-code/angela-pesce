import { getAdmin, getSetting } from "@/lib/admin";
import { defaultBlocks, defaultFaq, parseContent, SECTIONS, HIDEABLE } from "@/lib/content";
import WebEditor, { type Version } from "@/components/admin/WebEditor";

export default async function MiWeb() {
  const { sb } = await getAdmin();
  const [raw, hist] = await Promise.all([
    getSetting(sb, "site_content"),
    sb.from("site_content_history").select("id,created_at,source,note,content").order("created_at", { ascending: false }).limit(10),
  ]);
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Mi web</h1><p className="muted">Cambia tú misma los textos, las preguntas frecuentes y las secciones de tu web. Se publica al guardar. También puedes pedírselo a tu Claude: «cambia el título de la portada por…».</p></div>
        <a className="out sm" href="/" target="_blank" rel="noopener">Ver mi web ↗</a>
      </div>
      <WebEditor
        blocks={defaultBlocks()}
        defaultFaq={defaultFaq()}
        initial={parseContent(raw)}
        sections={SECTIONS}
        hideable={HIDEABLE}
        versions={(hist.data ?? []) as Version[]}
      />
    </div>
  );
}
