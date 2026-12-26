import Link from "next/link";
import { getUserAndRole } from "@/lib/supabase/server";

export default async function MorePage() {
  const { isFounder } = await getUserAndRole();

  return (
    <div>
      <h1>More</h1>
      <p className="muted small" style={{ marginTop: 4 }}>Everything else MIOWN can do.</p>

      <div className="folder-grid" style={{ marginTop: 20 }}>
        <Link className="folder folder-y" href="/dashboard/library" style={{ "--tilt": "-1.5deg", "--sway-delay": "0s" }}>
          <span className="folder-ic">📚</span><b>Library</b><span>Books & cafe music</span>
        </Link>
        <Link className="folder folder-g" href="/dashboard/connect" style={{ "--tilt": "1deg", "--sway-delay": ".3s" }}>
          <span className="folder-ic">💬</span><b>Connect</b><span>Chats & quick replies</span>
        </Link>
        <Link className="folder folder-y2" href="/dashboard/games" style={{ "--tilt": "-2deg", "--sway-delay": ".6s" }}>
          <span className="folder-ic">🎮</span><b>Games</b><span>5 quick, colorful games</span>
        </Link>
        <Link className="folder folder-g2" href="/dashboard/wrap" style={{ "--tilt": "1.5deg", "--sway-delay": ".9s" }}>
          <span className="folder-ic">🎁</span><b>Monthly Wrap</b><span>Your month, recapped</span>
        </Link>
        {isFounder && (
          <Link className="folder folder-neutral" href="/founder" style={{ "--tilt": "-1deg", "--sway-delay": "1.2s" }}>
            <span className="folder-ic">★</span><b>Founder</b><span>Admin dashboard</span>
          </Link>
        )}
      </div>
    </div>
  );
}
