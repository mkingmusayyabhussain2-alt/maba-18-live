// Shared video type for MABA 18+.
// Every video has the same shape, whichever source it came from.

export type VideoSource = "RedTube" | "Eporner";

export interface Video {
  id: string;
  title: string;
  /** Grid thumbnail image. */
  thumbUrl: string;
  /** Duration as shown by the source, e.g. "14:13". */
  duration: string;
  views: number;
  /** Rating as a percent string, e.g. "98%", or "New" when unrated. */
  rating: string;
  /** The video's page on the source site. */
  url: string;
  /** Official embed player URL (iframe src). */
  embedUrl: string;
  source: VideoSource;
}

export interface Category {
  id: number;
  name: string;
}

/** How many videos to show per page. */
export const PAGE_SIZE = 24;

/** Compact view count: 612177 -> "612K", 1200 -> "1.2K". */
export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${n}`;
}
