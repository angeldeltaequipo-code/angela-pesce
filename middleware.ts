import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY, ADMIN_EMAILS } from "@/lib/supabase/env";

const CANONICAL = "www.angelapesce.com";

export async function middleware(req: NextRequest) {
  // The production vercel.app address always goes to the real domain (login cookies and Google only work there)
  if (req.nextUrl.hostname === "angela-pesce.vercel.app") {
    const u = req.nextUrl.clone();
    u.protocol = "https:"; u.host = CANONICAL; u.port = "";
    return NextResponse.redirect(u, 308);
  }
  if (!req.nextUrl.pathname.startsWith("/admin")) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const url = SUPABASE_URL, key = SUPABASE_KEY;

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const isLogin = req.nextUrl.pathname.startsWith("/admin/login");
  const admins = ADMIN_EMAILS;
  const isAdmin = !!data.user?.email && admins.includes(data.user.email.toLowerCase());

  if (data.user && !isAdmin) {
    await sb.auth.signOut();
    const r = NextResponse.redirect(new URL("/admin/login?error=no-autorizado", req.url));
    res.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }
  if (!data.user && !isLogin) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (isAdmin && isLogin) return NextResponse.redirect(new URL("/admin", req.url));
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|api/|img/|favicon|.*\\.(?:js|css|png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)"] };
