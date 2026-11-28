import type { MetadataRoute } from "next";
import { buildWatchUrl, type Video } from "@/lib/videos";

const BASE = "https://maba-18-live.vercel.app";
const QUERIES = ["amateur", "blonde", "asian", "teen", "indian", "milf"];
const MAX_URLS = 120;

interface EpornerVideo {
  id?: string;
  title?: string | null;
  views?: number | null;
  rate?: string | number | null;
  url?: string | null;
  length_min?: string | null;
  embed?: string | null;
  default_thumb?: { src?: string | null } | null;
}

/** Sitemap XML mein bare "&" invalid hai — watch URLs mein query params
    hote hain, is liye "&" ko "&amp;" karna zaroori hai (Next.js khud
    escape nahi karta, live file mein raw "&" aa raha tha). */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function ratingPercent(value: string | number | null | undefined): string {
  const n = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  if (!n || Number.isNaN(n)) return "New";
  return `${Math.round((n / 5) * 100)}%`;
}

async function fetchQuery(q: string): Promise<Video[]> {
  const url =
    `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(q)}` +
    `&per_page=24&format=json&page=1`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "MABA-18/1.0" },
    // Cache the API answers for an hour (this build uses cacheComponents,
    // which rejects the `revalidate` segment config).
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { videos?: EpornerVideo[] };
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
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const home: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: new Date(), priority: 1 },
    { url: `${BASE}/photos`, lastModified: new Date(), priority: 0.8 },
    { url: `${BASE}/live`, lastModified: new Date(), priority: 0.8 },
  ];
  try {
    const lists = await Promise.all(QUERIES.map((q) => fetchQuery(q)));
    const seen = new Set<string>();
    const entries: MetadataRoute.Sitemap = [];
    for (let i = 0; i < QUERIES.length && entries.length < MAX_URLS; i++) {
      for (const video of lists[i] || []) {
        if (entries.length >= MAX_URLS) break;
        if (seen.has(video.id)) continue;
        seen.add(video.id);
        entries.push({
          url: escapeXml(`${BASE}${buildWatchUrl(video, QUERIES[i])}`),
          lastModified: new Date(),
          priority: 0.7,
        });
      }
    }
    return [...home, ...entries];
  } catch {
    // Sitemap must never fail the build — homepage only.
    return home;
  }
}
