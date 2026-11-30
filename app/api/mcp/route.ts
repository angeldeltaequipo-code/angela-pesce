import { handleMcp } from "@/lib/mcp";

export const dynamic = "force-dynamic";
/* Same server, token in the Authorization header: "Bearer ap_…" */
const h = (req: Request) => handleMcp(req, req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || null);
export { h as GET, h as POST, h as OPTIONS };
