import "./globals.css";

export const metadata = {
  title: "MIOWN - Your life, your way",
  description: "MIOWN keeps your notes, memories, plans, money and goals in one calm place, with your own private account.",
  openGraph: { siteName: "MIOWN", url: "https://miown-live.vercel.app/", type: "website" },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "MIOWN" },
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
