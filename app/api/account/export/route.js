import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Returns the signed-in user's records as one JSON file. Every query is filtered
// to this user, so a founder account does not export other people's rows.
export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // Supabase returns at most 1000 rows at a time, so read in pages
  async function all(table, filter) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await filter(supabase.from(table).select("*")).range(from, from + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }

  const own = ["notes", "events", "photos", "goals", "goal_ticks", "transactions", "day_checkins",
    "quick_replies", "budget_categories", "debts", "debt_payments", "library_notes",
    "library_progress", "game_scores", "chat_members", "message_reads", "push_subscriptions", "recurring_bills"];
  const out = { exported_at: new Date().toISOString(), user_email: user.email };
  try {
    out.profiles = (await all("profiles", q => q.eq("id", user.id))).map(({ lock_hash, ...p }) => p);
    for (const t of own) out[t] = await all(t, q => q.eq("user_id", user.id));
    out.connections = await all("connections", q => q.or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`));
    out.messages_sent = await all("messages", q => q.eq("sender_id", user.id));
  } catch (e) {
    console.error("Export failed", e.message);
    return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
  }

  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": "attachment; filename=miown-my-data.json",
    },
  });
}
