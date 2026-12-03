import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/auth";
import { isAdminEmail } from "./emails";

/**
 * Admin = signed in, email confirmed, no pending email change, and allowlisted.
 * Deploy requirement: Supabase "Confirm email" and "Secure email change" must be ON,
 * otherwise someone could register or switch to the owner's address.
 */
async function getAdminUser() {
  const { user } = await requireUser();
  return user && user.email_confirmed_at && !user.new_email && isAdminEmail(user.email) ? user : null;
}

export async function requireAdmin() {
  const user = await getAdminUser();
  if (!user) notFound();
  return user;
}

export async function isCurrentUserAdmin() {
  return (await getAdminUser()) !== null;
}
