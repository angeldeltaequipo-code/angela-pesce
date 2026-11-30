import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseReady } from "@/lib/config";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/env";

export async function supabaseServer() {
  if (!supabaseReady) return null;
  const store = await cookies();
  return createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            /* called from a Server Component: middleware refreshes the session */
          }
        },
      },
    }
  );
}

/* Cookie-free client for public pages, so they can be cached */
import { createClient } from "@supabase/supabase-js";
export function supabasePublic() {
  if (!supabaseReady) return null;
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false },
  });
}
