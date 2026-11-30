/* Public project values: the publishable key is safe in the browser because every table has RLS */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://qwbjjbpztkwqxfvxaktt.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_6VgwbAO6Yu4WjePJ7Hzz-g_hjBuGUmv";
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "apescegodoy@gmail.com")
  .toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
