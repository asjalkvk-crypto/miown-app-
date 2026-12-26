// Auto-generates /sitemap.xml so Google knows which pages exist and
// can be told about this app. Only public (logged-out-reachable) pages
// are listed here — anything under /dashboard is private and intentionally
// left out, so it's never suggested as a search result.
export default function sitemap() {
  const base = "https://miown-live.vercel.app";
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/login`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
  ];
}
