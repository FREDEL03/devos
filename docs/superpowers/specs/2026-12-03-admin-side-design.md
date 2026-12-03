# Admin side design (approved by user 2026-12-03)

## Intent
The app will be published (Vercel) and used by outside testers. The owner needs to see who signs up, how the app is used, what fails, and to ban or delete test accounts.

## Goals
- `/admin`: totals (users, tasks, projects, snippets, AI calls), sign-ups in the last 7 days.
- `/admin/users`: list (email, sign-up date, last login, item counts); ban, unban, delete (with all their data).
- `/admin/activity`: feed of all users' activity: user email, action, entity type, time.
- Sidebar "Admin" link visible only to admins.

## Non-goals / anti-goals
- Reading the content of users' data (titles, descriptions, snippets, metadata). Counts and metadata only.
- Multiple roles, impersonation, emailing users.
- Never expose the service-role key to the browser.

## Constraints
- Admin = email in `ADMIN_EMAILS` env (comma separated), checked on the server from `auth.getUser()` before every admin page and action. Non-admin gets 404.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only (no `NEXT_PUBLIC_`), set in Vercel env.
- Admin cannot ban or delete self or another admin.

## Approaches
1. **Server-only admin client with service-role key (chosen).** Small, no DB policy changes, content stays unreadable because queries only count or select metadata.
2. Admin RLS policies: would let admin read all content, needs migration, larger blast radius. Rejected (conflicts with privacy choice).
3. `profiles.role` flag: users can update their own profile, so they could make themselves admin. Rejected.

## Left to the builder
File layout, pagination size (users list), exact stat queries, styling consistent with existing pages. Activity feed hides `description` and `metadata` (my call, because descriptions can contain task titles).
