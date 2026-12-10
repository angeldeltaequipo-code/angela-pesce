import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/supabase/env";

/* Called by the editor after saving so the public pages update right away */
export async function POST(req: Request) {
  const sb = await supabaseServer();
  const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  const admins = ADMIN_EMAILS;
  if (!data.user?.email || !admins.includes(data.user.email.toLowerCase()))
    return NextResponse.json({ ok: false }, { status: 401 });
  const { slug } = await req.json().catch(() => ({ slug: "" }));
  revalidatePath("/");
  revalidatePath("/claro");
  revalidatePath("/blog");
  if (typeof slug === "string" && slug) revalidatePath(`/blog/${slug}`);
  return NextResponse.json({ ok: true });
}
