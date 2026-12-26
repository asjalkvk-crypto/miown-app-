import Link from "next/link";

export const metadata = { title: "Terms of use" };

export default function Page() {
  return (
    <div className="auth-wrap">
      <h1>Terms of use</h1>
      <div className="panel">
        <p className="small muted">Draft, December 2026. This may change.</p>
        <h3>Your account</h3>
        <p>Give correct details and keep your password private. You are responsible for what happens in your account.</p>
        <h3>Your content</h3>
        <p>What you add stays yours. You allow MIOWN to store and show it so the app can work.</p>
        <h3>Fair use</h3>
        <p>Do not break the law, harass others, upload content you have no right to share, or try to reach another person’s data.</p>
        <h3>Money features</h3>
        <p>Money tracking is a personal record. It is not financial advice.</p>
        <h3>Service</h3>
        <p>MIOWN may change, pause or have errors. Keep your own copy of anything important. Accounts that break these terms may be suspended.</p>
        <h3>Contact</h3>
        <p><a href="mailto:miownlive@gmail.com">miownlive@gmail.com</a></p>
        <Link href="/">Back to MIOWN</Link>
      </div>
    </div>
  );
}
