import { createClient } from "@/lib/supabase/server";

/** Session client plus the verified user (null when unauthenticated). */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

/** True when projectId (if any) belongs to userId. */
export async function ownsProject(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  projectId?: string | null
) {
  if (!projectId) return true;
  const { data } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}
