"use client";
import { useEffect, useState } from "react";
import { useMusic } from "./music-context";

// Collapsed by default — a small floating bubble, not a bar that permanently
// covers every page. Tap it to open the full controls; the choice is
// remembered (per browser) so it doesn't reset every time you navigate.
export default function MiniPlayer() {
  const music = useMusic();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try { setOpen(localStorage.getItem("miown_player_open") === "1"); } catch {}
  }, []);

  function toggleOpen() {
    setOpen(o => {
      const next = !o;
      try { localStorage.setItem("miown_player_open", next ? "1" : "0"); } catch {}
      return next;
    });
  }

  if (!music || !music.loaded || !music.tracks.length || !music.current) return null;

  if (!open) {
    return (
      <button className="mini-player-bubble" onClick={toggleOpen} aria-label="Open music player">
        {music.playing ? "🎵" : "☕"}
      </button>
    );
  }

  return (
    <div className="mini-player">
      <button className="icon-btn" onClick={toggleOpen} aria-label="Collapse player" style={{ flex: "none" }}>⌄</button>
      <div className="mini-player-art">☕</div>
      <div className="mini-player-meta">
        <b>{music.current.title}</b>
        <span>{music.current.artist || "Unknown artist"}</span>
      </div>
      <button className="icon-btn" onClick={music.prev} aria-label="Previous">⏮</button>
      <button className="icon-btn" onClick={music.toggle} aria-label={music.playing ? "Pause" : "Play"}>
        {music.playing ? "❚❚" : "▶"}
      </button>
      <button className="icon-btn" onClick={music.next} aria-label="Next">⏭</button>
    </div>
  );
}
