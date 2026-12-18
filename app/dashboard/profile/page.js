"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    setEmail(user.email);
    const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    setProfile(p);
  }
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("profiles").update({
      name: e.target.name.value, tagline: e.target.tagline.value,
    }).eq("id", user.id);
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  }

  async function uploadPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const { data: { user } } = await supabase.auth.getUser();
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
