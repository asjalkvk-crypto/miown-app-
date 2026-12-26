"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

const KEY = "miown-welcome-done";

export default function WelcomeCard() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(!localStorage.getItem(KEY)); } catch {}
  }, []);
  if (!show) return null;

  function close() {
    try { localStorage.setItem(KEY, "1"); } catch {}
    setShow(false);
  }

  return (
    <div className="panel" style={{ marginBottom: 14 }}>
      <h3>Welcome to MIOWN</h3>
      <p>Start with any one of these:</p>
      <p><Link href="/dashboard/plans">Add a plan for today</Link></p>
      <p><Link href="/dashboard/memories">Save a note or photo</Link></p>
      <p><Link href="/dashboard/money">Record what you spent</Link></p>
      <button className="btn" type="button" onClick={close}>Got it</button>
    </div>
  );
}
