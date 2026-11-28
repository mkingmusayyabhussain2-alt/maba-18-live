import { NextRequest, NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Chaturbate — official public affiliate API (onlinerooms).
// Needs the affiliate username (wm) + the viewer's IP (client_ip).
// The wm code is the owner's public affiliate username ("maba18live") — it
// appears in Chaturbate's public promo links, so it is NOT a secret; it is
// still kept server-side only and is NEVER included in any API response.
// Env var wins; the literal username below is only the fallback.
// Without a wm the Live section shows a "coming soon" card, never fake rooms.
// ---------------------------------------------------------------------------

export interface LiveRoom {
  username: string;
  imageUrl: string;
  /** Viewers in the room right now. */
  viewers: number;
  age: number | null;
  tags: string[];
  location: string;
  secondsOnline: number;
  /** Official room page on Chaturbate. */
  roomUrl: string;
}

interface CbRoom {
  username?: string | null;
  image_url?: string | null;
  num_users?: number | null;
  age?: number | null;
  tags?: unknown;
  location?: string | null;
  seconds_online?: number | null;
  chat_room_url?: string | null;
  gender?: string | null;
}

interface CbResponse {
  results?: CbRoom[];
  count?: number;
}

export async function GET(req: NextRequest) {
  const wm = (process.env.CHATURBATE_WM || "maba18live").trim();
  if (!wm) {
    // Live is wired up but the affiliate code is not set yet — the page
    // shows the setup-pending card. Never throw, never expose the wm.
    return NextResponse.json({ configured: false, rooms: [] as LiveRoom[] });
  }

  const forwarded = req.headers.get("x-forwarded-for");
  const clientIp =
    forwarded?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "";

  try {
    const url =
      `https://chaturbate.com/api/public/affiliates/onlinerooms/` +
      `?wm=${encodeURIComponent(wm)}` +
      `&client_ip=${encodeURIComponent(clientIp)}` +
      `&format=json&limit=48`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": "MABA-18/1.0" },
      // Cache the room list for a minute — live enough, without hammering it.
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error(`Chaturbate ${res.status}`);
    const data = (await res.json()) as CbResponse;
    const items = Array.isArray(data?.results) ? data.results : [];

    const rooms: LiveRoom[] = items
      .filter((r) => r?.username && r?.image_url)
      // This section is for girls: keep female rooms when the API says
      // the gender, keep rooms where it says nothing (defensive).
      .filter((r) => {
        if (!r.gender) return true;
        const g = String(r.gender).toLowerCase();
        return g === "female" || g === "f";
      })
      .map((r) => ({
        username: r.username as string,
        imageUrl: r.image_url as string,
        viewers: typeof r.num_users === "number" ? r.num_users : 0,
        age: typeof r.age === "number" ? r.age : null,
        tags: Array.isArray(r.tags)
          ? (r.tags as unknown[]).filter((t): t is string => typeof t === "string")
          : [],
        location: typeof r.location === "string" ? r.location : "",
        secondsOnline: typeof r.seconds_online === "number" ? r.seconds_online : 0,
        roomUrl:
          typeof r.chat_room_url === "string" && r.chat_room_url
            ? r.chat_room_url
            : `https://chaturbate.com/${r.username}/`,
      }));

    return NextResponse.json({ configured: true, rooms });
  } catch (err) {
    console.error("[live] source failed:", err);
    return NextResponse.json({
      configured: true,
      rooms: [] as LiveRoom[],
      error: "Live abhi load nahi ho raha — thodi der baad try karo.",
    });
  }
}
