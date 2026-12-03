import type { createClient } from "@/lib/supabase/server";

/** True if the user logged >= limit rows of `action` in the last 60s. Fails open on DB error. */
export async function isRateLimited(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  action: string,
  limit: number
): Promise<boolean> {
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count, error } = await supabase
    .from("activity_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("action", action)
    .gte("created_at", since);
  return !error && (count ?? 0) >= limit;
}
