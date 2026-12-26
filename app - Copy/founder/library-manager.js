"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const LINK_CATEGORIES = ["Content Creation", "Business", "Sports", "Politics", "Religion", "Entertainment", "Other"];

export default function LibraryManager({ books, tracks, links }) {
  const supabase = createClient();
  const router = useRouter();
  const [section, setSection] = useState("books");
  const [busy, setBusy] = useState(false);
  const [trackMode, setTrackMode] = useState("url"); // "url", "upload" or "bulk"
  const [bulkProgress, setBulkProgress] = useState(null); // {done, total} while a bulk upload is running

  async function withUser() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    return user;
  }

  async function addBook(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const author = e.target.author.value.trim();
    const category = e.target.category.value.trim() || "Classic";
    const source_url = e.target.source_url.value.trim();
    if (!title || !source_url) return;
    setBusy(true);
    const user = await withUser();
    await supabase.from("library_books").insert({ title, author, category, source_url, added_by: user.id });
    setBusy(false);
    e.target.reset();
    router.refresh();
  }
  async function delBook(id) { await supabase.from("library_books").delete().eq("id", id); router.refresh(); }

  async function addTrackByUrl(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const artist = e.target.artist.value.trim();
    const audio_url = e.target.audio_url.value.trim();
    if (!title || !audio_url) return;
    setBusy(true);
    const user = await withUser();
    await supabase.from("library_tracks").insert({ title, artist, audio_url, added_by: user.id });
    setBusy(false);
    e.target.reset();
    router.refresh();
  }
  async function addTrackByUpload(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const artist = e.target.artist.value.trim();
    const file = e.target.file.files?.[0];
    if (!title || !file) return;
    setBusy(true);
    const user = await withUser();
    const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from("library").upload(path, file);
    if (error) { alert("Couldn't upload that file: " + error.message); setBusy(false); return; }
    await supabase.from("library_tracks").insert({ title, artist, storage_path: path, added_by: user.id });
    setBusy(false);
    e.target.reset();
    router.refresh();
  }
  function titleAndArtistFromFilename(filename) {
    const base = filename.replace(/\.[^/.]+$/, "").replace(/[_]+/g, " ").trim();
    const parts = base.split(/\s*-\s*/);
    if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
    return { artist: "", title: base };
  }

  async function addTracksBulk(e) {
    e.preventDefault();
    const files = Array.from(e.target.files?.files || []);
    if (!files.length) return;
    setBusy(true);
    setBulkProgress({ done: 0, total: files.length });
    const user = await withUser();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const { title, artist } = titleAndArtistFromFilename(file.name);
      const path = `${Date.now()}-${i}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("library").upload(path, file);
      if (!error) {
        await supabase.from("library_tracks").insert({ title, artist, storage_path: path, added_by: user.id });
      }
      setBulkProgress({ done: i + 1, total: files.length });
    }
    setBusy(false);
    setBulkProgress(null);
    e.target.reset();
    router.refresh();
  }

  async function delTrack(t) {
    if (t.storage_path) await supabase.storage.from("library").remove([t.storage_path]);
    await supabase.from("library_tracks").delete().eq("id", t.id);
    router.refresh();
  }

  async function addLink(e) {
    e.preventDefault();
    const title = e.target.title.value.trim();
    const url = e.target.url.value.trim();
    const category = e.target.category.value;
    const description = e.target.description.value.trim();
    if (!title || !url) return;
    setBusy(true);
    const user = await withUser();
    await supabase.from("library_links").insert({ title, url, category, description, added_by: user.id });
    setBusy(false);
    e.target.reset();
    router.refresh();
  }
  async function delLink(id) { await supabase.from("library_links").delete().eq("id", id); router.refresh(); }

  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}>
        {["books", "music", "links"].map(s => (
          <button key={s} className={`btn small ${section === s ? "" : "ghost"}`} onClick={() => setSection(s)}>
            {s === "books" ? "Books" : s === "music" ? "Music" : "Links"}
          </button>
        ))}
      </div>

      {section === "books" && (
        <div>
          <p className="small muted">We can't legally host copyrighted books, so this links out to a free source (we've started you off with public-domain classics). Add your own links here any time.</p>
          <form onSubmit={addBook} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <label className="fld"><span>Title</span><input name="title" required /></label>
            <label className="fld"><span>Author</span><input name="author" /></label>
            <label className="fld"><span>Category</span><input name="category" placeholder="Classic" /></label>
            <label className="fld"><span>Link to read/download</span><input name="source_url" type="url" placeholder="https://..." required /></label>
            <button className="btn small" type="submit" disabled={busy}>Add book</button>
          </form>
          <div className="list" style={{ marginTop: 12 }}>
            {books.map(b => (
              <div key={b.id} className="item">
                <div className="item-main"><b>{b.title}</b><span className="meta">{b.author} · {b.category}</span></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => delBook(b.id)}>Delete</button></div>
              </div>
            ))}
            {!books.length && <p className="muted small">No books yet.</p>}
          </div>
        </div>
      )}

      {section === "music" && (
        <div>
          <p className="small muted">Only add music you own the rights to, or that's licensed as royalty-free/Creative Commons — either link to a track that's already hosted, or upload a file you have the rights to.</p>
          <div className="row" style={{ marginBottom: 10 }}>
            <button className={`btn small ${trackMode === "url" ? "" : "ghost"}`} onClick={() => setTrackMode("url")}>Link a track</button>
            <button className={`btn small ${trackMode === "upload" ? "" : "ghost"}`} onClick={() => setTrackMode("upload")}>Upload a file</button>
            <button className={`btn small ${trackMode === "bulk" ? "" : "ghost"}`} onClick={() => setTrackMode("bulk")}>Upload many at once</button>
          </div>
          {trackMode === "bulk" ? (
            <form onSubmit={addTracksBulk} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <p className="small muted" style={{ margin: "0 0 4px" }}>
                Pick every file you want to add at once — each one is uploaded and added automatically. Title and artist are guessed from the filename (name files like <code>Artist - Title.mp3</code> for the best result, or just <code>Title.mp3</code>), and you can fix any of them afterward by deleting and re-adding.
              </p>
              <label className="fld"><span>Audio files</span><input name="files" type="file" accept="audio/*" multiple required /></label>
              <button className="btn small" type="submit" disabled={busy}>
                {bulkProgress ? `Uploading ${bulkProgress.done}/${bulkProgress.total}…` : "Upload all"}
              </button>
            </form>
          ) : trackMode === "url" ? (
            <form onSubmit={addTrackByUrl} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <label className="fld"><span>Title</span><input name="title" required /></label>
              <label className="fld"><span>Artist</span><input name="artist" /></label>
              <label className="fld"><span>Direct audio link</span><input name="audio_url" type="url" placeholder="https://.../track.mp3" required /></label>
              <button className="btn small" type="submit" disabled={busy}>Add track</button>
            </form>
          ) : (
            <form onSubmit={addTrackByUpload} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <label className="fld"><span>Title</span><input name="title" required /></label>
              <label className="fld"><span>Artist</span><input name="artist" /></label>
              <label className="fld"><span>Audio file</span><input name="file" type="file" accept="audio/*" required /></label>
              <button className="btn small" type="submit" disabled={busy}>Upload track</button>
            </form>
          )}
          <div className="list" style={{ marginTop: 12 }}>
            {tracks.map(t => (
              <div key={t.id} className="item">
                <div className="item-main"><b>{t.title}</b><span className="meta">{t.artist} · {t.storage_path ? "uploaded file" : "linked"}</span></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => delTrack(t)}>Delete</button></div>
              </div>
            ))}
            {!tracks.length && <p className="muted small">No tracks yet.</p>}
          </div>
        </div>
      )}

      {section === "links" && (
        <div>
          <form onSubmit={addLink} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <label className="fld"><span>Title</span><input name="title" required /></label>
            <label className="fld"><span>Link (website or YouTube)</span><input name="url" type="url" required /></label>
            <label className="fld">
              <span>Category</span>
              <select name="category" defaultValue="Other">
                {LINK_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="fld"><span>Description (optional)</span><input name="description" /></label>
            <button className="btn small" type="submit" disabled={busy}>Add link</button>
          </form>
          <div className="list" style={{ marginTop: 12 }}>
            {links.map(l => (
              <div key={l.id} className="item">
                <div className="item-main"><b>{l.title}</b><span className="meta">{l.category}</span></div>
                <div className="item-acts"><button className="icon-btn" onClick={() => delLink(l.id)}>Delete</button></div>
              </div>
            ))}
            {!links.length && <p className="muted small">No links yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
