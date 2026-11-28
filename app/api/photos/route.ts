import { NextRequest, NextResponse } from "next/server";
import { PAGE_SIZE, type Video } from "@/lib/videos";

// ---------------------------------------------------------------------------
// Upstream API shape (only the fields we need)
// ---------------------------------------------------------------------------

interface EpornerThumb {
  src?: string | null;
}

interface EpornerVideo {
  id?: string;
  title?: string | null;
  views?: number | null;
  rate?: string | number | null;
  url?: string | null;
  length_min?: string | null;
  embed?: string | null;
  default_thumb?: EpornerThumb | null;
  thumbs?: EpornerThumb[] | null;
}

interface EpornerResponse {
  videos?: EpornerVideo[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Eporner rate is 0-5 stars — show it as a percent. */
function ratingPercent(value: string | number | null | undefined): string {
  const n = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  if (!n || Number.isNaN(n)) return "New";
  return `${Math.round((n / 5) * 100)}%`;
}

// ---------------------------------------------------------------------------
// Source fetcher (official public API, no key needed) — same videos as the
// Videos section, but with EVERY still (default thumb + all thumbs) so the
// Photos section shows the same videos' photos.
// ---------------------------------------------------------------------------

async function fetchEpornerPhotos(q: string, page: number): Promise<Video[]> {
  const url =
    `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(q)}` +
    `&per_page=${PAGE_SIZE}&format=json&page=${page}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "MABA-18/1.0" },
  });
  if (!res.ok) throw new Error(`Eporner ${res.status}`);
  const data = (await res.json()) as EpornerResponse;
  const items = Array.isArray(data?.videos) ? data.videos : [];
  return items
    .filter((v) => v?.embed && v?.url)
    .map((v) => {
      // All stills for this video, default thumb first, de-duplicated.
      const seen = new Set<string>();
      const thumbs: string[] = [];
      const add = (src?: string | null) => {
        if (src && src.startsWith("https://") && !seen.has(src)) {
          seen.add(src);
          thumbs.push(src);
        }
      };
      add(v.default_thumb?.src);
      (v.thumbs || []).forEach((t) => add(t.src));
      return {
        id: `ep-${v.id}`,
        title: v.title || "Untitled video",
        thumbUrl: v.default_thumb?.src || "",
        thumbs,
        duration: v.length_min || "",
        views: v.views ?? 0,
        rating: ratingPercent(v.rate),
        url: v.url as string,
        embedUrl: v.embed as string,
        source: "Eporner" as const,
      };
    })
    .filter((v) => v.thumbs && v.thumbs.length > 0);
}

// ---------------------------------------------------------------------------
// Route: GET /api/photos?q=...&page=...
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10) || 1);
  if (!q) {
    return NextResponse.json({ error: "Type something to search." }, { status: 400 });
  }

  let photos: Video[];
  try {
    photos = await fetchEpornerPhotos(q, page);
  } catch (err) {
    console.error("[photos] source failed:", err);
    return NextResponse.json(
      { error: "Photo sources are not responding right now — try again in a bit." },
      { status: 502 },
    );
  }

  // Dedupe by embed URL, newest page first.
  const seen = new Set<string>();
  const merged = photos.filter((v) => {
    if (seen.has(v.embedUrl)) return false;
    seen.add(v.embedUrl);
    return true;
  });

  return NextResponse.json({
    photos: merged,
    sources: { redtube: false, eporner: true },
    hasMore: photos.length >= PAGE_SIZE,
  });
}
