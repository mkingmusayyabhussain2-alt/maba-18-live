"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  buildWatchUrl,
  formatViews,
  isAllowedEmbed,
  type Video,
} from "@/lib/videos";
import AdBanner from "@/app/ad-banner";

const AGE_KEY = "maba18-confirmed";

interface VideosResponse {
  videos: Video[];
  hasMore: boolean;
  error?: string;
}

function WatchInner() {
  const router = useRouter();
  const params = useSearchParams();

  // Age gate (same key as the home page).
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

  // Video details travel in the URL (see buildWatchUrl).
  const id = params.get("v") || "";
  const title = params.get("t") || "";
  const embedUrl = params.get("e") || "";
  const views = Number(params.get("vw") || "0") || 0;
  const rating = params.get("r") || "";
  const duration = params.get("d") || "";
  const source = params.get("s") || "";
  const sourceUrl = params.get("u") || "";
  const query = params.get("q") || title;
  const embedOk = embedUrl !== "" && isAllowedEmbed(embedUrl);

  // Player load state.
  const [loading, setLoading] = useState(true);
  const [stuck, setStuck] = useState(false);
  const [embedKey, setEmbedKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  // Badi screen: player ko fullscreen karo (mobile par sab se bara).
  const goFullscreen = () => {
    const el = playerRef.current;
    if (!el) return;
    try {
      const req =
        el.requestFullscreen ||
        (el as unknown as { webkitRequestFullscreen?: () => void })
          .webkitRequestFullscreen;
      req?.call(el);
    } catch {
      // Is browser mein fullscreen nahi — button bas kuch nahi karta.
    }
  };

  const armTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setLoading(true);
    setStuck(false);
    timer.current = setTimeout(() => {
      setLoading(false);
      setStuck(true);
    }, 15000);
  }, []);

  // (Re)arm the timer whenever a new video opens.
  useEffect(() => {
    if (!embedOk) return;
    armTimer();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, embedOk]);

  const retry = () => {
    setEmbedKey((k) => k + 1);
    armTimer();
  };

  // Suggested videos: same search, minus the one playing now.
  const [suggested, setSuggested] = useState<Video[]>([]);
  const [sugLoading, setSugLoading] = useState(false);
  useEffect(() => {
    if (!confirmed || !query) return;
    setSugLoading(true);
    void (async () => {
      try {
        const res = await fetch(
          `/api/videos?q=${encodeURIComponent(query)}&page=1`,
        );
        const data = (await res.json()) as VideosResponse;
        if (res.ok) {
          setSuggested(
            (data.videos || []).filter((v) => v.id !== id).slice(0, 12),
          );
        }
      } catch {
        // Suggestions just stay empty — the player still works.
      } finally {
        setSugLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed, query, id]);

  const openVideo = (v: Video) => {
    router.push(buildWatchUrl(v, query));
  };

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
          href="/"
          className="mt-3 rounded-full border border-line px-8 py-3.5 text-base font-bold text-zinc-300 hover:border-accent hover:text-white transition"
        >
          Back to home
        </Link>
      </div>
    );
  }

  // --- No video in the URL (opened directly / bad link). ---
  if (!id || !title || !embedOk) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 text-center">
        <p className="text-xl font-bold">Video nahi mili</p>
        <p className="mt-2 text-zinc-400">
          Ye link theek nahi hai — home se kisi video par click kar ke kholo.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-accent px-6 py-3 font-bold text-white hover:brightness-110"
        >
          ← Wapas videos par jao
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 flex-1">
        {/* Top: back + search only. */}
        <div className="sticky top-0 z-40 -mx-4 px-4 py-3 bg-ink/95 backdrop-blur border-b border-line">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-2">
            <Link
              href="/"
              className="shrink-0 rounded-full border border-line bg-panel px-4 py-3 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
            >
              ← Back
            </Link>
            <form
              className="flex flex-1 min-w-0 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const q = (
                  e.currentTarget.elements.namedItem("q") as HTMLInputElement
                )?.value?.trim();
                if (q) router.push(`/?q=${encodeURIComponent(q)}`);
                else router.push("/");
              }}
            >
              <input
                name="q"
                defaultValue={query}
                placeholder="Search videos..."
                className="flex-1 min-w-0 rounded-full border border-line bg-panel px-5 py-3 text-base text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-accent"
                aria-label="Video search"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-accent px-5 py-3 text-base font-bold text-white hover:brightness-110 active:scale-95 transition"
              >
                Search
              </button>
            </form>
          </div>
        </div>

        {/* Big player — video plays here, on its own page.
            Mobile par edge-to-edge (bari screen), desktop par card. */}
        <div className="fade-up mt-5 -mx-4 sm:mx-0">
          <div className="overflow-hidden border-y border-line bg-panel sm:rounded-3xl sm:border sm:shadow-2xl sm:shadow-black/60">
            <div ref={playerRef} className="relative aspect-video w-full bg-black">
              <iframe
                key={`${id}-${embedKey}`}
                src={embedUrl}
                title={title}
                className="h-full w-full"
                allow="autoplay; fullscreen"
                allowFullScreen
                onLoad={() => {
                  if (timer.current) clearTimeout(timer.current);
                  setLoading(false);
                }}
              />
              {/* Loading: sirf spinner, video ke upar koi likhai nahi. */}
              {loading && !stuck && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/85">
                  <span className="h-12 w-12 animate-spin rounded-full border-4 border-line border-t-accent" />
                </div>
              )}
            </div>
            <div className="p-5">
              {/* Atki hui video ka message — player ke NEECHE, upar nahi. */}
              {stuck && (
                <div className="mb-4 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3">
                  <p className="text-sm font-bold text-white">
                    Video load nahi ho rahi
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">
                    Ye video atak gayi lagti hai — dobara try karo ya neeche
                    se koi aur video chalao.
                  </p>
                  <button
                    type="button"
                    onClick={retry}
                    className="mt-3 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 active:scale-95 transition"
                  >
                    ↻ Dobara try karo
                  </button>
                </div>
              )}
              <h1 className="font-bold text-lg leading-snug sm:text-2xl">
                {title}
              </h1>
              <p className="text-sm text-zinc-400 mt-2">
                {formatViews(views)} views · {rating}
                {duration ? ` · ${duration}` : ""} · {source}
              </p>
              <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-zinc-200">
                ▶ Video yahin chalegi — player ke andar Play dabao. Player
                mein Pause, aage-peeche (seek bar), volume aur fullscreen sab
                hai.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={goFullscreen}
                  className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 active:scale-95 transition"
                >
                  ⛶ Badi screen
                </button>
                <Link
                  href="/"
                  className="rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
                >
                  ← Sab videos
                </Link>
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-zinc-400 underline underline-offset-4 hover:text-white"
                  >
                    Watch on {source} ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ExoClick 300x250 banner — player ke neeche */}
        <AdBanner />

        {/* Suggested videos */}
        <h2 className="mt-10 mb-4 text-xl font-black tracking-tight">
          Suggested videos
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
            {suggested.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => openVideo(video)}
                className="fade-up group block w-full text-left"
              >
                <div className="relative overflow-hidden rounded-2xl border border-line bg-panel transition group-hover:border-accent">
                  <span className="absolute inset-0 flex items-center justify-center text-3xl text-zinc-600">
                    ▶
                  </span>
                  <img
                    src={video.thumbUrl}
                    alt={video.title}
                    loading="lazy"
                    className="relative aspect-video w-full object-cover group-hover:scale-105 transition duration-300"
                    onError={(e) => {
                      e.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  {video.duration && (
                    <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-bold text-white">
                      {video.duration}
                    </span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <span className="rounded-full bg-accent/90 px-4 py-2 text-sm font-bold text-white shadow-lg">
                      ▶ Play
                    </span>
                  </span>
                </div>
                <p className="mt-3 line-clamp-2 text-base font-semibold leading-snug">
                  {video.title}
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {formatViews(video.views)} views · {video.rating} ·{" "}
                  {video.source}
                </p>
              </button>
            ))}
          </div>
        )}
        {!sugLoading && suggested.length === 0 && (
          <p className="text-zinc-400">
            Is waqt koi suggested video nahi mili — wapas ja kar koi aur video
            try karo.
          </p>
        )}
      </main>

      <footer className="border-t border-line py-4 px-4 text-center text-xs leading-relaxed text-zinc-500">
        <img src="/logo.svg" alt="MABA 18+" className="mx-auto h-7 w-auto" />
        <p className="mt-2">
          Adults only (18+). All videos are hosted by their original
          platforms.
        </p>
      </footer>
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="text-zinc-400">Loading…</p>
        </div>
      }
    >
      <WatchInner />
    </Suspense>
  );
}
