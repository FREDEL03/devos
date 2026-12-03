"use client";

import { useRouter } from "next/navigation";
import type { AdminUser } from "@/app/admin/actions";
import { setUserBanned, deleteUser } from "@/app/admin/actions";
import { confirmDialog } from "./ConfirmDialog";
import { toast } from "./Toast";

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "Never");

interface RunOptions {
  title: string;
  description: string;
  confirmText: string;
  ok: string;
  act: () => Promise<{ error?: string }>;
}

export function AdminUsersTable({ users }: { users: AdminUser[] }) {
  const router = useRouter();

  const run = async (opts: RunOptions) => {
    const done = await confirmDialog({
      title: opts.title,
      description: opts.description,
      confirmText: opts.confirmText,
      variant: "destructive",
      onConfirm: async () => {
        const res = await opts.act();
        if (res.error) return { error: res.error };
      },
    });
    if (done) {
      toast.success(opts.ok);
      router.refresh();
    }
  };

  if (!users.length) {
    return <p className="rounded-lg border border-white/5 p-6 text-sm text-zinc-400">No users yet.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-white/5">
      <table className="w-full text-left text-sm">
        <thead className="bg-white/[0.03] text-xs uppercase text-zinc-500">
          <tr>
            <th className="px-3 py-2">Email</th>
            <th className="px-3 py-2">Signed up</th>
            <th className="px-3 py-2">Last login</th>
            <th className="px-3 py-2 text-right">Tasks</th>
            <th className="px-3 py-2 text-right">Projects</th>
            <th className="px-3 py-2 text-right">Snippets</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="px-3 py-2">
                {u.email ?? "(no email)"}
                {u.isAdmin && (
                  <span className="ml-2 rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] text-violet-400">admin</span>
                )}
                {u.banned && (
                  <span className="ml-2 rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] text-rose-400">banned</span>
                )}
              </td>
              <td className="px-3 py-2 text-zinc-400">{fmt(u.createdAt)}</td>
              <td className="px-3 py-2 text-zinc-400">{fmt(u.lastSignInAt)}</td>
              <td className="px-3 py-2 text-right">{u.tasks}</td>
              <td className="px-3 py-2 text-right">{u.projects}</td>
              <td className="px-3 py-2 text-right">{u.snippets}</td>
              <td className="px-3 py-2 text-right whitespace-nowrap">
                <button
                  disabled={u.isAdmin}
                  onClick={() =>
                    run({
                      title: u.banned ? "Unban this user?" : "Ban this user?",
                      description: u.banned
                        ? `${u.email} will be able to sign in again.`
                        : `${u.email} will be blocked from signing in.`,
                      confirmText: u.banned ? "Unban" : "Ban",
                      ok: u.banned ? "User unbanned" : "User banned",
                      act: () => setUserBanned(u.id, !u.banned),
                    })
                  }
                  className="mr-2 rounded px-2 py-1 text-xs text-amber-400 hover:bg-amber-500/10 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  {u.banned ? "Unban" : "Ban"}
                </button>
                <button
                  disabled={u.isAdmin}
                  onClick={() =>
                    run({
                      title: "Delete this user?",
                      description: `${u.email} and all their tasks, projects, snippets and logs will be permanently deleted.`,
                      confirmText: "Delete",
                      ok: "User deleted",
                      act: () => deleteUser(u.id),
                    })
                  }
                  className="rounded px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
