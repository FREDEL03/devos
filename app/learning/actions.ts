"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { LearningEntry, LearningCategory, LearningStatus } from "@/components/types";
import { logActivity } from "@/lib/activity/logger";

export interface LearningEntryInput {
  title: string;
  description?: string | null;
  category: LearningCategory | string;
  status: LearningStatus | string;
  target_date?: string | null;
  level?: "Beginner" | "Intermediate" | "Advanced" | "Exploratory";
  mastery_percentage?: number;
  notes?: string | null;
}

const STATUSES = ["To Learn", "In Progress", "Completed", "Reviewing"];
const LEVELS = ["Beginner", "Intermediate", "Advanced", "Exploratory"];

function validateInput(input: Partial<LearningEntryInput>) {
  if (input.status !== undefined && !STATUSES.includes(input.status)) return "Invalid status.";
  if (input.level !== undefined && !LEVELS.includes(input.level)) return "Invalid level.";
  if (input.category !== undefined && (typeof input.category !== "string" || !input.category.trim())) return "Invalid category.";
  if (input.mastery_percentage !== undefined && !Number.isFinite(input.mastery_percentage)) return "Invalid mastery percentage.";
  return null;
}

function toEntry(row: any): LearningEntry {
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title || row.topic || "Untitled Topic",
    topic: row.topic || row.title || "Untitled Topic",
    description: row.description || null,
    category: row.category || "General",
    status: row.status || (row.mastery_percentage >= 100 ? "Completed" : "In Progress"),
    target_date: row.target_date || null,
    level: row.level || "Intermediate",
    mastery_percentage: typeof row.mastery_percentage === "number" ? row.mastery_percentage : 0,
    notes: row.notes || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function getLearningEntries(): Promise<LearningEntry[]> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("learning_entries")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching learning entries:", error.message);
    throw new Error(error.message);
  }

  return (data || []).map(toEntry);
}

export async function createLearningEntry(
  input: LearningEntryInput
): Promise<{ data?: LearningEntry; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { error: "You must be signed in to add learning topics." };
  }

  const trimmedTitle = input.title?.trim();
  if (!trimmedTitle) {
    return { error: "Topic title is required." };
  }

  const inputError = validateInput(input);
  if (inputError) return { error: inputError };

  const mastery = Math.min(
    100,
    Math.max(0, typeof input.mastery_percentage === "number" ? input.mastery_percentage : 0)
  );

  const payload = {
    user_id: user.id,
    title: trimmedTitle,
    topic: trimmedTitle,
    description: input.description?.trim() || null,
    category: input.category?.trim() || "General",
    status: input.status || (mastery === 100 ? "Completed" : "In Progress"),
    target_date: input.target_date?.trim() || null,
    level: input.level || "Intermediate",
    mastery_percentage: mastery,
    notes: input.notes?.trim() || null,
  };

  const { data, error } = await supabase
    .from("learning_entries")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("Error creating learning entry in Supabase:", error.message);
    return { error: error.message };
  }

  revalidatePath("/learning");
  revalidatePath("/");

  const created = toEntry(data);

  await logActivity({
    action: "learning.created",
    entityType: "learning",
    entityId: created.id,
    description: `Created learning goal "${created.title}"`,
    metadata: { title: created.title, category: created.category, status: created.status },
  });

  return { data: created };
}

export async function updateLearningEntry(
  id: string,
  input: Partial<LearningEntryInput>
): Promise<{ data?: LearningEntry; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { error: "You must be signed in to update a learning topic." };
  }

  const inputError = validateInput(input);
  if (inputError) return { error: inputError };

  const payload: Record<string, any> = {};

  if (input.title !== undefined) {
    const trimmed = input.title.trim();
    if (!trimmed) return { error: "Topic title cannot be empty." };
    payload.title = trimmed;
    payload.topic = trimmed;
  }

  if (input.description !== undefined) {
    payload.description = input.description?.trim() || null;
  }

  if (input.category !== undefined) {
    payload.category = input.category.trim();
  }

  if (input.status !== undefined) {
    payload.status = input.status;
  }

  if (input.target_date !== undefined) {
    payload.target_date = input.target_date?.trim() || null;
  }

  if (input.level !== undefined) {
    payload.level = input.level;
  }

  if (input.mastery_percentage !== undefined) {
    const m = Math.min(100, Math.max(0, Number(input.mastery_percentage)));
    payload.mastery_percentage = m;
    if (m === 100 && (!input.status || input.status === "In Progress")) {
      payload.status = "Completed";
    }
  }

  if (input.notes !== undefined) {
    payload.notes = input.notes?.trim() || null;
  }

  const { data, error } = await supabase
    .from("learning_entries")
    .update(payload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) {
    console.error("Error updating learning entry in Supabase:", error.message);
    return { error: error.message };
  }

  revalidatePath("/learning");
  revalidatePath("/");

  const updated = toEntry(data);

  const isCompleted = updated.status === "Completed" && input.status === "Completed";
  await logActivity({
    action: isCompleted ? "learning.completed" : "learning.updated",
    entityType: "learning",
    entityId: id,
    description: isCompleted
      ? `Completed learning goal "${updated.title}"`
      : `Updated learning goal "${updated.title}"`,
    metadata: {
      title: updated.title,
      status: updated.status,
      mastery_percentage: updated.mastery_percentage,
    },
  });

  return { data: updated };
}

export async function deleteLearningEntry(id: string): Promise<{ success: boolean; error?: string }> {
  const { supabase, user } = await requireUser();

  if (!user) {
    return { success: false, error: "Unauthorized." };
  }

  const { error } = await supabase
    .from("learning_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting learning entry:", error.message);
    return { success: false, error: error.message };
  }

  revalidatePath("/learning");
  revalidatePath("/");

  await logActivity({
    action: "learning.deleted",
    entityType: "learning",
    entityId: id,
    description: "Deleted a learning goal",
  });

  return { success: true };
}
