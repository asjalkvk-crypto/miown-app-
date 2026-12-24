"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

// Someone opened a friend's shareable invite link
// (miown-live.vercel.app/invite/<code>). This page lives outside /dashboard
// on purpose, so it works even if the visitor isn't logged in yet: it sends
// them to log in or sign up first (carrying this same link along via
// ?next=), then shows the inviter's name with a single "Connect" button.
export default function InvitePage() {
  const { code } = useParams();
  const router = useRouter();
  const supabase = createClient();

  const [status, setStatus] = useState("loading"); // loading | need-auth | invalid | self | ready | connecting | done | already | error
  const [inviter, setInviter] = useState(null);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) { setStatus("need-auth"); return; }

      const { data, error } = await supabase.rpc("find_user_by_invite_code", { _code: code });
      if (error) { setErrMsg(error.message); setStatus("error"); return; }
      const row = data && data.length ? data[0] : null;
      if (!row) { setStatus("invalid"); return; }
      if (row.id === session.user.id) { setStatus("self"); return; }
      setInviter(row);
      setStatus("ready");
    })();
  }, [code]);

  async function connect() {
    setStatus("connecting");
    const { data, error } = await supabase.rpc("accept_invite", { _code: code });
    if (error) { setErrMsg(error.message); setStatus("error"); return; }
    if (data === "already_connected") { setStatus("already"); return; }
    if (data === "connected") { setStatus("done"); return; }
    if (data === "self") { setStatus("self"); return; }
    if (data === "not_found") { setStatus("invalid"); return; }
    setStatus("ready");
  }

  const here = `/invite/${code}`;

  return (
    <div className="auth-wrap">
      <div className="brand-mark"><span className="brand-m">M</span></div>

      {status === "loading" && <p className="muted" style={{ textAlign: "center" }}>Loading…</p>}

      {status === "need-auth" && (
        <div className="panel" style={{ textAlign: "center" }}>
          <h1>Connect on MIOWN</h1>
          <p className="muted">Log in or create an account to accept this invite.</p>
          <Link className="btn" style={{ marginTop: 12 }} href={`/login?next=${encodeURIComponent(here)}`}>Log in</Link>
          <Link className="btn ghost" style={{ marginTop: 8 }} href={`/signup?next=${encodeURIComponent(here)}`}>Create an account</Link>
        </div>
      )}

      {status === "invalid" && (
        <div className="panel" style={{ textAlign: "center" }}>
          <h1>Link not valid</h1>
          <p className="muted">This invite link doesn't match anyone — ask your friend to resend it.</p>
          <Link className="btn" style={{ marginTop: 12 }} href="/dashboard/connect">Back to MIOWN</Link>
        </div>
      )}

      {status === "self" && (
        <div className="panel" style={{ textAlign: "center" }}>
          <h1>That's your own link</h1>
          <p className="muted">Share it with a friend instead of opening it yourself.</p>
          <Link className="btn" style={{ marginTop: 12 }} href="/dashboard/connect">Back to MIOWN</Link>
        </div>
      )}

      {status === "error" && (
        <div className="panel" style={{ textAlign: "center" }}>
          <h1>Something went wrong</h1>
          <p className="muted small">{errMsg}</p>
          <Link className="btn" style={{ marginTop: 12 }} href="/dashboard/connect">Back to MIOWN</Link>
        </div>
      )}

      {(status === "ready" || status === "connecting") && inviter && (
        <div className="panel" style={{ textAlign: "center" }}>
          <div className="avatar" style={{ width: 64, height: 64, margin: "0 auto 14px", fontSize: "1.4rem" }}>
            {inviter.avatar_url
              ? <img src={inviter.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
              : (inviter.name || "?").slice(0, 1).toUpperCase()}
          </div>
          <h1>{inviter.name || "Someone"} wants to connect</h1>
          <p className="muted">Accepting adds each other as contacts on MIOWN so you can chat and share.</p>
          <button className="btn" style={{ marginTop: 12 }} onClick={connect} disabled={status === "connecting"}>
            {status === "connecting" ? "Connecting…" : "Connect"}
          </button>
        </div>
      )}

      {(status === "done" || status === "already") && (
        <div className="panel" style={{ textAlign: "center" }}>
          <h1>{status === "done" ? "You're connected!" : "Already connected"}</h1>
          <p className="muted">
            {status === "done"
              ? `You and ${inviter?.name || "your friend"} are now connected on MIOWN.`
              : "You two were already connected — nothing more to do."}
          </p>
          <button className="btn" style={{ marginTop: 12 }} onClick={() => router.push("/dashboard/connect")}>Go to Connect</button>
        </div>
      )}
    </div>
  );
}
