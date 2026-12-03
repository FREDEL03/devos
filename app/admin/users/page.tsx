import { requireAdmin } from "@/lib/admin/guard";
import { getAdminUsers } from "../actions";
import { AdminShell, AdminError, Pager } from "@/components/AdminShell";
import { AdminUsersTable } from "@/components/AdminUsersTable";

export const instant = false;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  let body: React.ReactNode;
  try {
    const { users, hasMore } = await getAdminUsers(page);
    body = (
      <>
        <AdminUsersTable users={users} />
        <Pager basePath="/admin/users" page={page} hasMore={hasMore} />
      </>
    );
  } catch (e) {
    body = <AdminError message={e instanceof Error ? e.message : "Unknown error"} />;
  }
  return <AdminShell active="users">{body}</AdminShell>;
}
