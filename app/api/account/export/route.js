import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Returns everything the signed-in user owns, as one JSON file.
// Uses the normal authenticated server client — RLS alone guarantees
// this only ever returns the caller's own rows, from every table.
export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const tables = ["profiles", "notes", "events", "photos", "goals", "goal_ticks", "transactions", "day_checkins", "quick_replies"];
  const out = { exported_at: new Date().toISOString(), user_email: user.email };
  for (const t of tables) {
    const { data } = await supabase.from(t).select("*");
    out[t] = data || [];
  }

  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": "attachment; filename=miown-my-data.json",
    },
  });
}
