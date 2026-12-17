"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    if (password.length < 8) { setErr("Use a password with at least 8 characters."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setOk(true);
    setTimeout(() => router.push("/dashboard"), 1200);
  }

  return (
    <div className="auth-wrap">
      <h1>Choose a new password</h1>
      <form className="panel" onSubmit={onSubmit}>
        <label className="fld"><span>New password</span>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
        </label>
        {err && <p className="err">{err}</p>}
        {ok && <p className="ok">Password updated. Taking you to your dashboard…</p>}
        <button className="btn" type="submit" disabled={busy || ok}>{busy ? "Saving…" : "Save new password"}</button>
      </form>
    </div>
  );
}
