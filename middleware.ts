import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return res;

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
  const admins = (process.env.ADMIN_EMAILS || "").toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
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

export const config = { matcher: ["/admin/:path*"] };
