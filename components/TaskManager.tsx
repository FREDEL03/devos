"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  Plus,
  Image as ImageIcon,
} from "./icons";
import { Task, TaskStatus, Project, toTask } from "./types";
import { TaskModal } from "./TaskModal";
import { TaskBoard } from "./TaskBoard";
import { TaskDetailModal } from "./TaskDetailModal";
import { ScreenshotUploadModal } from "./ScreenshotUploadModal";
import { TaskReviewModal, DraftTask } from "./TaskReviewModal";
import { toast } from "./Toast";
import { confirmDialog } from "./ConfirmDialog";
import {
  createTask,
  updateTask,
  deleteTask,
  TaskInput,
} from "@/app/tasks/actions";

interface TaskManagerProps {
  initialTasks: Task[];
  projects?: { id: string; name: string }[] | Project[];
  onTasksChange?: (updatedTasks: Task[]) => void;
  openImportOnMount?: boolean;
}

export function TaskManager({
  initialTasks,
  projects = [],
  onTasksChange,
  openImportOnMount = false,
}: TaskManagerProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);

  // Screenshot import state
  const [isScreenshotModalOpen, setIsScreenshotModalOpen] = useState(openImportOnMount);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [draftTasks, setDraftTasks] = useState<DraftTask[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSavingTasks, setIsSavingTasks] = useState(false);

  // Task detail modal
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [isPending, startTransition] = useTransition();

  // Notify the parent after every committed change (avoids stale-closure snapshots).
  useEffect(() => {
    onTasksChange?.(tasks);
  }, [tasks, onTasksChange]);

  // Handlers
  const handleCreateOrUpdateTask = async (data: TaskInput) => {
    if (editingTask) {
      // Optimistic update
      const original = tasks.find((t) => t.id === editingTask.id);
      setTasks((prev) =>
        prev.map((t) =>
        t.id === editingTask.id
          ? {
              ...t,
              title: data.title,
              description: data.description,
              priority: data.priority || t.priority,
              status: data.status || t.status,
              completed: data.status === "completed",
              due_date: data.due_date,
              dueDate: data.due_date || undefined,
            }
          : t
        )
      );

      const res = await updateTask(editingTask.id, data);
      if (res?.error) {
        toast.error("Failed to update task", { description: res.error });
        // revert only this task
        if (original) setTasks((prev) => prev.map((t) => (t.id === original.id ? original : t)));
        return { error: res.error };
      }
      toast.success("Task updated", { description: `Changes to "${data.title}" were saved.` });
    } else {
      // Server create
      const res = await createTask(data);
      if (res?.error) {
        toast.error("Failed to create task", { description: res.error });
        return { error: res.error };
      }
      if (res?.data) {
        const created = toTask(res.data);
        setTasks((prev) => [created, ...prev]);
        toast.success("Task created", { description: `"${created.title}" added to your workspace.` });
      }
    }
  };

  const handleToggleComplete = async (id: string, currentCompleted: boolean) => {
    const nextCompleted = !currentCompleted;
    const nextStatus: TaskStatus = nextCompleted ? "completed" : "todo";

    // Optimistic update
    const original = tasks.find((t) => t.id === id);
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: nextCompleted, status: nextStatus } : t))
    );

    startTransition(async () => {
      const res = await updateTask(id, { completed: nextCompleted, status: nextStatus });
      if (res?.error) {
        toast.error("Failed to update task", { description: res.error });
        if (original) setTasks((prev) => prev.map((t) => (t.id === id ? original : t)));
      } else {
        toast.info(nextCompleted ? "Task marked completed" : "Task reopened");
      }
    });
  };

  const handleDeleteTask = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const confirmed = await confirmDialog({
      title: target ? `Delete "${target.title}"?` : "Delete task?",
      description: "This task will be permanently removed from your workspace. This action cannot be undone.",
      confirmText: "Delete Task",
      cancelText: "Cancel",
      variant: "destructive",
      onConfirm: async () => {
        const res = await deleteTask(id);
        if (res?.error) {
          throw new Error(res.error);
        }
      },
    });

    if (confirmed) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast.success("Task deleted", { description: "The task was successfully removed." });
    }
  };

  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleOpenCreate = () => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  // Task detail functions
  const handleOpenTaskDetail = (task: Task) => {
    setDetailTask(task);
    setIsDetailModalOpen(true);
  };

  const handleTaskUpdate = (updatedTask: Task) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
    );
    setDetailTask((d) => (d?.id === updatedTask.id ? updatedTask : d));
  };

  const handleTaskDelete = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // Screenshot import functions
  const handleOpenScreenshotImport = () => {
    setIsModalOpen(false); // close task modal
    setIsScreenshotModalOpen(true);
  };

  const handleAnalyzeScreenshot = async (file: File) => {
    setIsAnalyzing(true);
    try {
      // Convert to base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const response = await fetch("/api/ai/screenshot-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          imageMimeType: file.type,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze screenshot");
      }

      // Convert to draft tasks; embed the image in the first draft only
      const drafts: DraftTask[] = (data.tasks ?? []).map((task: any, i: number) => ({
        title: task.title,
        description: task.description,
        priority: task.priority,
        due_date: task.due_date,
        selected: true,
        imageBase64: i === 0 ? base64 : undefined,
        imageMimeType: i === 0 ? file.type : undefined,
      }));

      if (drafts.length === 0) {
        toast.info("No tasks detected", {
          description: "The AI couldn't find clear tasks in this screenshot. Try a clearer image.",
        });
        setIsScreenshotModalOpen(false);
        return;
      }

      setDraftTasks(drafts);
      setIsScreenshotModalOpen(false);
      setIsReviewModalOpen(true);
      toast.success("Screenshot analyzed", {
        description: `Found ${drafts.length} potential tasks`,
      });
    } catch (err: any) {
      console.error("Screenshot analysis error:", err);
      toast.error("Analysis failed", {
        description: err.message || "Could not process screenshot",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveDraftTasks = async (tasksToSave: DraftTask[]) => {
    setIsSavingTasks(true);
    const saved = new Set<DraftTask>();
    try {
      for (const draft of tasksToSave) {
        // Embed image in description if present
        let finalDescription = draft.description || "";
        if (draft.imageBase64 && draft.imageMimeType) {
          const imageMarkdown = `\n\n![Uploaded Image](${draft.imageBase64})`;
          finalDescription = finalDescription ? finalDescription + imageMarkdown : imageMarkdown.trim();
        }
        const input: TaskInput = {
          title: draft.title,
          description: finalDescription || undefined,
          priority: draft.priority,
          due_date: draft.due_date,
        };
        const res = await createTask(input);
        if (res?.error) {
          throw new Error(`Failed to create task "${draft.title}": ${res.error}`);
        }
        if (res?.data) {
          setTasks((prev) => [toTask(res.data!), ...prev]);
          saved.add(draft);
        }
      }

      toast.success("Tasks imported", {
        description: `Added ${saved.size} tasks to your list`,
      });

      setIsReviewModalOpen(false);
      setDraftTasks([]);
    } catch (err: any) {
      console.error("Failed to save tasks:", err);
      // drop already-saved drafts so a retry doesn't duplicate them
      setDraftTasks((prev) => prev.filter((d) => !saved.has(d)));
      toast.error("Import failed", {
        description: err.message || "Some tasks could not be saved",
      });
    } finally {
      setIsSavingTasks(false);
    }
  };

  // Statistics counters
  const totalCount = tasks.length;

  return (
    <div className="space-y-6">
      {/* Top Banner / Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <span>Task Management</span>
            <span className="rounded-full bg-violet-500/10 border border-violet-500/20 px-2.5 py-0.5 text-xs text-violet-400 font-mono">
              {totalCount} total
            </span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Real-time PostgreSQL tasks synchronized with Supabase
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            onClick={handleOpenCreate}
            data-new-task-btn
            className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-violet-700/30 hover:bg-violet-500 active:scale-98 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>


      {/* Task Display */}
      <TaskBoard
        tasks={tasks}
        projects={projects}
        onTasksChange={setTasks}
        onOpenTaskDetail={handleOpenTaskDetail}
      />

      {/* Modal dialog for create/edit */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleCreateOrUpdateTask}
        initialTask={editingTask}
        projects={projects}
        onImportImage={handleOpenScreenshotImport}
      />

      {/* Screenshot upload modal */}
      <ScreenshotUploadModal
        isOpen={isScreenshotModalOpen}
        onClose={() => setIsScreenshotModalOpen(false)}
        onAnalyze={handleAnalyzeScreenshot}
        isAnalyzing={isAnalyzing}
      />

      {/* Task review modal */}
      <TaskReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        draftTasks={draftTasks}
        onDraftTasksChange={setDraftTasks}
        onSave={handleSaveDraftTasks}
        isSaving={isSavingTasks}
      />

      {/* Task detail modal */}
      <TaskDetailModal
        isOpen={isDetailModalOpen}
        task={detailTask}
        projects={projects}
        onClose={() => setIsDetailModalOpen(false)}
        onTaskUpdate={handleTaskUpdate}
        onTaskDelete={handleTaskDelete}
      />
    </div>
  );
}
