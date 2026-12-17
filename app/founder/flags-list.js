"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function FlagsList({ flags }) {
  const supabase = createClient();
  const router = useRouter();
  const [busyKey, setBusyKey] = useState(null);

  async function toggle(flag) {
    setBusyKey(flag.key);
    await supabase.from("feature_flags").update({ enabled: !flag.enabled }).eq("key", flag.key);
    setBusyKey(null);
    router.refresh();
  }

  return (
    <div className="list">
      {flags.map(f => (
        <div key={f.key} className="item">
          <div className="item-main"><b>{f.key}</b><span className="meta">{f.description}</span></div>
          <button className={`switch ${f.enabled ? "on" : ""}`} disabled={busyKey === f.key} onClick={() => toggle(f)}>
            <i />{f.enabled ? "On" : "Off"}
          </button>
        </div>
      ))}
      {!flags.length && <p className="muted small">No feature flags yet.</p>}
    </div>
  );
}
