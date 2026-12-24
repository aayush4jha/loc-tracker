import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { supabaseServer } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  let activeShares = 0;
  if (user) {
    const { count } = await sb
      .from("sharing_permissions")
      .select("id", { count: "exact", head: true })
      .eq("grantee_id", user.id)
      .is("revoked_at", null);
    activeShares = count ?? 0;
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar activeShares={activeShares} />
        <main className="flex-1 min-h-0">{children}</main>
      </div>
    </div>
  );
}
