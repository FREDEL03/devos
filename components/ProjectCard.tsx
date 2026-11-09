"use client";

import React from "react";
import { FolderGit2, Pencil, Trash2, Archive } from "./icons";
import { Project, ProjectStatus } from "./types";

interface ProjectCardProps {
  project: Project;
  onEdit: (project: Project) => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
}

const STATUS_BADGE: Record<ProjectStatus, string> = {
  Planning: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  "In Progress": "bg-violet-500/10 text-violet-400 border-violet-500/20",
  Review: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Archived: "bg-zinc-800 text-zinc-400 border-zinc-700",
};

const iconBtn =
  "rounded p-1.5 text-zinc-500 hover:bg-white/5 transition-colors";

// Compact list row (portfolio-style), one project per line.
export function ProjectCard({ project, onEdit, onArchive, onDelete }: ProjectCardProps) {
  const stack =
    project.technology_stack || project.technologies || project.technology || [];

  return (
    <div className="group flex flex-col gap-3 rounded-xl border border-white/5 bg-[#121217] px-4 py-3.5 transition-colors hover:border-violet-500/30 hover:bg-[#16161d] sm:flex-row sm:items-center sm:gap-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/5 bg-zinc-900 text-zinc-400 transition-colors group-hover:border-violet-500/30 group-hover:text-violet-400">
        <FolderGit2 className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-semibold text-zinc-100">{project.name}</h3>
          <span
            className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[project.status]}`}
          >
            {project.status}
          </span>
        </div>
        {project.description && (
          <p className="mt-0.5 truncate text-xs text-zinc-400">{project.description}</p>
        )}
        {stack.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {stack.map((tech) => (
              <span
                key={tech}
                className="rounded border border-white/5 bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400"
              >
                {tech}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex w-full items-center gap-2 sm:w-32 sm:shrink-0">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full rounded-full ${
              project.status === "Completed"
                ? "bg-emerald-500"
                : "bg-gradient-to-r from-violet-600 to-indigo-500"
            }`}
            style={{ width: `${project.progress}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-zinc-300">{project.progress}%</span>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          onClick={() => onEdit(project)}
          className={`${iconBtn} hover:text-zinc-200`}
          title="Edit project"
          aria-label="Edit project"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        {project.status !== "Archived" && (
          <button
            onClick={() => onArchive(project.id)}
            className={`${iconBtn} hover:text-amber-300`}
            title="Archive project"
            aria-label="Archive project"
          >
            <Archive className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          onClick={() => onDelete(project.id)}
          className={`${iconBtn} hover:text-rose-400`}
          title="Delete project"
          aria-label="Delete project"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
