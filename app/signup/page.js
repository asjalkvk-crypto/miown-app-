"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "";
  const supabase = createClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    if (password.length < 8) { setErr("Use a password with at least 8 characters."); return; }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    if (data.session) { router.push(next || "/dashboard"); return; }
    setSent(true); // email confirmation required by the Supabase project's settings
  }

  if (sent) {
    return (
      <div className="auth-wrap">
        <div className="panel">
          <h1>Check your email</h1>
          <p className="muted">We sent a confirmation link to {email}. Open it to finish creating your account.</p>
          <Link className="link-btn" href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Back to log in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      <div className="brand-mark"><span className="brand-m">M</span></div>
      <h1>Create your MIOWN account</h1>
      <form className="panel" onSubmit={onSubmit}>
        <label className="fld"><span>Name</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required />
        </label>
        <label className="fld"><span>Email</span>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </label>
        <label className="fld"><span>Password</span>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
        </label>
        {err && <p className="err">{err}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <p className="small muted">By creating an account you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
        <p className="small muted">Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Log in</Link></p>
      </form>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
