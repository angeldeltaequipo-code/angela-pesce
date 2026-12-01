
{
/* ====== CONFIGURACIÓN: reemplazar estos dos valores ====== */
const CONFIG = window.__ANGELA_CONFIG || { whatsapp: "56967440739", calendar: "" };
/* ========================================================= */
const $ = s => document.querySelector(s);
$("#yr").textContent = new Date().getFullYear();
$("#wa-txt").textContent = "+" + CONFIG.whatsapp.replace(/^(\d{2})(\d)(\d{4})(\d{4})$/, "$1 $2 $3 $4");

document.querySelectorAll(".ph img").forEach(im => {
  const miss = () => { im.parentElement.classList.add("miss"); im.remove(); };
  if (im.complete && !im.naturalWidth) miss(); else im.addEventListener("error", miss);
});

const MSG = {
  general: "Hola Angela 👋 Vi tu sitio web y me gustaría agendar una llamada contigo.",
  asesoria: "Hola Angela 👋 Vi tu sitio web y quiero agendar una asesoría. ¿Qué horarios tienes disponibles?",
  graficos: "Hola Angela 👋 Vi en tu web la sección de análisis de gráficos y quiero aprender a leer el mercado contigo.",
  sesion: "Hola Angela 👋 Me interesa la Sesión inicial (45 min). ¿Cuándo podríamos agendarla?",
  mentoria: "Hola Angela 👋 Me interesa la Mentoría 1:1 de 4 semanas. ¿Me cuentas cómo funciona y el valor?",
  empresa: "Hola Angela 👋 Te escribo por un taller o charla de educación financiera para mi empresa/equipo. ¿Podemos coordinar una reunión?",
  agenda: "Hola Angela 👋 Quiero agendar mi primera llamada contigo.",
  llamada: "Hola Angela 👋 Vi tu sitio web y quiero dar el primer paso. ¿Agendamos una llamada?",
  consulta: "Hola Angela 👋 Vi tu sitio web y tengo una consulta.",
  video: "Hola Angela 👋 Vi tu presentación en tu sitio web y me gustaría conversar contigo.",
  viajes: "Hola Angela 👋 Vi en tu web la sección de viajes y quiero conocer el portal de JIFU Viajes.",
  equipo: "Hola Angela 👋 Vi en tu web que puedo sumarme a tu comunidad JIFU y me gustaría saber más."
};
const waLink = key => "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(MSG[key] || MSG.general);
/* every booking button becomes a direct WhatsApp link with its own message */
document.querySelectorAll("[data-book]").forEach(b => {
  const a = document.createElement("a");
  for (const at of b.attributes) if (at.name !== "type") a.setAttribute(at.name, at.value);
  a.innerHTML = b.innerHTML;
  a.href = waLink(b.dataset.book);
  a.target = "_blank";
  a.rel = "noopener";
  b.replaceWith(a);
});

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let seed = 11;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const candle = (o, drift, vol) => { const c = o + drift + (rnd() - .5) * vol; return {o, c, h: Math.max(o, c) + rnd() * vol * .5, l: Math.min(o, c) - rnd() * vol * .5}; };

/* ticker tape: names + mini trend lines, no prices */
const syms = ["Bitcoin","S&P 500","Nasdaq","EUR/USD","Oro","Nvidia","Ethereum","USD/CLP","Petróleo","Apple"];
const tk = syms.map(n => {
  let v = 20; const p = Array.from({length: 16}, () => (v += (rnd() - .45) * 4));
  const up = p[15] >= p[0], lo = Math.min(...p), hi = Math.max(...p);
  const d = p.map((y, i) => `${i ? "L" : "M"}${(i / 15 * 62 + 1).toFixed(1)},${(20 - (y - lo) / (hi - lo || 1) * 18).toFixed(1)}`).join("");
  return `<span class="tk ${up ? "up" : "dn"}">${n}<svg viewBox="0 0 64 22"><path d="${d}" fill="none" stroke="${up ? "#3ddc97" : "#f58fae"}" stroke-width="1.8"/></svg><em>${up ? "Alcista" : "Bajista"}</em></span>`;
}).join("");
$("#tape").innerHTML = tk + tk;

/* live candles in hero card */
const sp = $("#spark");
let feed = [], last = 50;
for (let i = 0; i < 22; i++) { const k = candle(last, .5, 4); feed.push(k); last = k.c; }
const drawLive = () => {
  const lo = Math.min(...feed.map(k => k.l)), hi = Math.max(...feed.map(k => k.h));
  const Y = v => 4 + (hi - v) / (hi - lo) * 88, st = 280 / feed.length;
  sp.innerHTML = feed.map((k, i) => {
    const x = i * st + st / 2, up = k.c >= k.o, col = up ? "#3ddc97" : "#e0799e";
    return `<line x1="${x}" x2="${x}" y1="${Y(k.h)}" y2="${Y(k.l)}" stroke="${col}" stroke-width="1.2"/><rect x="${x - st * .3}" y="${Y(Math.max(k.o, k.c))}" width="${st * .6}" height="${Math.max(1.5, Math.abs(Y(k.o) - Y(k.c)))}" rx="1" fill="${col}"/>`;
  }).join("");
};
drawLive();
if (!reduce) setInterval(() => { const k = candle(last, .45, 4); feed.push(k); feed.shift(); last = k.c; drawLive(); }, 1100);

/* lesson chart */
seed = 3;
const S = []; let pv = 100;
for (let i = 0; i < 60; i++) { const k = candle(pv, .55 + Math.sin(i / 4.2) * 1.9, 3.2); S.push(k); pv = k.c; }
const minIn = (a, b) => { let m = a; for (let i = a; i < b; i++) if (S[i].l < S[m].l) m = i; return m; };
const lows = [minIn(2, 20), minIn(20, 40), minIn(40, 58)];
const rs = Math.max(...S.slice(14, 34).map(k => k.h)), sup = Math.min(...S.slice(14, 34).map(k => k.l));
const E = 46, atr = 3.4, entry = S[E].c, stop = entry - 1.5 * atr, tgt = entry + 3 * atr;
const T = {
  trend: ["Tendencia alcista", "Una tendencia alcista se reconoce por mínimos cada vez más altos. Aprenderás a trazarla y a operar a favor de ella en lugar de adivinar giros."],
  levels: ["Zonas clave", "El soporte es donde el precio suele frenar su caída y la resistencia donde le cuesta subir. Marcar estas zonas te ayuda a elegir mejores puntos de entrada."],
  risk: ["Plan de salida", "Antes de entrar defines dónde sales si te equivocas (stop loss) y dónde tomas ganancias. Así cada operación tiene un plan y no depende de las emociones."]
};
let mode = "trend";
const ls = $("#lesson");
const drawLesson = () => {
  const W = ls.clientWidth, H = ls.clientHeight; if (!W || !H) return;
  const n = W < 520 ? 40 : 60, off = 60 - n, d = S.slice(off);
  const lo = Math.min(...d.map(k => k.l), stop) - 2, hi = Math.max(...d.map(k => k.h), tgt) + 2;
  const R = W < 520 ? 8 : 92, st = (W - R) / n;
  const X = i => (i - off) * st + st / 2, Y = v => 12 + (hi - v) / (hi - lo) * (H - 24);
  let g = "";
  for (let k = 1; k < 5; k++) { const yy = k * H / 5; g += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="#2a2125"/>`; }
  let ov = "";
  if (mode === "trend") {
    const [a, , c] = lows.filter(i => i >= off).length >= 2 ? [lows.filter(i => i >= off)[0], 0, lows[lows.length - 1]] : [lows[1], 0, lows[2]];
    const m = (S[c].l - S[a].l) / (c - a), x0 = off, x1 = 59;
    ov = `<line x1="${X(x0)}" y1="${Y(S[a].l + m * (x0 - a))}" x2="${X(x1)}" y2="${Y(S[a].l + m * (x1 - a))}" stroke="#f0a7c0" stroke-width="2.5" stroke-dasharray="7 6"/>` +
      lows.filter(i => i >= off).map(i => `<circle cx="${X(i)}" cy="${Y(S[i].l)}" r="6" fill="none" stroke="#f0a7c0" stroke-width="2"/>`).join("") +
      `<text x="${X(off + 2)}" y="24" fill="#f0a7c0">Mínimos cada vez más altos</text>`;
  } else if (mode === "levels") {
    ov = `<rect x="0" y="${Y(rs) - 6}" width="${W}" height="12" fill="#e0799e" opacity=".22"/><line x1="0" x2="${W}" y1="${Y(rs)}" y2="${Y(rs)}" stroke="#e0799e" stroke-width="1.5"/>
      <rect x="0" y="${Y(sup) - 6}" width="${W}" height="12" fill="#3ddc97" opacity=".2"/><line x1="0" x2="${W}" y1="${Y(sup)}" y2="${Y(sup)}" stroke="#3ddc97" stroke-width="1.5"/>
      <text x="${W - 8}" y="${Y(rs) - 12}" text-anchor="end" fill="#e0799e">Resistencia</text><text x="${W - 8}" y="${Y(sup) + 24}" text-anchor="end" fill="#3ddc97">Soporte</text>`;
  } else {
    const xa = X(E), xb = W - 4;
    ov = `<rect x="${xa}" y="${Y(tgt)}" width="${xb - xa}" height="${Y(entry) - Y(tgt)}" fill="#3ddc97" opacity=".16"/>
      <rect x="${xa}" y="${Y(entry)}" width="${xb - xa}" height="${Y(stop) - Y(entry)}" fill="#e0799e" opacity=".2"/>
      <line x1="${xa}" x2="${xb}" y1="${Y(entry)}" y2="${Y(entry)}" stroke="#f5eef1" stroke-width="1.5"/>
      <circle cx="${xa}" cy="${Y(entry)}" r="5" fill="#f5eef1"/>
      <text x="${xb - 6}" y="${Y(tgt) + 18}" text-anchor="end" fill="#3ddc97">Objetivo</text>
      <text x="${xb - 6}" y="${Y(entry) - 8}" text-anchor="end" fill="#f5eef1">Entrada</text>
      <text x="${xb - 6}" y="${Y(stop) - 8}" text-anchor="end" fill="#e0799e">Stop loss</text>`;
  }
  const cs = d.map((k, j) => {
    const i = j + off, x = X(i), up = k.c >= k.o, col = up ? "#f0a7c0" : "#7d5e6c";
    return `<line x1="${x}" x2="${x}" y1="${Y(k.h)}" y2="${Y(k.l)}" stroke="${col}" stroke-width="1.3"/><rect x="${x - st * .32}" y="${Y(Math.max(k.o, k.c))}" width="${st * .64}" height="${Math.max(2, Math.abs(Y(k.o) - Y(k.c)))}" rx="1.5" fill="${col}"/>`;
  }).join("");
  ls.innerHTML = g + (mode === "trend" ? cs + ov : ov + cs);
};
const setMode = m => {
  mode = m;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === m));
  $("#lesson-txt").textContent = T[m][1];
  $("#board-tag").textContent = T[m][0];
  drawLesson();
};
document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.t)));
const lro = new ResizeObserver(drawLesson); lro.observe(ls);
setMode("trend");

/* YouTube: lightweight cover; on the real site it plays inline, elsewhere it opens YouTube */
document.querySelectorAll(".video img").forEach(im => im.addEventListener("error", () => im.remove()));
if (window.__ANGELA_CONFIG) document.querySelectorAll(".video[data-yt]").forEach(v => v.addEventListener("click", e => {
  e.preventDefault();
  const f = document.createElement("iframe");
  f.src = `https://www.youtube-nocookie.com/embed/${v.dataset.yt}?start=${v.dataset.start || 0}&autoplay=1&rel=0`;
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.title = "Presentación de Angela Pesce";
  v.replaceChildren(f);
}));
}
