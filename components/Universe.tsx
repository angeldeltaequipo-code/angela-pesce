"use client";
import { useEffect, useRef } from "react";

/* Animated universe: twinkling star layers with parallax, drifting nebulae and shooting stars */
export default function Universe({ intensity = 1 }: { intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1, raf = 0, t = 0;
    let mx = 0, my = 0, tx = 0, ty = 0;
    type Star = { x: number; y: number; r: number; z: number; tw: number; hue: number };
    let stars: Star[] = [];
    const shooters: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth; H = c.clientHeight;
      c.width = W * dpr; c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed = 7;
      const n = Math.round((W * H) / 2600 * intensity);
      stars = Array.from({ length: n }, () => {
        const z = rnd();
        return { x: rnd() * W, y: rnd() * H, r: 0.3 + z * z * 1.6, z, tw: rnd() * Math.PI * 2, hue: rnd() < 0.15 ? 330 : rnd() < 0.3 ? 210 : 0 };
      });
    };

    const nebula = (x: number, y: number, r: number, col: string, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col.replace("A", String(a)));
      g.addColorStop(1, col.replace("A", "0"));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    const frame = () => {
      t += 1;
      tx += (mx - tx) * 0.04; ty += (my - ty) * 0.04;
      ctx.fillStyle = "#07040a";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      const s = Math.max(W, H);
      nebula(W * 0.78 + Math.sin(t / 900) * 40 - tx * 20, H * 0.22 + Math.cos(t / 1100) * 30 - ty * 20, s * 0.55, "rgba(158,47,88,A)", 0.34 * intensity);
      nebula(W * 0.18 - tx * 14, H * 0.82 - ty * 14 + Math.sin(t / 1300) * 30, s * 0.5, "rgba(90,40,160,A)", 0.28 * intensity);
      nebula(W * 0.5 + Math.cos(t / 1500) * 60, H * 0.55, s * 0.35, "rgba(240,120,170,A)", 0.12 * intensity);
      nebula(W * 0.08, H * 0.12, s * 0.3, "rgba(60,90,200,A)", 0.16 * intensity);
      for (const st of stars) {
        const px = st.x - tx * 30 * st.z, py = st.y - ty * 30 * st.z;
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(st.tw + t * (0.01 + st.z * 0.03)));
        ctx.fillStyle = st.hue ? `hsla(${st.hue},80%,82%,${a})` : `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.arc(((px % W) + W) % W, ((py % H) + H) % H, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.r > 1.5) {
          ctx.fillStyle = `rgba(255,220,235,${a * 0.18})`;
          ctx.beginPath(); ctx.arc(((px % W) + W) % W, ((py % H) + H) % H, st.r * 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (!still && Math.random() < 0.006 * intensity) {
        shooters.push({ x: Math.random() * W, y: Math.random() * H * 0.5, vx: -(6 + Math.random() * 6), vy: 2.5 + Math.random() * 2, life: 1 });
      }
      for (let i = shooters.length - 1; i >= 0; i--) {
        const sh = shooters[i];
        const g = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 12, sh.y - sh.vy * 12);
        g.addColorStop(0, `rgba(255,235,245,${sh.life})`);
        g.addColorStop(1, "rgba(255,235,245,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x - sh.vx * 12, sh.y - sh.vy * 12); ctx.stroke();
        sh.x += sh.vx; sh.y += sh.vy; sh.life -= 0.018;
        if (sh.life <= 0) shooters.splice(i, 1);
      }
      ctx.globalCompositeOperation = "source-over";
      if (!still) raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
    const ro = new ResizeObserver(() => { resize(); if (still) frame(); });
    ro.observe(c);
    window.addEventListener("pointermove", move);
    resize();
    frame();
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(frame); };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis); };
  }, [intensity]);

  return <canvas ref={ref} className="universe" aria-hidden="true" />;
}
