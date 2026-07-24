import { type NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseServer } from "@/lib/supabase/server";
import { extractPlaceIdsFromComponents } from "@/lib/chat/response";
import type { ChatMessage, NearbyPlace, PlaceCategory } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: session } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { data: messages, error: messagesError } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("session_id", id)
    .order("created_at", { ascending: true });

  if (messagesError) {
    return NextResponse.json(
      { error: "Failed to load messages" },
      { status: 500 },
    );
  }

  const typedMessages = (messages ?? []) as ChatMessage[];
  const placeIds = Array.from(
    new Set(
      typedMessages.flatMap((message) => {
        const metadata = message.metadata as Record<string, unknown> | null;
        return extractPlaceIdsFromComponents(metadata?.ui_components);
      }),
    ),
  );

  let places: NearbyPlace[] = [];
  if (placeIds.length > 0) {
    const { data: placeRows } = await supabase
      .from("places")
      .select("*")
      .in("id", placeIds);
    places = ((placeRows ?? []) as Array<Record<string, unknown>>).map(
      (row) => ({
        category: row.category as PlaceCategory,
        place_id: row.id as string,
        name: row.name as string,
        lat: row.lat as number,
        lng: row.lng as number,
        address: (row.address as string) ?? null,
        contact: (row.contact as string) ?? null,
        description: (row.description as string) ?? null,
        images: (row.images as string[]) ?? [],
        tags: (row.tags as string[]) ?? [],
        rating: (row.rating as number) ?? null,
        data: (row.data as Record<string, unknown>) ?? {},
        distance_km: 0,
        duration_sec: 0,
      }),
    );
  }

  const hydratedMessages = typedMessages.map((message) => {
    if (message.role !== "assistant") return message;
    const metadata = (message.metadata ?? {}) as Record<string, unknown>;
    if (Array.isArray(metadata.places) && metadata.places.length > 0) {
      return message;
    }
    const messagePlaceIds = new Set(
      extractPlaceIdsFromComponents(metadata.ui_components),
    );
    return {
      ...message,
      metadata: {
        ...metadata,
        places: places.filter((place) => messagePlaceIds.has(place.place_id)),
      },
    };
  });

  return NextResponse.json({ messages: hydratedMessages });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("chat_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete session" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
