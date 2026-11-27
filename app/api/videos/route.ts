import { NextRequest, NextResponse } from "next/server";
import { PAGE_SIZE, type Video } from "@/lib/videos";

// ---------------------------------------------------------------------------
// Upstream API shapes (only the fields we need)
// ---------------------------------------------------------------------------

interface RedTubeVideo {
  video_id?: string | number;
  title?: string | null;
  duration?: string | null;
  views?: number | null;
  rating?: string | number | null;
  url?: string | null;
  embed_url?: string | null;
  default_thumb?: string | null;
  thumb?: string | null;
}

interface RedTubeResponse {
  videos?: { video?: RedTubeVideo }[];
}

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

/** RedTube rating is 0-100 already; Eporner rate is 0-5 stars. */
function ratingPercent(value: string | number | null | undefined, max: number): string {
  const n = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  if (!n || Number.isNaN(n)) return "New";
  return `${Math.round((n / max) * 100)}%`;
}

// ---------------------------------------------------------------------------
// Source fetchers (official public APIs, no key needed)
// ---------------------------------------------------------------------------

/** RedTube — official public API. */
async function fetchRedTube(
  q: string,
  page: number,
  categoryId: number | null,
): Promise<Video[]> {
  // NOTE: search + category together returns nothing — use one or the other.
  const params = categoryId
    ? `category=${categoryId}`
    : `search=${encodeURIComponent(q)}`;
  const url =
    `https://api.redtube.com/?data=redtube.Videos.searchVideos` +
    `&${params}&output=json&page=${page}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "MABA-18/1.0" },
  });
  if (!res.ok) throw new Error(`RedTube ${res.status}`);
  const data = (await res.json()) as RedTubeResponse;
  const items = Array.isArray(data?.videos) ? data.videos : [];
  return items
    .map((item) => item?.video)
    .filter((v): v is RedTubeVideo => !!v?.embed_url && !!v?.url)
    .map((v) => ({
      id: `rt-${v.video_id}`,
      title: v.title || "Untitled video",
      thumbUrl: v.default_thumb || v.thumb || "",
      duration: v.duration || "",
      views: v.views ?? 0,
      rating: ratingPercent(v.rating, 100),
      url: v.url as string,
      embedUrl: v.embed_url as string,
      source: "RedTube" as const,
    }))
    .filter((v) => v.thumbUrl);
}

/** Eporner — official public API (v2). */
async function fetchEporner(q: string, page: number): Promise<Video[]> {
  const url =
    `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(q)}` +
    `&per_page=24&format=json&page=${page}`;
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
      rating: ratingPercent(v.rate, 5),
      url: v.url as string,
      embedUrl: v.embed as string,
      source: "Eporner" as const,
    }))
    .filter((v) => v.thumbUrl);
}

// ---------------------------------------------------------------------------
// Route: GET /api/videos?q=...&page=...&category=<id>
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10) || 1);
  const categoryRaw = req.nextUrl.searchParams.get("category") || "";
  const categoryId = categoryRaw ? parseInt(categoryRaw, 10) || null : null;
  // A category chip sends its name as q (for Eporner) and its id (for RedTube).
  if (!q && !categoryId) {
    return NextResponse.json({ error: "Type something to search." }, { status: 400 });
  }

  const jobs: { pageSize: number; run: Promise<Video[]> }[] = [
    { pageSize: 20, run: fetchRedTube(q, page, categoryId) },
    { pageSize: 24, run: fetchEporner(q || "amateur", page) },
  ];
  const sources = { redtube: true, eporner: true };

  const settled = await Promise.allSettled(jobs.map((j) => j.run));
  for (const r of settled) {
    if (r.status === "rejected") {
      console.error("[videos] source failed:", r.reason);
    }
  }
  const lists = settled
    .filter((r): r is PromiseFulfilledResult<Video[]> => r.status === "fulfilled")
    .map((r) => r.value);

  if (lists.length === 0) {
    return NextResponse.json(
      { error: "Video sources are not responding right now — try again in a bit." },
      { status: 502 },
    );
  }

  // Round-robin merge so no single source fills the whole page,
  // and dedupe by embed URL.
  const merged: Video[] = [];
  const seen = new Set<string>();
  let idx = 0;
  let added = true;
  while (added && merged.length < PAGE_SIZE) {
    added = false;
    for (const list of lists) {
      if (merged.length >= PAGE_SIZE) break;
      const video = list[idx];
      if (video && !seen.has(video.embedUrl)) {
        seen.add(video.embedUrl);
        merged.push(video);
        added = true;
      }
    }
    idx++;
  }

  const hasMore = settled.some(
    (r, i) => r.status === "fulfilled" && r.value.length >= jobs[i].pageSize,
  );

  return NextResponse.json({ videos: merged, sources, hasMore });
}
