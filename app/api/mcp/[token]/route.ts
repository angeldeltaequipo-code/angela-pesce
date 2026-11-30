import { handleMcp } from "@/lib/mcp";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ token: string }> };
const h = async (req: Request, { params }: Ctx) => handleMcp(req, (await params).token);
export { h as GET, h as POST, h as OPTIONS };
