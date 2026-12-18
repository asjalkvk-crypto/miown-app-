"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMusic } from "../music-context";

const CATEGORIES = ["All", "Content Creation", "Business", "Sports", "Politics", "Religion", "Entertainment", "Other"];

export default function LibraryPage() {
  const supabase = createClient();
  const music = useMusic();
  const [tab, setTab] = useState("books");
  const [books, setBooks] = useState([]);
  const [links, setLinks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [linkCat, setLinkCat] = useState("All");
  const [loading, setLoading] = useState(true);
  const [noteOpenFor, setNoteOpenFor] = useState(null);
  const [noteText, setNoteText] = useState("");

  async function loadNotes() {
    const { data } = await supabase.from("library_notes").select("*").order("created_at", { ascending: false });
    setNotes(data || []);
  }

  useEffect(() => {
    (async () => {
      const [b, l] = await Promise.all([
        supabase.from("library_books").select("*").order("created_at", { ascending: false }),
        supabase.from("library_links").select("*").order("created_at", { ascending: false }),
      ]);
      setBooks(b.data || []);
      setLinks(l.data || []);
      await loadNotes();
      setLoading(false);
    })();
  }, []);

  async function saveNote(book) {
    const text = noteText.trim();
    if (!text) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("library_notes").insert({
      user_id: user.id, book_id: book.id, book_title: book.title, quote: text,
    });
    setNoteText(""); setNoteOpenFor(null);
    loadNotes();
  }
  async function delNote(id) { await supabase.from("library_notes").delete().eq("id", id); loadNotes(); }

  const shownLinks = linkCat === "All" ? links : links.filter(l => l.category === linkCat);

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Library</h1>
      <p className="muted small" style={{ marginTop: 4 }}>A quiet corner — books to read, music to sit with, and links the founder has picked out.</p>

      <div className="row" style={{ margin: "16px 0", overflowX: "auto", flexWrap: "nowrap" }}>
        {["books", "music", "links", "notes"].map(t => (
          <button key={t} className={`btn small ${tab === t ? "" : "ghost"}`} onClick={() => setTab(t)} style={{ flex: "none" }}>
            {t === "books" ? "Books" : t === "music" ? "Cafe music" : t === "links" ? "Links" : "My notes"}
          </button>
        ))}
      </div>

      {tab === "books" && (
        <div className="lib-grid">
          {books.map(b => (
            <div key={b.id} className="lib-card book" style={{ flexDirection: "column" }}>
              <div style={{ display: "flex" }}>
                <div className="lib-card-spine" />
                <div className="lib-card-body">
                  <b>{b.title}</b>
                  <span className="meta">{b.author}</span>
                  <span className="eyebrow" style={{ marginTop: 6 }}>{b.category}</span>
                </div>
              </div>
              <div className="row" style={{ marginTop: 8, padding: "0 10px 10px" }}>
                <a className="btn small ghost" href={b.source_url} target="_blank" rel="noreferrer">Read free ↗</a>
                <button className="btn small ghost" onClick={() => { setNoteOpenFor(noteOpenFor === b.id ? null : b.id); setNoteText(""); }}>
                  + Note
                </button>
              </div>
              {noteOpenFor === b.id && (
                <div style={{ padding: "0 10px 10px" }}>
                  <textarea
                    value={noteText}
                    onChange={e => setNoteText(e.target.value)}
                    placeholder="Paste or type the line you want to remember…"
                    rows={3}
                    style={{ width: "100%", marginBottom: 6 }}
                  />
                  <button className="btn small" onClick={() => saveNote(b)}>Save to My notes</button>
                </div>
              )}
            </div>
          ))}
          {!books.length && <p className="muted small">No books added yet — the founder can add some from the Founder dashboard.</p>}
        </div>
      )}

      {tab === "music" && (
        <div className="panel lib-player">
          {music?.tracks?.length ? (
            <>
              <div className="lib-player-art">☕</div>
              <b>{music.current?.title}</b>
              <span className="meta">{music.current?.artist || "Unknown artist"}</span>
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn ghost" onClick={music.prev}>Prev</button>
                <button className="btn" onClick={music.toggle}>{music.playing ? "Pause" : "Play"}</button>
                <button className="btn ghost" onClick={music.next}>Next</button>
              </div>
              <p className="muted small" style={{ marginTop: 10 }}>Keeps playing while you browse the rest of the app — look for the mini player at the bottom.</p>
              <div className="list" style={{ marginTop: 18, width: "100%" }}>
                {music.tracks.map((t, i) => (
                  <div key={t.id} className={`item ${i === music.index ? "on-track" : ""}`} onClick={() => music.play(i)} style={{ cursor: "pointer" }}>
                    <div className="item-main"><b>{t.title}</b><span className="meta">{t.artist}</span></div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted small">No music added yet — the founder can upload tracks (or link to ones they're licensed to use) from the Founder dashboard.</p>
          )}
        </div>
      )}

      {tab === "links" && (
        <div>
          <div className="row" style={{ marginBottom: 14, overflowX: "auto", flexWrap: "nowrap" }}>
            {CATEGORIES.map(c => (
              <button key={c} className={`btn small ${linkCat === c ? "" : "ghost"}`} onClick={() => setLinkCat(c)} style={{ flex: "none" }}>{c}</button>
            ))}
          </div>
          <div className="list">
            {shownLinks.map(l => (
              <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="item" style={{ textDecoration: "none", color: "inherit" }}>
                <div className="item-main">
                  <b>{l.title}</b>
                  {l.description && <span className="meta">{l.description}</span>}
                  <span className="eyebrow" style={{ marginTop: 4 }}>{l.category}</span>
                </div>
              </a>
            ))}
            {!shownLinks.length && <p className="muted small">No links in this category yet.</p>}
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="list">
          <p className="muted small" style={{ marginBottom: 10 }}>Lines you've saved while reading — private to you.</p>
          {notes.map(n => (
            <div key={n.id} className="item">
              <div className="item-main">
                <b>{n.book_title}</b>
                <span className="meta">"{n.quote}"</span>
              </div>
              <div className="item-acts"><button className="icon-btn" onClick={() => delNote(n.id)}>Delete</button></div>
            </div>
          ))}
          {!notes.length && <p className="muted small">No notes yet — open a book above and tap "+ Note" to save a line.</p>}
        </div>
      )}
    </div>
  );
}
