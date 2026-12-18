"use client";
import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";

const MusicContext = createContext(null);

export function MusicProvider({ children }) {
  const supabase = createClient();
  const audioRef = useRef(null);
  const [tracks, setTracks] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("library_tracks").select("*").order("created_at", { ascending: false });
      const withSrc = await Promise.all((data || []).map(async (tr) => {
        if (tr.audio_url) return { ...tr, src: tr.audio_url };
        if (tr.storage_path) {
          const { data: pub } = supabase.storage.from("library").getPublicUrl(tr.storage_path);
          return { ...tr, src: pub?.publicUrl };
        }
        return tr;
      }));
      setTracks(withSrc);
      setLoaded(true);
    })();
  }, []);

  const play = useCallback((i) => {
    setIndex(i);
    setPlaying(true);
    setTimeout(() => audioRef.current?.play().catch(() => {}), 50);
  }, []);

  const toggle = useCallback(() => {
    if (!tracks.length) return;
    if (playing) { audioRef.current?.pause(); setPlaying(false); }
    else { setPlaying(true); audioRef.current?.play().catch(() => {}); }
  }, [playing, tracks.length]);

  const next = useCallback(() => {
    if (!tracks.length) return;
    const n = (index + 1) % tracks.length;
    play(n);
  }, [tracks.length, index, play]);

  const prev = useCallback(() => {
    if (!tracks.length) return;
    const p = (index - 1 + tracks.length) % tracks.length;
    play(p);
  }, [tracks.length, index, play]);

  const current = tracks[index];

  return (
    <MusicContext.Provider value={{ tracks, index, playing, loaded, play, toggle, next, prev, current }}>
      {children}
      <audio ref={audioRef} src={current?.src} onEnded={next} style={{ display: "none" }} />
    </MusicContext.Provider>
  );
}

export function useMusic() {
  return useContext(MusicContext);
}
