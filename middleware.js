import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

// Runs on every request. Keeps the user's login session valid and
// redirects signed-out visitors away from pages that need an account.
export async function middleware(request) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAuthPage = path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/forgot-password") || path.startsWith("/update-password");
  const isPublic = isAuthPage || path === "/" || path.startsWith("/_next") || path.startsWith("/api")
    // Keep these open: Google, phone install and the legal pages need them
    || ["/googlee96d070beb7a64ce.html", "/robots.txt", "/sitemap.xml", "/manifest.json", "/terms", "/privacy"].includes(path)
    || path.startsWith("/icons/");

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
