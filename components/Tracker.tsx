"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

type Fbq = (...a: unknown[]) => void;
const KEYS = ["utm_source", "utm_medium", "utm_campaign", "fbclid"];
const cookie = (n: string) => document.cookie.split("; ").find((c) => c.startsWith(n + "="))?.split("=")[1] ?? null;

/* Captures ad parameters, sends PageView on navigation and a Lead on every WhatsApp click */
export default function Tracker({ pixel }: { pixel: string | null }) {
  const path = usePathname();
  const first = useRef(true);

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      if (KEYS.some((k) => q.get(k))) {
        const v = Object.fromEntries(KEYS.map((k) => [k, q.get(k)]));
        sessionStorage.setItem("ap_attr", JSON.stringify({ ...v, referrer: document.referrer }));
        if (q.get("fbclid") && !cookie("_fbc")) document.cookie = `_fbc=fb.1.${Date.now()}.${q.get("fbclid")}; path=/; max-age=7776000; SameSite=Lax`;
      } else if (!sessionStorage.getItem("ap_attr") && document.referrer && !document.referrer.includes(location.host)) {
        sessionStorage.setItem("ap_attr", JSON.stringify({ referrer: document.referrer }));
      }
    } catch { /* storage unavailable */ }
  }, []);

  useEffect(() => {
    if (first.current) { first.current = false; return; } // the base code already sent the first PageView
    const f = (window as unknown as { fbq?: Fbq }).fbq;
    if (pixel && f && path) f("track", "PageView");
  }, [path, pixel]);

  useEffect(() => {
    if (path?.startsWith("/admin")) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement)?.closest?.('a[href*="wa.me/"]') as HTMLAnchorElement | null;
      if (!a) return;
      const button = a.dataset.book || (path?.startsWith("/blog") ? "blog" : "web");
      const eventId = crypto.randomUUID?.() || String(Date.now());
      const f = (window as unknown as { fbq?: Fbq }).fbq;
      if (f) f("track", "Lead", { content_name: button }, { eventID: eventId });
      let attr: Record<string, string | null> = {};
      try { attr = JSON.parse(sessionStorage.getItem("ap_attr") || "{}"); } catch { /* ignore */ }
      const payload = JSON.stringify({ event: "Lead", eventId, button, page: location.pathname, url: location.href, fbc: cookie("_fbc"), fbp: cookie("_fbp"), ...attr });
      if (!navigator.sendBeacon?.("/api/track", new Blob([payload], { type: "application/json" }))) {
        fetch("/api/track", { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [path]);

  return null;
}
