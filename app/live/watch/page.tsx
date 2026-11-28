"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { LiveRoom } from "@/app/api/live/route";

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

function LiveWatchInner() {
  const router = useRouter();
  const params = useSearchParams();
  const roomName = params.get("room") || "";

  // Age gate (same key as the rest of the site).
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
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

  // Room details + suggested live rooms (same list, current excluded).
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [suggested, setSuggested] = useState<LiveRoom[]>([]);
  const [sugLoading, setSugLoading] = useState(false);
  useEffect(() => {
    if (!confirmed || !roomName) return;
    setSugLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/live");
        const data = (await res.json()) as LiveResponse;
        const list = Array.isArray(data.rooms) ? data.rooms : [];
        const found = list.find(
          (r) => r.username.toLowerCase() === roomName.toLowerCase(),
        );
        setRoom(found || null);
        setSuggested(
          list.filter((r) => r.username.toLowerCase() !== roomName.toLowerCase()).slice(0, 12),
        );
      } catch {
        // Suggestions just stay empty — the Chaturbate button still works.
      } finally {
        setSugLoading(false);
      }
    })();
  }, [confirmed, roomName]);

  // --- Age gate first: nothing behind it loads until confirmed. ---
  if (confirmed === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-zinc-400">Loading…</p>
      </div>
    );
  }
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
        <Link
          href="/live"
          className="mt-3 rounded-full border border-line px-8 py-3.5 text-base font-bold text-zinc-300 hover:border-accent hover:text-white transition"
        >
          Back to live
        </Link>
      </div>
    );
  }

  // --- No room in the URL. ---
  if (!roomName) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 text-center">
        <p className="text-xl font-bold">Room nahi mila</p>
        <p className="mt-2 text-zinc-400">
          Ye link theek nahi hai — live list se kisi room par click kar ke kholo.
        </p>
        <Link
          href="/live"
          className="mt-6 inline-block rounded-full bg-accent px-6 py-3 font-bold text-white hover:brightness-110"
        >
          ← Wapas live par jao
        </Link>
      </div>
    );
  }

  // Room ka official Chaturbate link (list se mila, ya naam se banaya).
  const roomUrl = room?.roomUrl || `https://chaturbate.com/${roomName}/`;

  return (
    <div className="flex flex-col flex-1">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 flex-1">
        {/* Top: back + live list link. */}
        <div className="sticky top-0 z-40 -mx-4 px-4 py-3 bg-ink/95 backdrop-blur border-b border-line">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-2">
            <Link
              href="/live"
              className="shrink-0 rounded-full border border-line bg-panel px-4 py-3 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
            >
              ← Back
            </Link>
            <p className="flex-1 min-w-0 truncate text-base font-bold">
              <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />{" "}
              {roomName}
            </p>
          </div>
        </div>

        {/* Room card — live video Chaturbate par chalti hai, is liye yahan
            se wahan ka button hai (koi fake player nahi). */}
        <div className="fade-up mt-5 -mx-4 sm:mx-0">
          <div className="overflow-hidden border-y border-line bg-panel sm:rounded-3xl sm:border sm:shadow-2xl sm:shadow-black/60">
            <div className="relative aspect-video w-full bg-black">
              {room?.imageUrl ? (
                <img
                  src={room.imageUrl}
                  alt={room.username}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.visibility = "hidden";
                  }}
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-6xl text-zinc-600">
                  ▶
                </span>
              )}
              <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white">
                <span className="inline-block h-2 w-2 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
              {room && (
                <span className="absolute bottom-3 right-3 rounded bg-black/80 px-2.5 py-1 text-xs font-bold text-white">
                  👁 {room.viewers.toLocaleString()} watching
                </span>
              )}
            </div>
            <div className="p-5">
              <h1 className="font-bold text-lg leading-snug sm:text-2xl">
                {roomName}
                {room?.age ? <span className="text-zinc-400"> · {room.age}</span> : ""}
              </h1>
              <p className="text-sm text-zinc-400 mt-2">
                {room?.location ? `${room.location} · ` : ""}
                {room ? onlineFor(room.secondsOnline) : "Live on Chaturbate"}
              </p>
              {room && room.tags.length > 0 && (
                <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
                  {room.tags.slice(0, 10).join(" · ")}
                </p>
              )}
              {!room && !sugLoading && (
                <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-zinc-200">
                  Ye room is waqt live list mein nahi hai — ho sakta hai abhi
                  offline ho. Phir bhi Chaturbate par try kar lo.
                </p>
              )}
              <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-zinc-200">
                ▶ Live video Chaturbate par chalegi — neeche wala button dabao,
                wahan ja kar dekho. Is site par koi fake player nahi hai.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a
                  href={roomUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-accent px-6 py-3 text-sm font-bold text-white hover:brightness-110 active:scale-95 transition"
                >
                  🔴 Chaturbate par Live dekho ↗
                </a>
                <Link
                  href="/live"
                  className="rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
                >
                  ← Sab live rooms
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Suggested live rooms */}
        <h2 className="mt-10 mb-4 text-xl font-black tracking-tight">
          More live now
        </h2>
        {sugLoading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video rounded-2xl bg-panel" />
                <div className="mt-3 h-5 w-5/6 rounded bg-panel" />
              </div>
            ))}
          </div>
        )}
        {!sugLoading && suggested.length > 0 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {suggested.map((r) => (
              <button
                key={r.username}
                type="button"
                onClick={() =>
                  router.push(`/live/watch?room=${encodeURIComponent(r.username)}`)
                }
                className="fade-up group block w-full text-left"
              >
                <div className="relative overflow-hidden rounded-2xl border border-line bg-panel transition group-hover:border-accent">
                  <span className="absolute inset-0 flex items-center justify-center text-3xl text-zinc-600">
                    ▶
                  </span>
                  <img
                    src={r.imageUrl}
                    alt={r.username}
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
                    👁 {r.viewers.toLocaleString()}
                  </span>
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <span className="rounded-full bg-accent/90 px-4 py-2 text-sm font-bold text-white shadow-lg">
                      ▶ Watch live
                    </span>
                  </span>
                </div>
                <p className="mt-3 text-base font-semibold leading-snug">
                  {r.username}
                  {r.age ? <span className="text-zinc-400"> · {r.age}</span> : ""}
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {r.location ? `${r.location} · ` : ""}
                  {onlineFor(r.secondsOnline)}
                </p>
              </button>
            ))}
          </div>
        )}
        {!sugLoading && suggested.length === 0 && (
          <p className="text-zinc-400">
            Is waqt koi aur live room nahi mila — wapas ja kar Refresh dabao.
          </p>
        )}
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

export default function LiveWatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="text-zinc-400">Loading…</p>
        </div>
      }
    >
      <LiveWatchInner />
    </Suspense>
  );
}
