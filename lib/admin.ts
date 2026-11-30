import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fetchCalendar } from "@/lib/ics";

export type Client = {
  id: string; name: string; company: string | null; email: string | null; phone: string | null;
  source: string | null; status: string; notes: string | null; created_at: string; updated_at: string;
};
export type Meeting = {
  id: string; event_uid: string; title: string | null; starts_at: string | null; attendee: string | null;
  status: string; notes: string | null; client_id: string | null;
};

export async function getAdmin() {
  const sb = await supabaseServer();
  if (!sb) redirect("/admin/login");
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/admin/login");
  return { sb, user };
}

export async function getSetting(sb: NonNullable<Awaited<ReturnType<typeof supabaseServer>>>, key: string) {
  const { data } = await sb.from("settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as string | undefined) ?? null;
}

export async function getCalendar(sb: NonNullable<Awaited<ReturnType<typeof supabaseServer>>>) {
  const url = await getSetting(sb, "ics_url");
  const cal = await fetchCalendar(url);
  return { ...cal, connected: Boolean(url) };
}

const tz = "America/Santiago";
export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CL", { timeZone: tz, weekday: "short", day: "numeric", month: "short" });
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-CL", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
