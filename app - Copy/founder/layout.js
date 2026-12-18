import { redirect } from "next/navigation";
import { getUserAndRole } from "@/lib/supabase/server";

export default async function FounderLayout({ children }) {
  // Server-side check only. Never trust a "founder" flag the browser sends —
  // this re-verifies against the admin_users table on every request.
  const { user, isFounder } = await getUserAndRole();
  if (!user) redirect("/login");
  if (!isFounder) redirect("/dashboard");
  return <div className="app">{children}</div>;
}
