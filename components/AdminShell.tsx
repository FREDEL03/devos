import Link from "next/link";
import Logo from "./Logo";

const TABS = [
  { key: "overview", label: "Overview", href: "/admin" },
  { key: "users", label: "Users", href: "/admin/users" },
  { key: "activity", label: "Activity", href: "/admin/activity" },
] as const;

export function AdminShell({
  active,
  children,
}: {
  active: (typeof TABS)[number]["key"];
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="border-b border-white/5 bg-[#0e0e13]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <Logo className="h-8 w-8" />
            <span className="font-semibold text-white">DevOS Admin</span>
          </div>
          <Link href="/" className="text-xs text-zinc-400 hover:text-white">
            ← Back to app
          </Link>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 px-4">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              className={`border-b-2 px-3 py-2 text-sm ${
                active === t.key
                  ? "border-violet-500 text-white"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

export function AdminError({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
      Could not load admin data: {message}
    </div>
  );
}

export function Pager({ basePath, page, hasMore }: { basePath: string; page: number; hasMore: boolean }) {
  if (page <= 1 && !hasMore) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
      {page > 1 ? (
        <Link href={`${basePath}?page=${page - 1}`} className="hover:text-white">
          ← Previous
        </Link>
      ) : (
        <span />
      )}
      <span>Page {page}</span>
      {hasMore ? (
        <Link href={`${basePath}?page=${page + 1}`} className="hover:text-white">
          Next →
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
