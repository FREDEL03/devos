"use server";

import { revalidatePath } from "next/cache";
import { requireUser, ownsProject } from "@/lib/supabase/auth";
import { WorkLog } from "@/components/types";

export interface WorkLogInput {
  title: string;
  project_id?: string | null;
  entry_date: string;
  work_summary: string;
  challenges?: string | null;
  lessons_learned?: string | null;
  category?: string;
  duration_minutes?: number | null;
}

const WORK_LOG_SELECT = `
      id,
      user_id,
      project_id,
      entry_date,
      title,
      work_summary,
      challenges,
      lessons_learned,
      category,
      duration_minutes,
      logged_at,
      created_at,
      updated_at,
      projects (
        id,
        name
      )
    `;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateInput(input: Partial<WorkLogInput>) {
  if (input.entry_date !== undefined && !DATE_RE.test(input.entry_date.trim())) return "Invalid entry date.";
  if (input.category !== undefined && typeof input.category !== "string") return "Invalid category.";
  if (input.duration_minutes != null && !Number.isFinite(input.duration_minutes)) return "Invalid duration.";
  return null;
}

function toWorkLog(row: any): WorkLog {
  return {
    id: row.id,
    user_id: row.user_id,
    project_id: row.project_id,
    entry_date: row.entry_date || (row.created_at ? row.created_at.split("T")[0] : new Date().toISOString().split("T")[0]),
    title: row.title,
    work_summary: row.work_summary || "",
    challenges: row.challenges || null,
    lessons_learned: row.lessons_learned || null,
    category: row.category || "General",
    duration_minutes: row.duration_minutes ?? null,
    logged_at: row.logged_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    project: row.projects ? { id: row.projects.id, name: row.projects.name } : null,
  };
}

export async function getWorkLogs(): Promise<WorkLog[]> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("work_logs")
    .select(WORK_LOG_SELECT)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching work logs from Supabase:", error.message);
    throw new Error(error.message);
  }

  return (data || []).map(toWorkLog);
}

export async function createWorkLog(input: WorkLogInput): Promise<{ data?: WorkLog; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { error: "You must be signed in to log daily work." };
  }

  const trimmedTitle = input.title?.trim();
  const trimmedSummary = input.work_summary?.trim();

  if (!trimmedTitle) {
    return { error: "Work log title is required." };
  }

  if (!trimmedSummary) {
    return { error: "Work summary is required." };
  }

  const inputError = validateInput(input);
  if (inputError) return { error: inputError };
  if (!(await ownsProject(supabase, user.id, input.project_id))) return { error: "Project not found." };

  // shortcut: fallback date is server-UTC; clients should send entry_date (local date), as the UI does.
  const entryDate = input.entry_date?.trim() || new Date().toISOString().split("T")[0];

  const payload = {
    user_id: user.id,
    project_id: input.project_id || null,
    entry_date: entryDate,
    title: trimmedTitle,
    work_summary: trimmedSummary,
    challenges: input.challenges?.trim() || null,
    lessons_learned: input.lessons_learned?.trim() || null,
    category: input.category?.trim() || "General",
    duration_minutes: input.duration_minutes && input.duration_minutes > 0 ? Number(input.duration_minutes) : null,
  };

  const { data, error } = await supabase
    .from("work_logs")
    .insert(payload)
    .select(WORK_LOG_SELECT)
    .single();

  if (error) {
    console.error("Error creating work log in Supabase:", error.message);
    return { error: error.message };
  }

  revalidatePath("/work-logs");
  revalidatePath("/");

  const created = toWorkLog(data);

  return { data: created };
}

export async function updateWorkLog(
  id: string,
  input: Partial<WorkLogInput>
): Promise<{ data?: WorkLog; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { error: "You must be signed in to update a work log." };
  }

  const inputError = validateInput(input);
  if (inputError) return { error: inputError };

  const payload: Record<string, any> = {};

  if (input.title !== undefined) {
    const trimmed = input.title.trim();
    if (!trimmed) return { error: "Title cannot be blank." };
    payload.title = trimmed;
  }

  if (input.work_summary !== undefined) {
    const trimmed = input.work_summary.trim();
    if (!trimmed) return { error: "Work summary cannot be blank." };
    payload.work_summary = trimmed;
  }

  if (input.entry_date !== undefined) {
    payload.entry_date = input.entry_date.trim();
  }

  if (input.challenges !== undefined) {
    payload.challenges = input.challenges?.trim() || null;
  }

  if (input.lessons_learned !== undefined) {
    payload.lessons_learned = input.lessons_learned?.trim() || null;
  }

  if (input.project_id !== undefined) {
    if (!(await ownsProject(supabase, user.id, input.project_id))) return { error: "Project not found." };
    payload.project_id = input.project_id || null;
  }

  if (input.category !== undefined) {
    payload.category = input.category.trim() || "General";
  }

  if (input.duration_minutes !== undefined) {
    payload.duration_minutes =
      input.duration_minutes && input.duration_minutes > 0
        ? Number(input.duration_minutes)
        : null;
  }

  const { data, error } = await supabase
    .from("work_logs")
    .update(payload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select(WORK_LOG_SELECT)
    .single();

  if (error) {
    console.error("Error updating work log in Supabase:", error.message);
    return { error: error.message };
  }

  revalidatePath("/work-logs");
  revalidatePath("/");

  const updated = toWorkLog(data);

  return { data: updated };
}

export async function deleteWorkLog(id: string): Promise<{ success: boolean; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { success: false, error: "Unauthorized." };
  }

  const { error } = await supabase
    .from("work_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting work log:", error.message);
    return { success: false, error: error.message };
  }

  revalidatePath("/work-logs");
  revalidatePath("/");
  return { success: true };
}
