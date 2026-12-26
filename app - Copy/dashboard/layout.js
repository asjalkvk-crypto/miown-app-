import { redirect } from "next/navigation";
import { createClient, getUserAndRole } from "@/lib/supabase/server";
import ClientShell from "./client-shell";

export default async function DashboardLayout({ children }) {
  const { user, isFounder } = await getUserAndRole();
  if (!user) redirect("/login");

  const supabase = createClient();
  // These three don't depend on each other, so run them in parallel instead
  // of one-after-another — cuts the per-navigation wait roughly to a third.
  const [{ data: profile }, { data: settings }, { data: announcements }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("app_settings").select("*").maybeSingle(),
    supabase.from("announcements").select("*").eq("published", true).order("created_at", { ascending: false }).limit(3),
  ]);

  if (profile?.status === "suspended") {
    return (
      <div className="auth-wrap">
        <div className="panel banner bad">
          <h1>Account suspended</h1>
          <p>Your account has been suspended by MIOWN. Contact support if you believe this is a mistake.</p>
        </div>
      </div>
    );
  }
  if (settings?.maintenance_mode && !isFounder) {
    return (
      <div className="auth-wrap">
        <div className="panel">
          <h1>{settings.app_name || "MIOWN"}</h1>
          <p className="muted">{settings.maintenance_message || "Briefly down for maintenance. Back soon."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {announcements?.map(a => (
        <div key={a.id} className="banner" style={{ marginBottom: 14 }}>
          <b>{a.title}</b>
          <p style={{ marginTop: 4 }}>{a.body}</p>
        </div>
      ))}
      <ClientShell isFounder={isFounder}>{children}</ClientShell>
    </div>
  );
}
