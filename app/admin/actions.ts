"use server";

import { requireAdmin, isCurrentUserAdmin } from "@/lib/admin/guard";
import { isAdminEmail } from "@/lib/admin/emails";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity/logger";

const PAGE_SIZE = 50;
const AI_ACTIONS = ["ai.assistant_used", "screenshot.uploaded"];

export interface AdminStats {
  users: number;
  tasks: number;
  projects: number;
  snippets: number;
  aiCalls: number;
  newUsers7d: number;
}

export interface AdminUser {
  id: string;
  email: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  banned: boolean;
  isAdmin: boolean;
  tasks: number;
  projects: number;
  snippets: number;
}

export interface AdminActivity {
  id: string;
  email: string | null;
  action: string;
  entityType: string;
  createdAt: string;
}

const NO_KEY = "Admin service key is not configured.";

function tryAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

export async function isAdminAction(): Promise<boolean> {
  return isCurrentUserAdmin();
}

// shortcut: listUsers is capped at 1000 here, move to a SQL view/RPC when testers exceed that.
async function listAllUsers(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(error.message);
  return data.users;
}

export async function getAdminStats(): Promise<AdminStats> {
  await requireAdmin();
  const admin = createAdminClient();
  const count = async (table: "tasks" | "projects" | "code_snippets") => {
    const { count: n, error } = await admin.from(table).select("id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    return (n as number | null) ?? 0;
  };
  const [users, tasks, projects, snippets, aiRes] = await Promise.all([
    listAllUsers(admin),
    count("tasks"),
    count("projects"),
    count("code_snippets"),
    admin.from("activity_logs").select("id", { count: "exact", head: true }).in("action", AI_ACTIONS),
  ]);
  if (aiRes.error) throw new Error(aiRes.error.message);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return {
    users: users.length,
    tasks,
    projects,
    snippets,
    aiCalls: (aiRes.count as number | null) ?? 0,
    newUsers7d: users.filter((u) => u.created_at && Date.parse(u.created_at) >= weekAgo).length,
  };
}

export async function getAdminUsers(page = 1): Promise<{ users: AdminUser[]; hasMore: boolean }> {
  await requireAdmin();
  const admin = createAdminClient();
  const p = Math.max(1, Math.floor(page) || 1);
  const { data, error } = await admin.auth.admin.listUsers({ page: p, perPage: PAGE_SIZE });
  if (error) throw new Error(error.message);
  const ids = data.users.map((u) => u.id);

  // shortcut: counts rows in JS (only user_id is selected); fine for tester-scale data.
  const countBy = async (table: "tasks" | "projects" | "code_snippets") => {
    const counts = new Map<string, number>();
    if (!ids.length) return counts;
    const { data: rows, error: countError } = await admin.from(table).select("user_id").in("user_id", ids);
    if (countError) throw new Error(countError.message);
    for (const r of (rows ?? []) as { user_id: string }[]) {
      counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
    }
    return counts;
  };
  const [tasks, projects, snippets] = await Promise.all([
    countBy("tasks"),
    countBy("projects"),
    countBy("code_snippets"),
  ]);

  return {
    users: data.users.map((u) => ({
      id: u.id,
      email: u.email ?? null,
      createdAt: u.created_at ?? "",
      lastSignInAt: u.last_sign_in_at ?? null,
      banned: Boolean(u.banned_until && Date.parse(u.banned_until) > Date.now()),
      isAdmin: isAdminEmail(u.email),
      tasks: tasks.get(u.id) ?? 0,
      projects: projects.get(u.id) ?? 0,
      snippets: snippets.get(u.id) ?? 0,
    })),
    hasMore: data.users.length === PAGE_SIZE,
  };
}

export async function getAdminActivity(page = 1): Promise<{ items: AdminActivity[]; hasMore: boolean }> {
  await requireAdmin();
  const admin = createAdminClient();
  const p = Math.max(1, Math.floor(page) || 1);
  const from = (p - 1) * PAGE_SIZE;
  // Metadata only: description and metadata columns are never selected.
  const { data, error } = await admin
    .from("activity_logs")
    .select("id, user_id, action, entity_type, created_at")
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as { id: string; user_id: string; action: string; entity_type: string; created_at: string }[];
  // Look up only the (at most 50) users on this page, so it works past 1000 users.
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const emails = new Map(
    await Promise.all(
      userIds.map(async (id) => {
        const { data: u } = await admin.auth.admin.getUserById(id);
        return [id, u?.user?.email ?? null] as const;
      })
    )
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      email: emails.get(r.user_id) ?? null,
      action: r.action,
      entityType: r.entity_type,
      createdAt: r.created_at,
    })),
    hasMore: rows.length === PAGE_SIZE,
  };
}

/** Returns an error string if the target may not be banned/deleted (self, another admin, unknown). */
async function checkTarget(admin: ReturnType<typeof createAdminClient>, callerId: string, userId: string) {
  if (typeof userId !== "string" || !userId) return "Invalid user.";
  if (userId === callerId) return "You cannot do this to yourself.";
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return "User not found.";
  if (isAdminEmail(data.user.email)) return "You cannot do this to another admin.";
  return null;
}

export async function setUserBanned(userId: string, banned: boolean): Promise<{ error?: string }> {
  const caller = await requireAdmin();
  const admin = tryAdminClient();
  if (!admin) return { error: NO_KEY };
  const problem = await checkTarget(admin, caller.id, userId);
  if (problem) return { error: problem };
  // Note: a ban blocks new sign-ins; an already-issued access token can work until it expires (about 1 hour).
  const { error } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: banned ? "876000h" : "none",
  });
  if (error) return { error: error.message };
  await logActivity({
    action: banned ? "admin.user_banned" : "admin.user_unbanned",
    entityType: "user",
    entityId: userId,
    description: banned ? "Banned a user" : "Unbanned a user",
  });
  return {};
}

export async function deleteUser(userId: string): Promise<{ error?: string }> {
  const caller = await requireAdmin();
  const admin = tryAdminClient();
  if (!admin) return { error: NO_KEY };
  const problem = await checkTarget(admin, caller.id, userId);
  if (problem) return { error: problem };
  const { error } = await admin.auth.admin.deleteUser(userId); // user tables cascade from auth.users
  if (error) return { error: error.message };
  await logActivity({
    action: "admin.user_deleted",
    entityType: "user",
    entityId: userId,
    description: "Deleted a user",
  });
  return {};
}
