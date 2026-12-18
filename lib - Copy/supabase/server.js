// Supabase client for use on the server (Server Components, route handlers,
// middleware). Still uses only the public anon key: a logged-in user's
// identity comes from their own secure session cookie, verified by Supabase
// itself, and RLS still decides what they can read or write. This file
// never touches the service role key — see lib/supabase/admin.js for that,
// which is only ever used for the one-time founder bootstrap and never
// imported into any page a browser can trigger.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component where cookies can't be written.
            // Safe to ignore: middleware.js refreshes the session on every request.
          }
        },
      },
    }
  );
}

// Reads the signed-in user (if any) and whether they are a founder/admin,
// by checking the admin_users table — never by trusting anything the
// browser sent. Use this on every founder-only page and route handler.
export async function getUserAndRole() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, isFounder: false, supabase };
  const { data: adminRow } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  return { user, isFounder: !!adminRow, supabase };
}
