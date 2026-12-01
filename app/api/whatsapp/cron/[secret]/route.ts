import { NextResponse } from "next/server";
import { runFollowups } from "@/lib/funnel";

export const dynamic = "force-dynamic";

/* Called every hour by pg_cron in Supabase */
export async function POST(_req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const r = await runFollowups((await params).secret);
  return NextResponse.json(r, { status: r.ok ? 200 : 403 });
}
