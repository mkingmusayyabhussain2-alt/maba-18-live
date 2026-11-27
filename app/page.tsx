"use client";

import { useCallback, useEffect, useState } from "react";
import { formatViews, type Category, type Video } from "@/lib/videos";

const AGE_KEY = "maba18-confirmed";

/** First load: a generic search so the home page is never empty. */
const DEFAULT_SEARCH = "amateur";

interface VideosResponse {
  videos: Video[];
  hasMore: boolean;
  error?: string;
}

interface CategoriesResponse {
  categories: Category[];
  error?: string;
}

export default function Home() {
  // Age gate: null = not checked yet, true = confirmed adult, false = exited.
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [exited, setExited] = useState(false);

  const [input, setInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<Video | null>(null);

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

  const runSearch = useCallback(
    async (q: string, p: number, append: boolean, categoryId: number | null) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ q, page: String(p) });
        if (categoryId) params.set("category", String(categoryId));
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
    },
    [],
  );

  const search = useCallback(
    (q: string, category: Category | null) => {
      const query = q.trim();
      if (!query && !category) return;
      setActiveQuery(query);
      setActiveCategory(category);
      setPage(1);
      setSearched(true);
      void runSearch(query, 1, false, category?.id ?? null);
    },
    [runSearch],
  );

  // Load categories (live, from RedTube) once the gate is passed.
  useEffect(() => {
    if (!confirmed) return;
    void (async () => {
      try {
        const res = await fetch("/api/categories");
        const data = (await res.json()) as CategoriesResponse;
        if (res.ok) setCategories(data.categories);
      } catch {
        // Chips just stay empty — search still works.
      }
    })();
  }, [confirmed]);

  // First load (after the gate): a default search so the page is never empty.
  useEffect(() => {
    if (!confirmed) return;
    const randomPage = 1 + Math.floor(Math.random() * 3);
    setInput(DEFAULT_SEARCH);
    setActiveQuery(DEFAULT_SEARCH);
    setPage(randomPage);
    setSearched(true);
    void runSearch(DEFAULT_SEARCH, randomPage, false, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  const loadMore = () => {
    const next = page + 1;
    setPage(next);
    void runSearch(activeQuery, next, true, activeCategory?.id ?? null);
  };

  // Close the watch modal with ESC.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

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
        {/* Header */}
        <div className="mt-6 flex items-baseline justify-between gap-3">
          <h1 className="text-3xl font-black tracking-tight">
            MABA <span className="text-accent">18+</span>
          </h1>
          <span className="rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
            Adults only (18+)
          </span>
        </div>

        {/* Search */}
        <form
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search(input, null);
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

        {/* Categories — live from RedTube */}
        {categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setInput(c.name);
                  search(c.name, c);
                }}
                className={`rounded-full border px-4 py-1.5 text-sm transition active:scale-95 ${
                  activeCategory?.id === c.id
                    ? "border-accent bg-accent text-white font-bold"
                    : "border-line bg-panel text-zinc-300 hover:border-accent hover:text-white"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Loading skeletons */}
        {loading && (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video rounded-2xl bg-panel" />
                <div className="mt-2 h-4 w-5/6 rounded bg-panel" />
                <div className="mt-1.5 h-3 w-2/3 rounded bg-panel" />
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
              onClick={() => search(activeQuery || input, activeCategory)}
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

        {/* Results grid */}
        {!loading && videos.length > 0 && (
          <>
            <p className="mt-8 mb-3 text-sm text-zinc-400">
              &ldquo;{activeQuery}&rdquo; — {videos.length} videos found
            </p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {videos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setSelected(video)}
                  className="fade-up group block w-full text-left"
                >
                  <div className="relative overflow-hidden rounded-2xl border border-line bg-panel group-hover:border-accent transition">
                    <img
                      src={video.thumbUrl}
                      alt={video.title}
                      loading="lazy"
                      className="aspect-video w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    {video.duration && (
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-bold text-white">
                        {video.duration}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">
                    {video.title}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatViews(video.views)} views · {video.rating} · {video.source}
                  </p>
                </button>
              ))}
            </div>

            {hasMore && (
              <div className="mt-8 text-center">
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

      {/* Watch modal — official embed player */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-6"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Watch video"
        >
          <div
            className="fade-up w-full max-w-3xl rounded-t-3xl sm:rounded-3xl overflow-hidden border border-line bg-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-video w-full bg-black">
              <iframe
                src={selected.embedUrl}
                title={selected.title}
                className="h-full w-full"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-lg leading-snug">{selected.title}</h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    {formatViews(selected.views)} views · {selected.rating}
                    {selected.duration ? ` · ${selected.duration}` : ""} ·{" "}
                    {selected.source}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-zinc-300 hover:border-accent hover:text-white"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <a
                href={selected.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 block text-center rounded-full border border-line px-6 py-3.5 font-bold text-zinc-200 hover:border-accent transition"
              >
                Watch on {selected.source} ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
