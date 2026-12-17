"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const CATEGORIES = ["All", "Content Creation", "Business", "Sports", "Politics", "Religion", "Entertainment", "Other"];

export default function LibraryPage() {
  const supabase = createClient();
  const [tab, setTab] = useState("books");
  const [books, setBooks] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [links, setLinks] = useState([]);
  const [linkCat, setLinkCat] = useState("All");
  const [loading, setLoading] = useState(true);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    (async () => {
      const [b, t, l] = await Promise.all([
        supabase.from("library_books").select("*").order("created_at", { ascending: false }),
        supabase.from("library_tracks").select("*").order("created_at", { ascending: false }),
        supabase.from("library_links").select("*").order("created_at", { ascending: false }),
      ]);
      const booksData = b.data || [];
      // tracks may reference an uploaded file (storage_path) or an external audio_url
      const tracksData = await Promise.all((t.data || []).map(async (tr) => {
        if (tr.audio_url) return { ...tr, src: tr.audio_url };
        if (tr.storage_path) {
          const { data } = supabase.storage.from("library").getPublicUrl(tr.storage_path);
          return { ...tr, src: data?.publicUrl };
        }
        return tr;
      }));
      setBooks(booksData);
      setTracks(tracksData);
      setLinks(l.data || []);
      setLoading(false);
    })();
  }, []);

  function playTrack(i) {
    setTrackIndex(i);
    setPlaying(true);
    setTimeout(() => audioRef.current?.play().catch(() => {}), 50);
  }
  function togglePlay() {
    if (!tracks.length) return;
    if (playing) { audioRef.current?.pause(); setPlaying(false); }
    else { setPlaying(true); audioRef.current?.play().catch(() => {}); }
  }
  function nextTrack() {
    if (!tracks.length) return;
    const next = (trackIndex + 1) % tracks.length;
    playTrack(next);
  }

  const shownLinks = linkCat === "All" ? links : links.filter(l => l.category === linkCat);

  if (loading) return <div className="muted">Loading…</div>;

  return (
    <div>
      <h1>Library</h1>
      <p className="muted small" style={{ marginTop: 4 }}>A quiet corner — books to read, music to sit with, and links the founder has picked out.</p>

      <div className="row" style={{ margin: "16px 0" }}>
        {["books", "music", "links"].map(t => (
          <button key={t} className={`btn small ${tab === t ? "" : "ghost"}`} onClick={() => setTab(t)}>
            {t === "books" ? "Books" : t === "music" ? "Cafe music" : "Links"}
          </button>
        ))}
      </div>

      {tab === "books" && (
        <div className="lib-grid">
          {books.map(b => (
            <a key={b.id} href={b.source_url} target="_blank" rel="noreferrer" className="lib-card book">
              <div className="lib-card-spine" />
              <div className="lib-card-body">
                <b>{b.title}</b>
                <span className="meta">{b.author}</span>
                <span className="eyebrow" style={{ marginTop: 6 }}>{b.category}</span>
              </div>
            </a>
          ))}
          {!books.length && <p className="muted small">No books added yet — the founder can add some from the Founder dashboard.</p>}
        </div>
      )}

      {tab === "music" && (
        <div className="panel lib-player">
          {tracks.length ? (
            <>
              <div className="lib-player-art">☕</div>
              <b>{tracks[trackIndex]?.title}</b>
              <span className="meta">{tracks[trackIndex]?.artist || "Unknown artist"}</span>
              <audio
                ref={audioRef}
                src={tracks[trackIndex]?.src}
                onEnded={nextTrack}
                style={{ display: "none" }}
              />
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn" onClick={togglePlay}>{playing ? "Pause" : "Play"}</button>
                <button className="btn ghost" onClick={nextTrack}>Next</button>
              </div>
              <div className="list" style={{ marginTop: 18, width: "100%" }}>
                {tracks.map((t, i) => (
                  <div key={t.id} className={`item ${i === trackIndex ? "on-track" : ""}`} onClick={() => playTrack(i)} style={{ cursor: "pointer" }}>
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
    </div>
  );
}
