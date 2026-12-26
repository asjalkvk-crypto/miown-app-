import Link from "next/link";

export const metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <div className="auth-wrap">
      <h1>Privacy policy</h1>
      <div className="panel">
        <p className="small muted">Draft, December 2026. This may change.</p>
        <h3>What we store</h3>
        <p>Your name, email and what you add: notes, goals, plans, events, photos, money records and messages. If you turn on notifications, we store what is needed to send them.</p>
        <h3>Why</h3>
        <p>Only to run the app and its reminders.</p>
        <h3>Where</h3>
        <p>Data is stored with Supabase (Mumbai region). The app is hosted by Vercel.</p>
        <h3>Who can see it</h3>
        <p>Other users cannot open your private data. What you send in chat is seen by the people you send it to. The people who run MIOWN manage accounts and the systems that hold the data.</p>
        <h3>Your choices</h3>
        <p>You can export your data or delete your account from inside the app. You can turn notifications off.</p>
        <Link href="/">Back to MIOWN</Link>
      </div>
    </div>
  );
}
