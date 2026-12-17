import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import UsersTable from "./users-table";
import SettingsForm from "./settings-form";
import FlagsList from "./flags-list";
import AnnouncementsManager from "./announcements-manager";
import LibraryManager from "./library-manager";

export default async function FounderPage() {
  const supabase = createClient();
  // Only account-level columns — never budget, tagline, focus, or lock_hash.
  const { data: profiles } = await supabase.from("profiles").select("id,name,status,created_at").order("created_at", { ascending: false });
  const { data: settings } = await supabase.from("app_settings").select("*").maybeSingle();
  const { data: flags } = await supabase.from("feature_flags").select("*").order("key");
  const { data: announcements } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
  const { data: libBooks } = await supabase.from("library_books").select("*").order("created_at", { ascending: false });
  const { data: libTracks } = await supabase.from("library_tracks").select("*").order("created_at", { ascending: false });
  const { data: libLinks } = await supabase.from("library_links").select("*").order("created_at", { ascending: false });

  const total = profiles?.length || 0;
  const last30 = profiles?.filter(p => new Date(p.created_at) > new Date(Date.now() - 30 * 86400000)).length || 0;
  const suspended = profiles?.filter(p => p.status === "suspended").length || 0;

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Founder dashboard</h1>
        <Link className="btn ghost small" href="/dashboard">Back to app</Link>
      </div>

      <div className="stats" style={{ margin: "16px 0" }}>
        <div className="stat"><b>{total}</b><span>registered users</span></div>
        <div className="stat"><b>{last30}</b><span>new in 30 days</span></div>
        <div className="stat"><b>{suspended}</b><span>suspended</span></div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h2>Users</h2>
        <p className="small muted">Private notes, financial records and memories are never shown here — only account-level info.</p>
        <UsersTable profiles={profiles || []} />
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h2>App settings</h2>
        <SettingsForm settings={settings} />
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h2>Feature flags</h2>
        <p className="small muted">Flags for features not yet built (AI, Team spaces, Discover, Play) are included now so turning them on later needs no redeploy — only flip once that feature actually ships.</p>
        <FlagsList flags={flags || []} />
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <h2>Announcements</h2>
        <AnnouncementsManager announcements={announcements || []} />
      </div>

      <div className="panel">
        <h2>Library</h2>
        <p className="small muted">Books link out to free sources — we never host copyrighted files. Music must be your own or already licensed (uploaded, or linked to a licensed host). Links can point anywhere, YouTube included.</p>
        <LibraryManager books={libBooks || []} tracks={libTracks || []} links={libLinks || []} />
      </div>
    </div>
  );
}
