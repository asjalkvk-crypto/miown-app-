"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";
import { compressImage } from "@/lib/compress-image";

export default function ProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [stats, setStats] = useState(null);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    setEmail(user.email);
    const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    setProfile(p);
    await loadStats(user.id);
  }

  async function loadStats(userId) {
    const [{ count: totalTicks }, { data: ticks }, { count: booksFinished }, { count: notesCount }, { count: memoriesCount }] = await Promise.all([
      supabase.from("goal_ticks").select("*", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("goal_ticks").select("tick_date").eq("user_id", userId).order("tick_date", { ascending: false }).limit(90),
      supabase.from("library_progress").select("*", { count: "exact", head: true }).eq("user_id", userId).eq("status", "finished"),
      supabase.from("library_notes").select("*", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("notes").select("*", { count: "exact", head: true }).eq("user_id", userId),
    ]);
    const days = new Set((ticks || []).map(t => t.tick_date));
    let streak = 0;
    for (let i = 0; i < 90; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = localDateStr(d);
      if (days.has(key)) streak++;
      else if (i === 0) continue;
      else break;
    }
    setStats({
      totalTicks: totalTicks || 0, streak, booksFinished: booksFinished || 0,
      readingNotes: notesCount || 0, memories: memoriesCount || 0,
    });
  }

  useEffect(() => { load(); }, []);

  const BADGES = stats ? [
    { id: "first", label: "First tick", icon: "✅", on: stats.totalTicks >= 1 },
    { id: "streak3", label: "3-day streak", icon: "🔥", on: stats.streak >= 3 },
    { id: "streak7", label: "Week streak", icon: "⚡", on: stats.streak >= 7 },
    { id: "ticks30", label: "30 ticks", icon: "🏅", on: stats.totalTicks >= 30 },
    { id: "ticks100", label: "100 ticks", icon: "🏆", on: stats.totalTicks >= 100 },
    { id: "bookworm", label: "Bookworm", icon: "📖", on: stats.booksFinished >= 1 },
    { id: "quoter", label: "Quote collector", icon: "✍️", on: stats.readingNotes >= 5 },
    { id: "memorykeeper", label: "Memory keeper", icon: "🗂️", on: stats.memories >= 10 },
  ] : [];

  async function save(e) {
    e.preventDefault();
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    await supabase.from("profiles").update({
      name: e.target.name.value, tagline: e.target.tagline.value,
    }).eq("id", user.id);
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  }

  async function uploadPhoto(e) {
    const raw = e.target.files?.[0];
    if (!raw) return;
    setUploadingPhoto(true);
    const file = await compressImage(raw, { maxDim: 480, quality: 0.85 });
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/avatar.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) { alert("Couldn't upload that photo: " + error.message); setUploadingPhoto(false); return; }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const avatar_url = `${pub.publicUrl}?t=${Date.now()}`;
    await supabase.from("profiles").update({ avatar_url }).eq("id", user.id);
    setProfile(p => ({ ...p, avatar_url }));
    setUploadingPhoto(false);
  }

  async function logout() { await supabase.auth.signOut(); router.push("/login"); router.refresh(); }

  async function exportData() {
    const res = await fetch("/api/account/export");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "miown-my-data.json"; a.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setBusy(true);
    const res = await fetch("/api/account/delete", { method: "POST" });
    setBusy(false);
    if (res.ok) { router.push("/"); router.refresh(); }
    else alert("Couldn't delete your account. Please try again.");
  }

  if (!profile) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Profile</h1>
      <div className="panel" style={{ margin: "16px 0", alignItems: "center", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{
          width: 84, height: 84, borderRadius: "50%", overflow: "hidden",
          background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 28, border: "1px solid var(--line)",
        }}>
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="Your photo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span>☺</span>
          )}
        </div>
        <label className="btn small ghost" style={{ cursor: "pointer" }}>
          {uploadingPhoto ? "Uploading…" : "Change photo"}
          <input type="file" accept="image/*" onChange={uploadPhoto} style={{ display: "none" }} disabled={uploadingPhoto} />
        </label>
      </div>

      {stats && (
        <div className="panel" style={{ margin: "16px 0" }}>
          <h2>Your stats</h2>
          {stats.streak >= 2 && <span className="streak-pill" style={{ marginBottom: 8, width: "fit-content" }}>🔥 {stats.streak}-day streak</span>}
          <div className="stat-grid">
            <div className="stat-tile"><b>{stats.totalTicks}</b><span>Plans ticked</span></div>
            <div className="stat-tile"><b>{stats.booksFinished}</b><span>Books read</span></div>
            <div className="stat-tile"><b>{stats.readingNotes}</b><span>Quotes saved</span></div>
            <div className="stat-tile"><b>{stats.memories}</b><span>Memories kept</span></div>
          </div>
          <h2 style={{ marginTop: 16 }}>Achievements</h2>
          <div className="badge-row">
            {BADGES.map(b => (
              <div key={b.id} className={`badge ${b.on ? "" : "locked"}`}>
                <div className="badge-ic">{b.icon}</div>
                <span className="badge-lb">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel" style={{ margin: "16px 0" }}>
        <form onSubmit={save} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <label className="fld"><span>Name</span><input name="name" defaultValue={profile.name} /></label>
          <label className="fld"><span>A line about you</span><input name="tagline" defaultValue={profile.tagline} /></label>
          <label className="fld"><span>Email</span><input value={email} disabled /></label>
          <button className="btn small" type="submit">Save</button>
          {saved && <span className="ok small">Saved</span>}
        </form>
      </div>

      <div className="panel">
        <h2>Account</h2>
        <div className="row">
          <button className="btn ghost small" onClick={() => router.push("/forgot-password")}>Change password</button>
          <button className="btn ghost small" onClick={exportData}>Export my data</button>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </div>

      <div className="panel">
        <h2 style={{ color: "var(--bad)" }}>Delete account</h2>
        <p className="small muted">Permanently deletes your account and every note, event, photo, plan and transaction. This cannot be undone.</p>
        <button className="btn danger small" onClick={deleteAccount} disabled={busy}>
          {busy ? "Deleting…" : confirmDelete ? "Tap again to permanently delete" : "Delete my account"}
        </button>
      </div>
    </div>
  );
}
