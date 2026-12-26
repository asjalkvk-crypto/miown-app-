// Auto-generates /robots.txt. Lets search engines crawl the public pages,
// and explicitly tells them to stay out of /dashboard and /api, since those
// are private/behind-login and never meant to show up in search results.
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/api/"],
    },
    sitemap: "https://miown-live.vercel.app/sitemap.xml",
  };
}
