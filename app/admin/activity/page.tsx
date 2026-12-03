import { requireAdmin } from "@/lib/admin/guard";
import { getAdminActivity } from "../actions";
import { AdminShell, AdminError, Pager } from "@/components/AdminShell";

export const instant = false;

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  let body: React.ReactNode;
  try {
    const { items, hasMore } = await getAdminActivity(page);
    body = items.length ? (
      <>
        <div className="overflow-x-auto rounded-lg border border-white/5">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-2 text-zinc-400 whitespace-nowrap">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{a.email ?? "(deleted user)"}</td>
                  <td className="px-3 py-2 font-mono text-xs">{a.action}</td>
                  <td className="px-3 py-2 text-zinc-400">{a.entityType || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager basePath="/admin/activity" page={page} hasMore={hasMore} />
      </>
    ) : (
      <p className="rounded-lg border border-white/5 p-6 text-sm text-zinc-400">No activity yet.</p>
    );
  } catch (e) {
    body = <AdminError message={e instanceof Error ? e.message : "Unknown error"} />;
  }
  return <AdminShell active="activity">{body}</AdminShell>;
}
