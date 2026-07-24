import { NextResponse } from "next/server";
import { createClient as createSupabaseServer } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { placeTypeLabel } from "@/lib/utils";

interface DashboardPlace {
  id: string;
  name: string;
  category: string;
  address: string | null;
  contact: string | null;
  description: string | null;
  images: unknown;
  rating: number | null;
  created_at: string;
  updated_at: string;
}

async function isAdmin(): Promise<boolean> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  return profile?.is_admin === true;
}

function hasText(value: string | null) {
  return Boolean(value?.trim());
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const supabase = createServiceClient();
    const [
      placesResult,
      profilesResult,
      sessionsResult,
      searchesResult,
      toursResult,
    ] = await Promise.all([
      supabase
        .from("places")
        .select(
          "id,name,category,address,contact,description,images,rating,created_at,updated_at",
          { count: "exact" },
        )
        .order("updated_at", { ascending: false })
        .limit(1000),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase
        .from("chat_sessions")
        .select("*", { count: "exact", head: true }),
      supabase
        .from("search_history")
        .select("*", { count: "exact", head: true }),
      supabase.from("tours").select("*", { count: "exact", head: true }),
    ]);

    if (placesResult.error) {
      throw placesResult.error;
    }

    const places = (placesResult.data ?? []) as DashboardPlace[];
    const total = placesResult.count ?? places.length;
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const ratedPlaces = places.filter((place) => place.rating !== null);

    const coverageCounts = {
      address: places.filter((place) => hasText(place.address)).length,
      description: places.filter((place) => hasText(place.description)).length,
      images: places.filter(
        (place) => Array.isArray(place.images) && place.images.length > 0,
      ).length,
      contact: places.filter((place) => hasText(place.contact)).length,
      rating: ratedPlaces.length,
    };

    const coverageTotal = Object.values(coverageCounts).reduce(
      (sum, count) => sum + count,
      0,
    );
    const contentCompleteness =
      total === 0
        ? 0
        : Math.round((coverageTotal / (total * 5)) * 100);

    const categoryMap = new Map<string, number>();
    for (const place of places) {
      categoryMap.set(
        place.category,
        (categoryMap.get(place.category) ?? 0) + 1,
      );
    }

    const categoryCounts = Array.from(categoryMap.entries())
      .map(([category, count]) => ({
        category,
        label: placeTypeLabel(category),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const countErrors = [
      profilesResult.error,
      sessionsResult.error,
      searchesResult.error,
      toursResult.error,
    ].filter(Boolean);

    if (countErrors.length > 0) {
      console.warn("GET /api/admin/dashboard partial count errors:", countErrors);
    }

    return NextResponse.json({
      summary: {
        totalPlaces: total,
        categories: categoryCounts.length,
        averageRating:
          ratedPlaces.length > 0
            ? Number(
                (
                  ratedPlaces.reduce(
                    (sum, place) => sum + (place.rating ?? 0),
                    0,
                  ) / ratedPlaces.length
                ).toFixed(1),
              )
            : null,
        ratedPlaces: ratedPlaces.length,
        contentCompleteness,
        addedLast30Days: places.filter(
          (place) => new Date(place.created_at).getTime() >= thirtyDaysAgo,
        ).length,
        lastUpdated: places[0]?.updated_at ?? null,
      },
      coverage: {
        address: { complete: coverageCounts.address, total },
        description: { complete: coverageCounts.description, total },
        images: { complete: coverageCounts.images, total },
        contact: { complete: coverageCounts.contact, total },
        rating: { complete: coverageCounts.rating, total },
      },
      categoryCounts,
      recentPlaces: places.slice(0, 6).map((place) => ({
        id: place.id,
        name: place.name,
        category: place.category,
        rating: place.rating,
        updatedAt: place.updated_at,
      })),
      activity: {
        users: profilesResult.count ?? 0,
        chatSessions: sessionsResult.count ?? 0,
        searches: searchesResult.count ?? 0,
        tours: toursResult.count ?? 0,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/dashboard error:", error);
    return NextResponse.json(
      { error: "Unable to load dashboard statistics" },
      { status: 500 },
    );
  }
}
