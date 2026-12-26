"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setErr(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message); return; }
    router.push(params.get("next") || "/dashboard");
    router.refresh();
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <label className="fld"><span>Email</span>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      </label>
      <label className="fld"><span>Password</span>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
      </label>
      {err && <p className="err">{err}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Link className="small" href="/forgot-password">Forgot password?</Link>
        <Link className="small" href={params.get("next") ? `/signup?next=${encodeURIComponent(params.get("next"))}` : "/signup"}>Create an account</Link>
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="auth-wrap">
      <div className="brand-mark">
        <span className="brand-m">M</span>
      </div>
      <h1>Log in to MIOWN</h1>
      <p className="muted small brand-tag">Your life, your way.</p>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
