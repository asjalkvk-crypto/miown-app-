import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Deletes the CALLER'S OWN account only — never anyone else's.
// Step 1 uses the normal session-based server client to find out who is
// actually making this request (their session cookie, verified by Supabase).
// Step 2 uses the service-role key ONLY to delete that exact same user id —
// never an id taken from the request body or query string, so this route
// can't be used to delete someone else's account even if someone tried.
// The service-role key is touched in only two places in the whole project:
// here, and in /api/push/notify (which sends push notifications and never
// deletes or exposes anything). It is never imported anywhere else.
export async function POST() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Account deletion isn't configured on this deployment yet (missing SUPABASE_SERVICE_ROLE_KEY)." },
      { status: 500 }
    );
  }

  const admin = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  // Deleting the auth user cascades (via "on delete cascade" foreign keys in
  // schema.sql) to profiles, notes, events, goals, transactions, etc. and
  // their photo files remain in storage until removed separately below.
  const { data: photos } = await supabase.from("photos").select("storage_path");
  if (photos?.length) {
    await supabase.storage.from("photos").remove(photos.map(p => p.storage_path));
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
