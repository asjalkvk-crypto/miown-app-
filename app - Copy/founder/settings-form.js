"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SettingsForm({ settings }) {
  const supabase = createClient();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [maint, setMaint] = useState(!!settings?.maintenance_mode);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const f = e.target;
    await supabase.from("app_settings").update({
      app_name: f.app_name.value,
      welcome_message: f.welcome_message.value,
      maintenance_mode: maint,
      maintenance_message: f.maintenance_message.value,
    }).eq("id", true);
    setBusy(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
      <label className="fld"><span>App name</span><input name="app_name" defaultValue={settings?.app_name || "MIOWN"} /></label>
      <label className="fld"><span>Welcome message (shown on the landing page)</span><input name="welcome_message" defaultValue={settings?.welcome_message || ""} /></label>
      <button type="button" className={`switch ${maint ? "on" : ""}`} onClick={() => setMaint(m => !m)} style={{ marginTop: 4 }}>
        <i />Maintenance mode (signs everyone except you out of the app temporarily)
      </button>
      <label className="fld"><span>Maintenance message</span><input name="maintenance_message" defaultValue={settings?.maintenance_message || ""} /></label>
      <button className="btn small" type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      {saved && <span className="ok small">Saved — everyone sees this immediately, no redeploy needed.</span>}
    </form>
  );
}
