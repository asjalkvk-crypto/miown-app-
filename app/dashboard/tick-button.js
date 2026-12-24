"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { localDateStr } from "@/lib/local-date";

function today() { return localDateStr(); }

export default function TickButton({ goalId, on }) {
  const supabase = createClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function toggle() {
    setBusy(true);
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    if (on) {
      await supabase.from("goal_ticks").delete().eq("goal_id", goalId).eq("tick_date", today());
    } else {
      await supabase.from("goal_ticks").insert({ goal_id: goalId, user_id: user.id, tick_date: today() });
    }
    setBusy(false);
    startTransition(() => router.refresh());
  }

  return (
    <button className={`tick ${on ? "on" : ""}`} onClick={toggle} disabled={busy} aria-pressed={on} aria-label="Toggle done today">
      {on ? "✓" : ""}
    </button>
  );
}
