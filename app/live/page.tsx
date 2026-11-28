"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LiveRoom } from "@/app/api/live/route";
import SiteTabs from "@/app/tabs";
import AdBanner from "@/app/ad-banner";

const AGE_KEY = "maba18-confirmed";

interface LiveResponse {
  configured: boolean;
  rooms: LiveRoom[];
  error?: string;
}

/** "3h 12m online" jaisa waqt. */
function onlineFor(seconds: number): string {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m online`;
  return `${m}m online`;
}

export default function LivePage() {
  // Age gate: null = not checked yet, true = confirmed adult, false = exited.
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [exited, setExited] = useState(false);

  const [filter, setFilter] = useState("");
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  // Read the saved age choice once, on mount.
  useEffect(() => {
    try {
      setConfirmed(localStorage.getItem(AGE_KEY) === "1");
    } catch {
      setConfirmed(false);
    }
  }, []);

  const enterSite = () => {
    try {
      localStorage.setItem(AGE_KEY, "1");
    } catch {
      // Private mode: gate just stays for this session.
    }
    setConfirmed(true);
  };

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/live");
      const data = (await res.json()) as LiveResponse;
      setConfigured(data.configured);
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      if (data.error) setError(data.error);
    } catch {
      setConfigured(true);
      setError("Live abhi load nahi ho raha — thodi der baad try karo.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load rooms after the gate.
  useEffect(() => {
    if (!confirmed) return;
    void loadRooms();
  }, [confirmed, loadRooms]);

  // Username se filter (client side).
  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return rooms;
    return rooms.filter((r) => r.username.toLowerCase().includes(f));
  }, [rooms, filter]);

  // --- Under-18 exit screen: nothing else on the page. ---
  if (exited) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-4xl font-black tracking-tight">
          MABA <span className="text-accent">18+</span>
        </p>
        <p className="mt-6 text-lg text-zinc-300">
          You must be 18 or older to enter.
        </p>
      </div>
    );
  }

  // --- Age gate: nothing behind it loads until the user confirms. ---
  if (!confirmed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <img src="/logo.svg" alt="MABA 18+" className="mx-auto h-16 w-auto" />
        <p className="mt-6 text-xl font-bold">This site is for adults only (18+)</p>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
          You must be 18 years or older to enter. By entering, you confirm that
          you are of legal age in your country.
        </p>
        <button
          type="button"
          onClick={enterSite}
          className="mt-8 rounded-full bg-accent px-8 py-3.5 text-base font-bold text-white hover:brightness-110 active:scale-95 transition"
        >
          I am 18 or older — Enter
        </button>
        <button
          type="button"
          onClick={() => setExited(true)}
          className="mt-3 rounded-full border border-line px-8 py-3.5 text-base font-bold text-zinc-300 hover:border-accent hover:text-white transition"
        >
          I am under 18 — Exit
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 flex-1">
        {/* Top: back + username filter only, tabs below it. */}
        <div className="sticky top-0 z-40 -mx-4 px-4 py-3 bg-ink/95 backdrop-blur border-b border-line">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-2">
            <Link
              href="/"
              className="shrink-0 rounded-full border border-line bg-panel px-4 py-3 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
            >
              ← Back
            </Link>
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search live by username..."
              className="flex-1 min-w-0 rounded-full border border-line bg-panel px-5 py-3.5 text-base text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-accent"
              aria-label="Live room search"
            />
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="shrink-0 rounded-full bg-accent px-5 py-3.5 text-base font-bold text-white hover:brightness-110 active:scale-95 transition"
            >
              ↻ Refresh
            </button>
          </div>
          <SiteTabs active="live" />
        </div>

        {/* Loading skeletons */}
        {loading && (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video rounded-2xl bg-panel" />
                <div className="mt-3 h-5 w-5/6 rounded bg-panel" />
                <div className="mt-2 h-4 w-2/3 rounded bg-panel" />
              </div>
            ))}
          </div>
        )}

        {/* Live setup baaki hai — koi fake room nahi dikhate. */}
        {!loading && configured === false && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-2xl">🔴</p>
            <p className="text-lg font-bold mt-2">Live jald aa raha hai</p>
            <p className="text-zinc-400 mt-2 max-w-md mx-auto leading-relaxed">
              Live section tayyar hai, lekin Chaturbate account ka setup abhi
              baaki hai. Jaise hi account ka code lag jayega, yahan live
              larkiyan dikhne lagengi — abhi ke liye Videos ya Photos dekho.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-full bg-accent px-6 py-3 font-bold text-white hover:brightness-110"
            >
              ← Videos dekho
            </Link>
          </div>
        )}

        {/* Error */}
        {!loading && configured === true && error && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-lg font-bold">Oops, something went wrong</p>
            <p className="text-zinc-400 mt-1">{error}</p>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white hover:brightness-110"
            >
              Try again
            </button>
          </div>
        )}

        {/* Koi live room nahi */}
        {!loading && configured === true && !error && rooms.length === 0 && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-2xl">🔴</p>
            <p className="text-lg font-bold mt-2">
              Abhi koi live room online nahi hai
            </p>
            <p className="text-zinc-400 mt-1">
              Thodi der mein dobara dekho — jaise hi koi live aayegi, yahan
              dikh jayegi.
            </p>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white hover:brightness-110"
            >
              ↻ Refresh
            </button>
          </div>
        )}

        {/* Filter se kuch nahi mila */}
        {!loading && configured === true && rooms.length > 0 && visible.length === 0 && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-lg font-bold mt-2">Nothing found</p>
            <p className="text-zinc-400 mt-1">
              &ldquo;{filter.trim()}&rdquo; naam ka koi live room nahi mila.
            </p>
          </div>
        )}

        {/* Live rooms grid */}
        {!loading && visible.length > 0 && (
          <>
            <p className="mt-6 text-sm font-bold text-zinc-400">
              <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />{" "}
              {rooms.length} live right now
            </p>
            <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((room) => (
                <button
                  key={room.username}
                  type="button"
                  onClick={() =>
                    router.push(`/live/watch?room=${encodeURIComponent(room.username)}`)
                  }
                  className="fade-up group block w-full text-left"
                >
                  <div className="relative overflow-hidden rounded-2xl border border-line bg-panel transition group-hover:border-accent">
                    <span className="absolute inset-0 flex items-center justify-center text-3xl text-zinc-600">
                      ▶
                    </span>
                    <img
                      src={room.imageUrl}
                      alt={room.username}
                      loading="lazy"
                      className="relative aspect-video w-full object-cover group-hover:scale-105 transition duration-300"
                      onError={(e) => {
                        e.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-black text-white">
                      <span className="inline-block h-2 w-2 rounded-full bg-white animate-pulse" />
                      LIVE
                    </span>
                    <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-bold text-white">
                      👁 {room.viewers.toLocaleString()}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <span className="rounded-full bg-accent/90 px-4 py-2 text-sm font-bold text-white shadow-lg">
                        ▶ Watch live
                      </span>
                    </span>
                  </div>
                  <p className="mt-3 text-base font-semibold leading-snug">
                    {room.username}
                    {room.age ? <span className="text-zinc-400"> · {room.age}</span> : ""}
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">
                    {room.location ? `${room.location} · ` : ""}
                    {onlineFor(room.secondsOnline)}
                  </p>
                  {room.tags.length > 0 && (
                    <p className="mt-1 line-clamp-1 text-xs text-zinc-500">
                      {room.tags.slice(0, 6).join(" · ")}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        {/* ExoClick 300x250 banner */}
        <AdBanner />
      </main>

      <footer className="border-t border-line py-4 px-4 text-center text-xs leading-relaxed text-zinc-500">
        <img src="/logo.svg" alt="MABA 18+" className="mx-auto h-7 w-auto" />
        <p className="mt-2">
          Adults only (18+). Live rooms Chaturbate se aate hain — wahi par
          host hote hain.
        </p>
      </footer>
    </div>
  );
}
