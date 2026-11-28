"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buildWatchUrl, formatViews, type Video } from "@/lib/videos";
import SiteTabs from "@/app/tabs";
import AdBanner from "@/app/ad-banner";

const AGE_KEY = "maba18-confirmed";

/** First load: a generic search so the page is never empty. */
const DEFAULT_SEARCH = "amateur";

interface PhotosResponse {
  photos: Video[];
  hasMore: boolean;
  error?: string;
}

export default function PhotosPage() {
  // Age gate: null = not checked yet, true = confirmed adult, false = exited.
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [exited, setExited] = useState(false);

  const [input, setInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [photos, setPhotos] = useState<Video[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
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

  const runSearch = useCallback(async (q: string, p: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q, page: String(p) });
      const res = await fetch(`/api/photos?${params.toString()}`);
      const data = (await res.json()) as PhotosResponse;
      if (!res.ok) {
        setError(data.error || "Something went wrong — try again.");
        if (!append) setPhotos([]);
        return;
      }
      setHasMore(data.hasMore);
      setPhotos((prev) => {
        if (!append) return data.photos;
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...data.photos.filter((v) => !seen.has(v.id))];
      });
    } catch {
      setError("No response from the internet or server — try again.");
      if (!append) setPhotos([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  const search = useCallback(
    (q: string) => {
      const query = q.trim();
      if (!query) return;
      setActiveQuery(query);
      setPage(1);
      setSearched(true);
      void runSearch(query, 1, false);
    },
    [runSearch],
  );

  // First load (after the gate): the ?q from the URL if present,
  // otherwise a default search so the page is never empty.
  useEffect(() => {
    if (!confirmed) return;
    const fromUrl =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("q")?.trim() || ""
        : "";
    const firstQuery = fromUrl || DEFAULT_SEARCH;
    const firstPage = fromUrl ? 1 : 1 + Math.floor(Math.random() * 3);
    setInput(firstQuery);
    setActiveQuery(firstQuery);
    setPage(firstPage);
    setSearched(true);
    void runSearch(firstQuery, firstPage, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  const loadMore = () => {
    const next = page + 1;
    setPage(next);
    void runSearch(activeQuery, next, true);
  };

  // Clicking a photo opens its video's watch page.
  const openPhoto = (video: Video) => {
    router.push(buildWatchUrl(video, activeQuery));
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

  // Flatten: every video's stills become one photo each.
  const flat = photos.flatMap((video) =>
    (video.thumbs || []).map((src, i) => ({ video, src, key: `${video.id}-${i}` })),
  );

  return (
    <div className="flex flex-col flex-1">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 flex-1">
        {/* Top: back + search only, tabs below it. */}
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
                search(input);
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search photos..."
                className="flex-1 min-w-0 rounded-full border border-line bg-panel px-5 py-3.5 text-base text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-accent"
                aria-label="Photo search"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-accent px-6 py-3.5 text-base font-bold text-white hover:brightness-110 active:scale-95 transition"
              >
                Search
              </button>
            </form>
          </div>
          <SiteTabs active="photos" />
        </div>

        {/* Loading skeletons */}
        {loading && (
          <div className="mt-6 columns-2 gap-4 sm:columns-3 lg:columns-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="mb-4 break-inside-avoid animate-pulse">
                <div className="aspect-video rounded-2xl bg-panel" />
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

        {/* Empty state — no fake photos */}
        {!loading && !error && searched && flat.length === 0 && (
          <div className="mt-10 rounded-2xl border border-line bg-panel p-8 text-center">
            <p className="text-2xl">🔍</p>
            <p className="text-lg font-bold mt-2">Nothing found</p>
            <p className="text-zinc-400 mt-1">
              No photos found for &ldquo;{activeQuery}&rdquo;. Try another word.
            </p>
          </div>
        )}

        {/* Photo grid — masonry, image-only cards. Click opens the video. */}
        {!loading && flat.length > 0 && (
          <>
            <div className="mt-6 columns-2 gap-4 sm:columns-3 lg:columns-4">
              {flat.map(({ video, src, key }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openPhoto(video)}
                  className="fade-up group relative mb-4 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-line bg-panel text-left transition group-hover:border-accent"
                >
                  <span className="absolute inset-0 flex items-center justify-center text-3xl text-zinc-600">
                    ▶
                  </span>
                  <img
                    src={src}
                    alt={video.title}
                    loading="lazy"
                    className="relative w-full object-cover group-hover:scale-105 transition duration-300"
                    onError={(e) => {
                      e.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  <span className="absolute inset-0 flex items-end opacity-0 group-hover:opacity-100 transition">
                    <span className="w-full bg-gradient-to-t from-black/90 to-transparent px-3 pb-2 pt-8 text-left">
                      <span className="block line-clamp-2 text-sm font-semibold text-white">
                        {video.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-zinc-300">
                        {formatViews(video.views)} views · {video.rating} · ▶
                        Play video
                      </span>
                    </span>
                  </span>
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

        {/* ExoClick 300x250 banner */}
        <AdBanner />
      </main>

      <footer className="border-t border-line py-4 px-4 text-center text-xs leading-relaxed text-zinc-500">
        <img src="/logo.svg" alt="MABA 18+" className="mx-auto h-7 w-auto" />
        <p className="mt-2">
          Adults only (18+). All photos are from the same videos — hosted by
          their original platform.
        </p>
      </footer>
    </div>
  );
}
