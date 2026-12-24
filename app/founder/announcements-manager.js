"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AnnouncementsManager({ announcements }) {
  const supabase = createClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const body = e.target.body.value.trim();
    if (!title || !body) return;
    setBusy(true);
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    await supabase.from("announcements").insert({ title, body, created_by: user.id, published: false });
    setBusy(false);
    e.target.reset();
    router.refresh();
  }

  async function togglePublish(a) {
    await supabase.from("announcements").update({ published: !a.published }).eq("id", a.id);
    router.refresh();
  }
  async function remove(id) {
    await supabase.from("announcements").delete().eq("id", id);
    router.refresh();
  }

  return (
    <div>
      <form onSubmit={add} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <label className="fld"><span>Title</span><input name="title" required /></label>
        <label className="fld"><span>Message</span><textarea name="body" required /></label>
        <button className="btn small" type="submit" disabled={busy}>Create (unpublished)</button>
      </form>
      <div className="list" style={{ marginTop: 12 }}>
        {announcements.map(a => (
          <div key={a.id} className="item">
            <div className="item-main"><b>{a.title}</b><span className="meta">{a.body}</span><span className="meta">{a.published ? "Published" : "Draft"}</span></div>
            <div className="item-acts">
              <button className="icon-btn" onClick={() => togglePublish(a)}>{a.published ? "Unpublish" : "Publish"}</button>
              <button className="icon-btn" onClick={() => remove(a.id)}>Delete</button>
            </div>
          </div>
        ))}
        {!announcements.length && <p className="muted small">No announcements yet.</p>}
      </div>
    </div>
  );
}
