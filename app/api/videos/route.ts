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
// Source fetcher (official public API, no key needed)
// ---------------------------------------------------------------------------

/** Eporner — official public API (v2).
 *
 *  NOTE (2026-11-27, verified in a live browser test): RedTube was REMOVED
 *  as a source on purpose. Its embeds no longer play the real video in many
 *  places — they play RedTube's own 1:34 age-verification notice video
 *  instead (geo-block: "your elected officials … are requiring us to verify
 *  your age … we have made the difficult decision to completely disable
 *  access"). Eporner's embeds play the real video inside the site, with
 *  pause / seek / volume / fullscreen controls, so the store now lists
 *  Eporner videos only. */
async function fetchEporner(q: string, page: number): Promise<Video[]> {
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
    .map((v) => ({
      id: `ep-${v.id}`,
      title: v.title || "Untitled video",
      thumbUrl: v.default_thumb?.src || "",
      duration: v.length_min || "",
      views: v.views ?? 0,
      rating: ratingPercent(v.rate),
      url: v.url as string,
      embedUrl: v.embed as string,
      source: "Eporner" as const,
    }))
    .filter((v) => v.thumbUrl);
}

// ---------------------------------------------------------------------------
// Route: GET /api/videos?q=...&page=...
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10) || 1);
  if (!q) {
    return NextResponse.json({ error: "Type something to search." }, { status: 400 });
  }

  let videos: Video[];
  try {
    videos = await fetchEporner(q, page);
  } catch (err) {
    console.error("[videos] source failed:", err);
    return NextResponse.json(
      { error: "Video sources are not responding right now — try again in a bit." },
      { status: 502 },
    );
  }

  // Dedupe by embed URL, newest page first.
  const seen = new Set<string>();
  const merged = videos.filter((v) => {
    if (seen.has(v.embedUrl)) return false;
    seen.add(v.embedUrl);
    return true;
  });

  return NextResponse.json({
    videos: merged,
    sources: { redtube: false, eporner: true },
    hasMore: videos.length >= PAGE_SIZE,
  });
}
