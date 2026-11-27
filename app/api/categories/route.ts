import { NextResponse } from "next/server";
import type { Category } from "@/lib/videos";

interface RedTubeCategory {
  id?: number;
  category?: string | null;
}

interface RedTubeCategoriesResponse {
  categories?: RedTubeCategory[];
}

/** GET /api/categories — live category list from RedTube's official API. */
export async function GET() {
  try {
    const res = await fetch(
      "https://api.redtube.com/?data=redtube.Categories.getCategoriesList&output=json",
      {
        signal: AbortSignal.timeout(10000),
        headers: { "User-Agent": "MABA-18/1.0" },
        next: { revalidate: 3600 },
      },
    );
    if (!res.ok) throw new Error(`RedTube ${res.status}`);
    const data = (await res.json()) as RedTubeCategoriesResponse;
    const categories: Category[] = (Array.isArray(data?.categories) ? data.categories : [])
      .filter((c) => c?.id && c?.category)
      .map((c) => ({ id: c.id as number, name: c.category as string }));
    return NextResponse.json({ categories });
  } catch (err) {
    console.error("[categories] failed:", err);
    return NextResponse.json(
      { error: "Categories are not loading right now — try again in a bit." },
      { status: 502 },
    );
  }
}
