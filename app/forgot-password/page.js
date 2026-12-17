"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/update-password` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setSent(true);
  }

  return (
    <div className="auth-wrap">
      <h1>Reset your password</h1>
      {sent ? (
        <div className="panel">
          <p>If an account exists for {email}, a reset link has been sent. Open it to choose a new password.</p>
          <Link className="link-btn" href="/login">Back to log in</Link>
        </div>
      ) : (
        <form className="panel" onSubmit={onSubmit}>
          <label className="fld"><span>Email</span>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </label>
          {err && <p className="err">{err}</p>}
          <button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
          <Link className="small" href="/login">Back to log in</Link>
        </form>
      )}
    </div>
  );
}
