# Admin Side Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the owner a private `/admin` area (stats, users with ban/delete, activity feed) before publishing the app to testers.

**Architecture:** Admin = signed-in, email-confirmed user whose email is in the `ADMIN_EMAILS` env var, checked on the server. Admin pages and server actions use a server-only Supabase client with the service-role key; queries only count or select metadata columns.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` before touching Next code), Supabase (`@supabase/supabase-js` admin API), Tailwind 4, existing `confirmDialog` and `toast`.

**Spec:** `docs/superpowers/specs/2026-12-03-admin-side-design.md`

## Global Constraints

- `ADMIN_EMAILS`: comma separated, compared case-insensitively and trimmed.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only, never `NEXT_PUBLIC_`, never imported from a `'use client'` file.
- Non-admin (or signed-out) visiting `/admin/*` gets 404. Every admin server action re-checks admin; never trust the client.
- Counts and metadata only: never select `description`, `metadata`, titles or content columns.
- Admin cannot ban or delete themselves or any other admin.
- Do not use `profiles.role` for admin checks.

## Review Focus

- `ADMIN_EMAILS` unset or empty: nobody is admin.
- Email with different case or surrounding spaces still matches.
- Unconfirmed email equal to an admin email must NOT be admin (someone could sign up with the owner's address).
- Missing `SUPABASE_SERVICE_ROLE_KEY`: admin pages show a clear error, rest of the app unaffected.
- Banning or deleting self or another admin is rejected server-side.
- Users list with zero users or a page past the end renders an empty state, not a crash.

---

### Task 1: Admin gate and service client

**Files:**
- Create: `lib/admin/emails.ts`, `lib/supabase/admin.ts`, `lib/admin/guard.ts`
- Modify: `tests/critical-checks.ts` (new test block before the final success message)

**Interfaces:**
- Produces:
  - `isAdminEmail(email: string | null | undefined, raw?: string): boolean` (`raw` defaults to `process.env.ADMIN_EMAILS`), in `lib/admin/emails.ts`, no env/Next imports besides `process.env`.
  - `createAdminClient(): SupabaseClient` in `lib/supabase/admin.ts`; throws `Error("Missing SUPABASE_SERVICE_ROLE_KEY")` if unset. Mark file `import "server-only"` only if the package is already installed; otherwise add a comment.
  - `requireAdmin(): Promise<User>` in `lib/admin/guard.ts`: gets the session user via `requireUser()` from `lib/supabase/auth.ts`; if no user, no `email_confirmed_at`, or `!isAdminEmail(user.email)` call `notFound()`; else return the user.
  - `isCurrentUserAdmin(): Promise<boolean>` in `lib/admin/guard.ts`: same checks, returns boolean instead of `notFound()`.

- [ ] **Step 1: Write failing asserts in `tests/critical-checks.ts`** (`[Test 8] Admin email allowlist`): `isAdminEmail("a@x.com","a@x.com, B@x.com")===true`; `isAdminEmail(" b@X.com ","a@x.com,b@x.com")===true`; `isAdminEmail("c@x.com","a@x.com")===false`; `isAdminEmail("a@x.com","")===false`; `isAdminEmail("a@x.com",undefined)===false` (when env unset); `isAdminEmail(null,"a@x.com")===false`.
- [ ] **Step 2: Run `npm test`**, expect failure (module missing).
- [ ] **Step 3: Implement `lib/admin/emails.ts`, `lib/supabase/admin.ts` (uses `createClient` from `@supabase/supabase-js` with `NEXT_PUBLIC_SUPABASE_URL` + service key, `auth: { persistSession: false, autoRefreshToken: false }`), `lib/admin/guard.ts`.**
- [ ] **Step 4: Run `npm test` and `npx tsc --noEmit`**, expect pass and clean.
- [ ] **Step 5: Commit** `feat(admin): admin email gate and service-role client`.

### Task 2: Admin server actions

**Files:**
- Create: `app/admin/actions.ts` (`"use server"`; only async exports)

**Interfaces:**
- Consumes: `requireAdmin`, `createAdminClient`, `logActivity` from `lib/activity/logger.ts`.
- Produces (all call `requireAdmin()` first):
  - `getAdminStats(): Promise<{ users: number; tasks: number; projects: number; snippets: number; aiCalls: number; newUsers7d: number }>`. Counts via `select("id", { count: "exact", head: true })`; `aiCalls` = `activity_logs` rows with `action in ('ai.assistant_used','screenshot.uploaded')`; `newUsers7d` from `auth.admin.listUsers` filtered by `created_at` (shortcut comment: fine below ~1000 users).
  - `type AdminUser = { id: string; email: string | null; createdAt: string; lastSignInAt: string | null; banned: boolean; isAdmin: boolean; tasks: number; projects: number; snippets: number }`
  - `getAdminUsers(page = 1): Promise<{ users: AdminUser[]; hasMore: boolean }>`: `auth.admin.listUsers({ page, perPage: 50 })`; item counts by selecting only `user_id` from tasks/projects/code_snippets `.in("user_id", ids)` and counting in JS (shortcut comment). `banned` from `banned_until` in the future. `isAdmin` via `isAdminEmail`.
  - `type AdminActivity = { id: string; email: string | null; action: string; entityType: string; createdAt: string }`
  - `getAdminActivity(page = 1): Promise<{ items: AdminActivity[]; hasMore: boolean }>`: 50 per page, newest first, selects only `id, user_id, action, entity_type, created_at`; map `user_id` to email via listUsers (users not found show `null`).
  - `setUserBanned(userId: string, banned: boolean): Promise<{ error?: string }>`: rejects when `userId` is the caller or an admin email; uses `auth.admin.updateUserById(userId, { ban_duration: banned ? "876000h" : "none" })`; logs `admin.user_banned` / `admin.user_unbanned` (entityType `"user"`, no email in metadata).
  - `deleteUser(userId: string): Promise<{ error?: string }>`: same guards; `auth.admin.deleteUser(userId)` (all user tables cascade from `auth.users`); logs `admin.user_deleted`.
  - `isAdminAction(): Promise<boolean>`: wraps `isCurrentUserAdmin()` for the Sidebar.
- Also add the three `admin.*` action names to `VALID_ACTIONS` in `tests/activity-self-check.ts`.

- [ ] **Step 1: Implement the actions as specified.** Return `{ error }` objects instead of throwing for ban/delete failures; read actions may throw.
- [ ] **Step 2: Run `npx tsc --noEmit` and `npm test`**, expect clean and pass.
- [ ] **Step 3: Commit** `feat(admin): admin stats, users and activity actions`.

### Task 3: Admin pages

**Files:**
- Create: `app/admin/page.tsx`, `app/admin/users/page.tsx`, `app/admin/activity/page.tsx`, `components/AdminShell.tsx`, `components/AdminUsersTable.tsx`

**Interfaces:**
- Consumes: Task 2 actions and types, `Logo`, `confirmDialog` (`components/ConfirmDialog.tsx`), `toast` (`components/Toast.tsx`).
- Produces: `AdminShell({ active: "overview" | "users" | "activity"; children })` (client-safe layout: DevOS logo, "Admin" title, 3 `Link` tabs, "Back to app" link to `/`); `AdminUsersTable({ users: AdminUser[] })` (client: ban/unban and delete buttons, disabled for `isAdmin` rows, `confirmDialog` before ban and delete, `toast` on result, `router.refresh()` after success).

- [ ] **Step 1: Each `page.tsx` is a server component** that calls `requireAdmin()` first, then loads data in try/catch; on error render a visible message inside `AdminShell` (covers missing service key). Pages accept `searchParams.page` for users and activity with Previous/Next links driven by `hasMore`. Add `export const dynamic = "force-dynamic"` equivalent per the Next 16 docs.
- [ ] **Step 2: Overview** shows 6 stat cards from `getAdminStats`. **Users** shows the table with empty state "No users yet". **Activity** shows a table (time, email, action, entity type) with empty state.
- [ ] **Step 3: Style consistently with existing pages** (dark `bg-[#09090b]`, violet accents, same card classes as `StatCard`).
- [ ] **Step 4: Run `npx tsc --noEmit` and `npx next build`**, expect clean and `/admin`, `/admin/users`, `/admin/activity` listed as dynamic.
- [ ] **Step 5: Manual check** with `npm run dev`: set `ADMIN_EMAILS` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`; admin sees pages; a second non-admin account gets 404; ban then unban a test user; delete a test user.
- [ ] **Step 6: Commit** `feat(admin): admin overview, users and activity pages`.

### Task 4: Sidebar link and docs

**Files:**
- Modify: `components/Sidebar.tsx`, `CLAUDE.md` (Configuration line)

**Interfaces:**
- Consumes: `isAdminAction` from `app/admin/actions.ts`.

- [ ] **Step 1: In `Sidebar`, add `const [isAdmin, setIsAdmin] = useState(false)` and `useEffect(() => { isAdminAction().then(setIsAdmin).catch(() => {}) }, [])`**; when true render an "Admin" `Link` to `/admin` near the other footer actions, styled like existing items. No change to the 9 page clients.
- [ ] **Step 2: Add `ADMIN_EMAILS` and `SUPABASE_SERVICE_ROLE_KEY` (server-only) to the Configuration bullet in `CLAUDE.md`**, and note admin routes under Architecture in one line.
- [ ] **Step 3: Run `npx tsc --noEmit`, `npm test`, `npx next build`**, expect all pass. Confirm the Admin link shows only for the admin account.
- [ ] **Step 4: Commit** `feat(admin): sidebar admin link and docs`.

## Vercel deploy note (for the owner, not a task)

Set `ADMIN_EMAILS` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables (Production), plus the existing Supabase and Gemini vars. Run `supabase/migrations/20261203000000_tasks_status_review.sql` in Supabase first.
