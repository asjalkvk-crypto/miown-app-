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
  const [progress, setProgress] = useState({}); // book_id -> row
  const [linkCat, setLinkCat] = useState("All");
  const [loading, setLoading] = useState(true);
  const [noteOpenFor, setNoteOpenFor] = useState(null);
  const [noteText, setNoteText] = useState("");

  async function loadNotes() {
    const { data } = await supabase.from("library_notes").select("*").order("created_at", { ascending: false });
    setNotes(data || []);
  }
  async function loadProgress() {
    const { data } = await supabase.from("library_progress").select("*");
    const map = {};
    (data || []).forEach(r => { map[r.book_id] = r; });
    setProgress(map);
  }

  useEffect(() => {
    (async () => {
      const [b, l] = await Promise.all([
        supabase.from("library_books").select("*").order("created_at", { ascending: false }),
        supabase.from("library_links").select("*").order("created_at", { ascending: false }),
      ]);
      setBooks(b.data || []);
      setLinks(l.data || []);
      await Promise.all([loadNotes(), loadProgress()]);
      setLoading(false);
    })();
  }, []);

  async function markOpened(book) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const existing = progress[book.id];
    await supabase.from("library_progress").upsert({
      user_id: user.id, book_id: book.id,
      status: existing?.status || "reading",
      favorite: existing?.favorite || false,
      last_opened_at: new Date().toISOString(),
    }, { onConflict: "user_id,book_id" });
    loadProgress();
  }
  async function toggleFavorite(book) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const existing = progress[book.id];
    await supabase.from("library_progress").upsert({
      user_id: user.id, book_id: book.id,
      status: existing?.status || "unread",
      favorite: !existing?.favorite,
      last_opened_at: existing?.last_opened_at || null,
    }, { onConflict: "user_id,book_id" });
    loadProgress();
  }
  async function setStatus(book, status) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const existing = progress[book.id];
    await supabase.from("library_progress").upsert({
      user_id: user.id, book_id: book.id,
      status, favorite: existing?.favorite || false,
      last_opened_at: existing?.last_opened_at || new Date().toISOString(),
    }, { onConflict: "user_id,book_id" });
    loadProgress();
  }

  const statusPct = s => s === "finished" ? 100 : s === "reading" ? 50 : 0;
  const favorites = books.filter(b => progress[b.id]?.favorite);
  const recent = [...books]
    .filter(b => progress[b.id]?.last_opened_at)
    .sort((a, b) => new Date(progress[b.id]?.last_opened_at || 0) - new Date(progress[a.id]?.last_opened_at || 0))
    .slice(0, 6);

  async function saveNote(book) {
    const text = noteText.trim();
    if (!text) return;
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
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
        <div>
          {!!recent.length && (
            <>
              <h2 style={{ fontSize: "1rem", marginBottom: 4 }}>Recently opened</h2>
              <div className="book-grid" style={{ marginBottom: 20 }}>
                {recent.map(b => <BookCover key={b.id} b={b} p={progress[b.id]} onOpen={markOpened} onFav={toggleFavorite} onStatus={setStatus} onNote={() => { setNoteOpenFor(b.id); setNoteText(""); }} />)}
              </div>
            </>
          )}
          {!!favorites.length && (
            <>
              <h2 style={{ fontSize: "1rem", marginBottom: 4 }}>Favorites</h2>
              <div className="book-grid" style={{ marginBottom: 20 }}>
                {favorites.map(b => <BookCover key={b.id} b={b} p={progress[b.id]} onOpen={markOpened} onFav={toggleFavorite} onStatus={setStatus} onNote={() => { setNoteOpenFor(b.id); setNoteText(""); }} />)}
              </div>
            </>
          )}
          <h2 style={{ fontSize: "1rem", marginBottom: 4 }}>All books</h2>
          <div className="book-grid">
            {books.map(b => <BookCover key={b.id} b={b} p={progress[b.id]} onOpen={markOpened} onFav={toggleFavorite} onStatus={setStatus} onNote={() => { setNoteOpenFor(b.id); setNoteText(""); }} />)}
          </div>
          {!books.length && (
            <div className="empty">
              <b>No books yet</b>
              <span className="muted">The founder can add some from the Founder dashboard.</span>
            </div>
          )}

          {books.map(b => noteOpenFor === b.id && (
            <div key={`note-${b.id}`} className="panel" style={{ marginTop: 14 }}>
              <b>Add a note for "{b.title}"</b>
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder="Paste or type the line you want to remember…"
                rows={3}
                style={{ width: "100%", margin: "8px 0" }}
              />
              <div className="row">
                <button className="btn small" onClick={() => saveNote(b)}>Save to My notes</button>
                <button className="btn small ghost" onClick={() => setNoteOpenFor(null)}>Cancel</button>
              </div>
            </div>
          ))}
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

function BookCover({ b, p, onOpen, onFav, onStatus, onNote }) {
  const status = p?.status || "unread";
  const pct = status === "finished" ? 100 : status === "reading" ? 50 : 0;
  return (
    <div>
      <a
        href={b.source_url} target="_blank" rel="noreferrer"
        className="book-cover" onClick={() => onOpen(b)}
        style={{ textDecoration: "none" }}
      >
        <button
          className="book-fav" title={p?.favorite ? "Remove favorite" : "Add to favorites"}
          onClick={e => { e.preventDefault(); e.stopPropagation(); onFav(b); }}
        >
          {p?.favorite ? "★" : "☆"}
        </button>
        <b>{b.title}</b>
      </a>
      <div className="book-progress"><i style={{ width: `${pct}%` }} /></div>
      <div className="book-meta">{b.author}</div>
      <div className="row" style={{ marginTop: 6, gap: 6 }}>
        <select className="fld-select" value={status} onChange={e => onStatus(b, e.target.value)} style={{ fontSize: ".7rem", padding: "4px 6px" }}>
          <option value="unread">Not started</option>
          <option value="reading">Reading</option>
          <option value="finished">Finished</option>
        </select>
        <button className="icon-btn" style={{ fontSize: ".7rem" }} onClick={() => onNote()}>+ Note</button>
      </div>
    </div>
  );
}
