import "./globals.css";

export const metadata = {
  metadataBase: new URL("https://miown-live.vercel.app"),
  title: {
    default: "MIOWN — Your life, your way",
    template: "%s · MIOWN",
  },
  description:
    "MIOWN is a calm, private place for your notes, memories, plans, money and growth — all in one app, with your own personal account.",
  keywords: ["MIOWN", "miown app", "personal life management app", "private notes and planner app"],
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "MIOWN" },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    title: "MIOWN — Your life, your way",
    description:
      "A calm, private place for your notes, memories, plans, money and growth — all in one app.",
    url: "https://miown-live.vercel.app",
    siteName: "MIOWN",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "MIOWN — Your life, your way",
    description:
      "A calm, private place for your notes, memories, plans, money and growth — all in one app.",
  },
  verification: {
    // Paste the content value Google Search Console gives you here, e.g. "abc123..."
    // google: "PASTE_YOUR_GOOGLE_SITE_VERIFICATION_CODE_HERE",
  },
};

export const viewport = {
  themeColor: "#355E2E",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
