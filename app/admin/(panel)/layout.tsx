import { getAdmin } from "@/lib/admin";
import Sidebar from "@/components/admin/Sidebar";
import Universe from "@/components/Universe";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel", robots: { index: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getAdmin();
  return (
    <div className="panel-shell">
      <Universe intensity={0.55} />
      <Sidebar email={user.email} />
      <main className="panel-main">{children}</main>
    </div>
  );
}
