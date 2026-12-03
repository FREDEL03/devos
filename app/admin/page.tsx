import { requireAdmin } from "@/lib/admin/guard";
import { getAdminStats } from "./actions";
import { AdminShell, AdminError } from "@/components/AdminShell";

export const instant = false;

export default async function AdminPage() {
  await requireAdmin();
  let body: React.ReactNode;
  try {
    const s = await getAdminStats();
    const cards: [string, number][] = [
      ["Users", s.users],
      ["New users (7 days)", s.newUsers7d],
      ["Tasks", s.tasks],
      ["Projects", s.projects],
      ["Snippets", s.snippets],
      ["AI calls", s.aiCalls],
    ];
    body = (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-white/5 bg-white/[0.02] p-4">
            <p className="text-xs text-zinc-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
          </div>
        ))}
      </div>
    );
  } catch (e) {
    body = <AdminError message={e instanceof Error ? e.message : "Unknown error"} />;
  }
  return <AdminShell active="overview">{body}</AdminShell>;
}
