export type Priority = "High" | "Medium" | "Low";
export type TaskStatus = "todo" | "in_progress" | "review" | "completed";
export type ProjectStatus = "Planning" | "In Progress" | "Review" | "Completed" | "Archived";

export interface Task {
  id: string;
  user_id?: string;
  title: string;
  description?: string | null;
  project?: string;
  project_id?: string | null;
  status?: TaskStatus;
  priority: Priority;
  completed: boolean;
  dueDate?: string;
  due_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Project {
  id: string;
  user_id?: string;
  name: string;
  description: string | null;
  technologies?: string[];
  technology_stack?: string[];
  technology?: string[]; // backwards compatibility with initial mock
  progress: number;
  status: ProjectStatus;
  start_date?: string | null;
  target_date?: string | null;
  created_at?: string;
  updated_at?: string;
  tasks_count?: number;
  completed_tasks_count?: number;
}

export interface CodeSnippet {
  id: string;
  user_id?: string;
  title: string;
  description?: string | null;
  language: string;
  code: string;
  tags?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface WorkLog {
  id: string;
  user_id?: string;
  project_id?: string | null;
  entry_date: string;
  title: string;
  work_summary: string;
  challenges?: string | null;
  lessons_learned?: string | null;
  category?: string;
  duration_minutes?: number | null;
  logged_at?: string;
  created_at?: string;
  updated_at?: string;
  project?: {
    id: string;
    name: string;
  } | null;
}

export type LearningCategory =
  | "Laravel"
  | "Next.js"
  | "React"
  | "TypeScript"
  | "SQL"
  | "AI Integration"
  | "Software Engineering"
  | "DevOps"
  | "Other";

export type LearningStatus = "To Learn" | "In Progress" | "Completed" | "Reviewing";

export interface LearningEntry {
  id: string;
  user_id?: string;
  title: string;
  topic?: string;
  description?: string | null;
  category: LearningCategory | string;
  status: LearningStatus | string;
  target_date?: string | null;
  level?: "Beginner" | "Intermediate" | "Advanced" | "Exploratory";
  mastery_percentage?: number;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}



export type GitChangeType =
  | "feat"
  | "fix"
  | "refactor"
  | "perf"
  | "chore"
  | "docs"
  | "test"
  | "ci"
  | "style";

export interface GitTemplate {
  id: string;
  user_id?: string;
  name: string;
  change_type: GitChangeType | string;
  branch_prefix?: string;
  commit_template?: string;
  pr_title_template?: string;
  pr_description_template?: string;
  created_at?: string;
  updated_at?: string;
}

export type NavTab =
  | "Dashboard"
  | "Tasks"
  | "Projects"
  | "Code Snippets"
  | "Git Toolkit"
  | "AI Assistant"
  | "Activity Log"
  | "Learning Tracker"
  | "Settings";

export type ThemeMode = "dark" | "light" | "system";
export type AccentColor = "violet" | "indigo" | "emerald" | "blue" | "amber" | "rose";
export type DateFormatOption = "YYYY-MM-DD" | "MM/DD/YYYY" | "DD/MM/YYYY";
export type TimeFormatOption = "12h" | "24h";
export type TaskViewOption = "List" | "Grid";
export type TaskSortOption = "priority" | "due_date" | "created_at" | "title";
export type AIResponseStyle = "concise" | "balanced" | "detailed";

export interface UserSettings {
  user_id?: string;
  theme: ThemeMode;
  accent_color: AccentColor;
  date_format: DateFormatOption;
  time_format: TimeFormatOption;
  preferred_language: string;
  default_task_priority: Priority;
  default_task_view: TaskViewOption;
  default_task_sort: TaskSortOption;
  default_landing: string;
  response_style: AIResponseStyle;
  sidebar_collapsed: boolean;
  compact_density: boolean;
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: "dark",
  accent_color: "violet",
  date_format: "YYYY-MM-DD",
  time_format: "12h",
  preferred_language: "TypeScript",
  default_task_priority: "Medium",
  default_task_view: "List",
  default_task_sort: "priority",
  default_landing: "Dashboard",
  response_style: "balanced",
  sidebar_collapsed: false,
  compact_density: false,
};

export function isOverdue(t: Task): boolean {
  const due = (t.due_date || t.dueDate || "").slice(0, 10);
  if (!due || t.completed) return false;
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return due < today;
}

export interface UserDataStats {
  tasksCount: number;
  projectsCount: number;
  snippetsCount: number;
  workLogsCount: number;
  learningEntriesCount: number;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}


// DB row -> UI model mappers (shared by dashboard and managers)
export const toTask = (r: Omit<Task, "priority" | "status" | "dueDate"> & { priority: string; status: string }): Task => ({
  ...r,
  priority: r.priority as Priority,
  status: r.status as TaskStatus,
  dueDate: r.due_date || undefined,
});

export const toSnippet = (r: Omit<CodeSnippet, "tags"> & { tags?: string[] | null }): CodeSnippet => ({
  ...r,
  tags: r.tags || [],
});
