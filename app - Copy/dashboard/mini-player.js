"use client";
import { useMusic } from "./music-context";

export default function MiniPlayer() {
  const music = useMusic();
  if (!music || !music.loaded || !music.tracks.length || !music.current) return null;

  return (
    <div className="mini-player">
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
