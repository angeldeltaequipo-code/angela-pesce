import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { supabasePublic } from "@/lib/supabase/server";

export const getPixelId = unstable_cache(
  async (): Promise<string | null> => {
    const sb = supabasePublic();
    if (!sb) return null;
    const { data } = await sb.rpc("public_settings");
    const id = (data as { meta_pixel_id?: string | null } | null)?.meta_pixel_id;
    return id && /^\d{6,20}$/.test(id) ? id : null;
  },
  ["meta-pixel-id"],
  { revalidate: 60, tags: ["settings"] }
);

export const capiReady = () => Boolean(process.env.META_CAPI_TOKEN);

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

/* Meta Conversions API (server side). Needs META_CAPI_TOKEN in Vercel. */
export async function sendCapi(pixelId: string | null, ev: {
  name: string; eventId: string; url?: string; ip?: string | null; ua?: string | null;
  fbc?: string | null; fbp?: string | null; email?: string | null; phone?: string | null;
  value?: number; currency?: string; contentName?: string; actionSource?: string;
}) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token || !pixelId) return false;
  const user_data: Record<string, unknown> = {};
  if (ev.ip) user_data.client_ip_address = ev.ip;
  if (ev.ua) user_data.client_user_agent = ev.ua;
  if (ev.fbc) user_data.fbc = ev.fbc;
  if (ev.fbp) user_data.fbp = ev.fbp;
  if (ev.email) user_data.em = [sha(ev.email)];
  if (ev.phone) user_data.ph = [sha(ev.phone.replace(/\D/g, ""))];
  const body = {
    data: [{
      event_name: ev.name,
      event_time: Math.floor(Date.now() / 1000),
      event_id: ev.eventId,
      action_source: ev.actionSource || "website",
      event_source_url: ev.url,
      user_data,
      custom_data: { content_name: ev.contentName, value: ev.value, currency: ev.currency },
    }],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export function classifySource(p: { utm_source?: string | null; fbclid?: boolean; referrer?: string | null }) {
  const u = (p.utm_source || "").toLowerCase(), r = (p.referrer || "").toLowerCase();
  if (u.includes("ig") || u.includes("instagram") || r.includes("instagram.")) return "instagram";
  if (p.fbclid || u.includes("fb") || u.includes("facebook") || u.includes("meta") || r.includes("facebook.") || r.includes("fb.com")) return "facebook";
  if (u.includes("google") || r.includes("google.")) return "google";
  if (u.includes("linkedin") || r.includes("linkedin.")) return "linkedin";
  if (!u && !r) return "directo";
  return u || "otro";
}
