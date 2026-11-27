"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatViews, type Video } from "@/lib/videos";

const AGE_KEY = "maba18-confirmed";

/** First load: a generic search so the home page is never empty. */
const DEFAULT_SEARCH = "amateur";

interface VideosResponse {
  videos: Video[];
  hasMore: boolean;
  error?: string;
}

export default function Home() {
  // Age gate: null = not checked yet, true = confirmed adult, false = exited.
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [exited, setExited] = useState(false);

  const [input, setInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [videos, setVideos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<Video | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  // Player states: the embed only loads after the user taps Play (a tap is
  // also the gesture autoplay policies want). Until then the player shows
  // our own big Play face, so a black box never looks "stuck".
  const [playerStarted, setPlayerStarted] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerStuck, setPlayerStuck] = useState(false);
  const [embedKey, setEmbedKey] = useState(0);
  const loadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const runSearch = useCallback(async (q: string, p: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q, page: String(p) });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const data = (await res.json()) as VideosResponse;
      if (!res.ok) {
        setError(data.error || "Something went wrong — try again.");
        if (!append) setVideos([]);
        return;
      }
      setHasMore(data.hasMore);
      setVideos((prev) => {
        if (!append) return data.videos;
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...data.videos.filter((v) => !seen.has(v.id))];
      });
    } catch {
      setError("No response from the internet or server — try again.");
      if (!append) setVideos([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  const search = useCallback(
    (q: string) => {
      const query = q.trim();
      if (!query) return;
      setSelected(null);
      setActiveQuery(query);
      setPage(1);
      setSearched(true);
      void runSearch(query, 1, false);
    },
    [runSearch],
  );

  // First load (after the gate): a default search so the page is never empty.
  useEffect(() => {
    if (!confirmed) return;
    const randomPage = 1 + Math.floor(Math.random() * 3);
    setInput(DEFAULT_SEARCH);
    setActiveQuery(DEFAULT_SEARCH);
    setPage(randomPage);
    setSearched(true);
    void runSearch(DEFAULT_SEARCH, randomPage, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  const loadMore = () => {
    const next = page + 1;
    setPage(next);
    void runSearch(activeQuery, next, true);
  };

  // Close the inline player with ESC.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  // When a video is picked, bring the big inline player into view.
  useEffect(() => {
    if (!selected) return;
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  // A new video always starts from our own Play face (embed not loaded yet).
  useEffect(() => {
    if (loadTimer.current) clearTimeout(loadTimer.current);
    setPlayerStarted(false);
    setPlayerLoading(false);
    setPlayerStuck(false);
    setEmbedKey(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // Clear the load timer when leaving the page.
  useEffect(
    () => () => {
      if (loadTimer.current) clearTimeout(loadTimer.current);
    },
    [],
  );

  const armLoadTimer = () => {
    if (loadTimer.current) clearTimeout(loadTimer.current);
    loadTimer.current = setTimeout(() => {
      // Embed still not loaded after 15s: it is stuck, say so plainly.
      setPlayerLoading(false);
      setPlayerStuck(true);
    }, 15000);
  };

  const startPlayer = () => {
    setPlayerStuck(false);
    setPlayerLoading(true);
    setPlayerStarted(true);
    setEmbedKey((k) => k + 1);
    armLoadTimer();
  };

  const retryPlayer = () => {
    setPlayerStuck(false);
    setPlayerLoading(true);
    setEmbedKey((k) => k + 1);
    armLoadTimer();
  };

  const onEmbedLoad = () => {
    if (loadTimer.current) clearTimeout(loadTimer.current);
    setPlayerLoading(false);
  };

  const playNext = () => {
    if (!selected || videos.length === 0) return;
    const i = videos.findIndex((v) => v.id === selected.id);
    const next = videos[(i + 1) % videos.length];
    if (next) setSelected(next);
  };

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
        <p className="text-5xl font-black tracking-tight">
          MABA <span className="text-accent">18+</span>
        </p>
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
        {/* Top: ONLY the search bar — sticky, nothing else above it. */}
        <div className="sticky top-0 z-40 -mx-4 px-4 py-3 bg-ink/95 backdrop-blur border-b border-line">
          <form
            className="mx-auto flex w-full max-w-6xl gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search videos..."
              className="flex-1 min-w-0 rounded-full border border-line bg-panel px-5 py-3.5 text-base text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-accent"
              aria-label="Video search"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-accent px-6 py-3.5 text-base font-bold text-white hover:brightness-110 active:scale-95 transition"
            >
              Search
            </button>
          </form>
        </div>

        {/* Big inline player — video plays right here, inside the site. */}
        {selected && (
          <div ref={playerRef} className="fade-up mt-5 scroll-mt-24">
            <div className="overflow-hidden rounded-3xl border border-line bg-panel shadow-2xl shadow-black/60">
              <div className="relative aspect-video w-full bg-black">
                {!playerStarted ? (
                  /* Our own player face: big Play button, tap to load the embed. */
                  <button
                    type="button"
                    onClick={startPlayer}
                    className="group/play absolute inset-0 block h-full w-full text-left"
                    aria-label="Play video"
                  >
                    <img
                      src={selected.thumbUrl}
                      alt=""
                      className="h-full w-full object-cover opacity-80"
                    />
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/40">
                      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-3xl font-black text-white shadow-xl transition group-hover/play:scale-110">
                        ▶
                      </span>
                      <span className="rounded-full bg-black/70 px-4 py-2 text-sm font-bold text-white">
                        ▶ Play — video yahin chalegi
                      </span>
                    </span>
                    {selected.duration && (
                      <span className="absolute bottom-3 right-3 rounded bg-black/80 px-2 py-0.5 text-xs font-bold text-white">
                        {selected.duration}
                      </span>
                    )}
                  </button>
                ) : (
                  <>
                    <iframe
                      key={embedKey}
                      src={selected.embedUrl}
                      title={selected.title}
                      className="h-full w-full"
                      allow="autoplay; fullscreen"
                      allowFullScreen
                      onLoad={onEmbedLoad}
                    />
                    {playerLoading && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85">
                        <span className="h-12 w-12 animate-spin rounded-full border-4 border-line border-t-accent" />
                        <p className="text-sm font-bold text-white">
                          Video load ho rahi hai…
                        </p>
                      </div>
                    )}
                    {playerStuck && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center">
                        <p className="text-lg font-bold text-white">
                          Video load nahi ho rahi
                        </p>
                        <p className="max-w-sm text-sm text-zinc-400">
                          Ye video atak gayi lagti hai — dobara try karo ya
                          agli video chalao.
                        </p>
                        <div className="mt-1 flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={retryPlayer}
                            className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 active:scale-95 transition"
                          >
                            ↻ Dobara try karo
                          </button>
                          <button
                            type="button"
                            onClick={playNext}
                            className="rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-bold text-zinc-200 hover:border-accent hover:text-white transition"
                          >
                            Agli video ▶
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-lg leading-snug sm:text-xl">
                      {selected.title}
                    </h3>
                    <p className="text-sm text-zinc-400 mt-1.5">
                      {formatViews(selected.views)} views · {selected.rating}
                      {selected.duration ? ` · ${selected.duration}` : ""} ·{" "}
                      {selected.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-sm font-bold text-zinc-300 hover:border-accent hover:text-white"
                    aria-label="Close player"
                  >
                    ✕ Close
                  </button>
                </div>
                {playerStarted && !playerStuck && (
                  <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-zinc-200">
                    ▶ Video yahin chalegi — player ke andar Play dabao, agar
                    video khud na chale to.
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={playNext}
                    className="rounded-full border border-accent bg-accent/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-accent transition"
                  >
                    Agli video ▶
                  </button>
                  <a
                    href={selected.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-zinc-400 underline underline-offset-4 hover:text-white"
                  >
                    Watch on {selected.source} ↗
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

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

        {/* Error */}
        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-lg font-bold">Oops, something went wrong</p>
            <p className="text-zinc-400 mt-1">{error}</p>
            <button
              type="button"
              onClick={() => search(activeQuery || input)}
              className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white hover:brightness-110"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty state — no fake videos */}
        {!loading && !error && searched && videos.length === 0 && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-2xl">🔍</p>
            <p className="text-lg font-bold mt-2">Nothing found</p>
            <p className="text-zinc-400 mt-1">
              No videos found for &ldquo;{activeQuery}&rdquo;. Try another word.
            </p>
          </div>
        )}

        {/* Results grid — bigger, clearer cards */}
        {!loading && videos.length > 0 && (
          <>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setSelected(video)}
                  className={`fade-up group block w-full text-left ${
                    selected?.id === video.id ? "opacity-90" : ""
                  }`}
                >
                  <div
                    className={`relative overflow-hidden rounded-2xl border bg-panel transition group-hover:border-accent ${
                      selected?.id === video.id
                        ? "border-accent ring-2 ring-accent/50"
                        : "border-line"
                    }`}
                  >
                    <img
                      src={video.thumbUrl}
                      alt={video.title}
                      loading="lazy"
                      className="aspect-video w-full object-cover group-hover:scale-105 transition duration-300"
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
                    {formatViews(video.views)} views · {video.rating} · {video.source}
                  </p>
                </button>
              ))}
            </div>

            {hasMore && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="rounded-full border border-accent bg-accent/10 px-8 py-3 font-bold text-white hover:bg-accent disabled:opacity-50 transition"
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-line py-4 px-4 text-center text-xs leading-relaxed text-zinc-500">
        MABA 18+ — Adults only (18+). All videos are hosted by their original
        platforms.
      </footer>
    </div>
  );
}
