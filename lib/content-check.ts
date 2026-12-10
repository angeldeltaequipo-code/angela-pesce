/* Shared by server and browser: content types and the no-promises guardrail */
export type Faq = { q: string; a: string };
export type SiteContent = { texts: Record<string, string>; faq: Faq[] | null; hidden: string[] };
export type Block = { key: string; section: string; tag: string; text: string };

/* Guardrail: the site must never promise returns or income */
const RISKY = [
  /garantiz(o|a|ad[oa]s?|amos)\b.*(gananci|rentab|ingreso|retorno|resultado)/i,
  /(gananci|rentab|ingreso|retorno)\w*\s+(garantizad|asegurad|segur[oa]s?\b|fij[oa]s?\b)/i,
  /\bsin riesgos?\b/i,
  /\b(ganar[áa]s|vas a ganar|duplica(r|s)? tu (dinero|capital)|hazte rico|libertad financiera garantizada)\b/i,
  /\b\d+\s?%\s*(mensual|semanal|diario|al mes|a la semana)\b/i,
];
export function riskyText(t: string): string | null {
  for (const r of RISKY) if (r.test(t)) return t.match(r)?.[0] ?? t;
  return null;
}
export function checkContent(c: SiteContent): string | null {
  const all = [...Object.values(c.texts), ...(c.faq ?? []).flatMap((f) => [f.q, f.a])];
  for (const t of all) {
    if (typeof t !== "string") return "Formato de texto inválido.";
    if (t.length > 1200) return "Un texto supera los 1.200 caracteres.";
    const r = riskyText(t);
    if (r) return `No se puede publicar «${r}»: la web no puede prometer ganancias, ingresos ni resultados sin riesgo (lo exigen Meta y la regulación financiera). Reformúlalo hablando de aprendizaje, método o acompañamiento.`;
  }
  return null;
}
