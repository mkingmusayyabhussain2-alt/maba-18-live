"use client";

import Link from "next/link";

export type TabId = "videos" | "photos" | "live";

/** Small tab bar under the sticky search bar — Videos | Photos | Live.
 *  No header above it: the top stays search-only plus these tabs. */
export default function SiteTabs({ active }: { active: TabId }) {
  const tabs: { id: TabId; label: string; href: string; live?: boolean }[] = [
    { id: "videos", label: "Videos", href: "/" },
    { id: "photos", label: "Photos", href: "/photos" },
    { id: "live", label: "Live", href: "/live", live: true },
  ];
  return (
    <div className="mx-auto flex w-full max-w-6xl gap-2 pt-3">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            className={
              isActive
                ? "flex items-center gap-1.5 rounded-full border border-accent bg-accent px-4 py-2 text-sm font-bold text-white transition"
                : "flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-sm font-bold text-zinc-300 hover:border-accent hover:text-white transition"
            }
          >
            {t.live && (
              <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            )}
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
