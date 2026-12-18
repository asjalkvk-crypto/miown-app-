"use client";
import { MusicProvider } from "./music-context";
import MiniPlayer from "./mini-player";
import NavClient from "./nav-client";
import NotificationEngine from "./notification-engine";

export default function ClientShell({ isFounder, children }) {
  return (
    <MusicProvider>
      {children}
      <NotificationEngine />
      <MiniPlayer />
      <NavClient isFounder={isFounder} />
    </MusicProvider>
  );
}
