"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/dashboard", label: "Home", icon: "⌂" },
  { href: "/dashboard/memories", label: "Memories", icon: "✦" },
  { href: "/dashboard/plans", label: "Plans", icon: "◎" },
  { href: "/dashboard/money", label: "Money", icon: "₹" },
  { href: "/dashboard/profile", label: "Profile", icon: "☺" },
];

export default function NavClient({ isFounder }) {
  const path = usePathname();
  return (
    <nav className="nav">
      <div className="nav-in">
        {TABS.map(t => (
          <Link key={t.href} href={t.href} className={`tab ${path === t.href ? "on" : ""}`}>
            <i className="tab-icon">{t.icon}</i>
            <span>{t.label}</span>
          </Link>
        ))}
        {isFounder && (
          <Link href="/founder" className={`tab ${path.startsWith("/founder") ? "on" : ""}`}>
            <i className="tab-icon">★</i>
            <span>Founder</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
