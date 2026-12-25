import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function LandingPage() {
  const supabase = createClient();
  const { data: settings } = await supabase.from("app_settings").select("*").maybeSingle();
  const appName = settings?.app_name || "MIOWN";
  const welcome = settings?.welcome_message || "Your life, your way.";

  if (settings?.maintenance_mode) {
    return (
      <div className="auth-wrap">
        <div className="panel">
          <h1>{appName}</h1>
          <p className="muted">{settings.maintenance_message || "Briefly down for maintenance. Back soon."}</p>
        </div>
      </div>
    );
  }

  // Tells Google the site name
  const siteInfo = { "@context": "https://schema.org", "@type": "WebSite", name: "MIOWN", url: "https://miown-live.vercel.app/" };

  return (
    <div className="auth-wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteInfo) }} />
      <div>
        <h1>{appName}</h1>
        <p className="muted" style={{ marginTop: 10 }}>{welcome}</p>
      </div>
      <div className="panel">
        <p>Notes, memories, plans, money and growth, all in one calm place — with your own private account.</p>
        <div className="row">
          <Link className="btn" href="/signup">Create account</Link>
          <Link className="btn ghost" href="/login">Log in</Link>
        </div>
      </div>
    </div>
  );
}
