import type {
  AIResponse,
  NearbyPlace,
  UIComponent,
  UIComponentType,
} from "@/lib/types";

const UI_COMPONENT_TYPES = new Set<UIComponentType>([
  "text",
  "map",
  "place_cards",
  "place_detail",
  "tour_timeline",
  "image_gallery",
  "comparison",
]);

const COMPARISON_FIELDS = new Set([
  "name",
  "category",
  "rating",
  "price_range",
  "distance_km",
  "address",
  "description",
  "contact",
  "opening_hours",
  "cuisine_type",
  "star_rating",
  "entry_fee",
  "has_wifi",
  "has_ac",
  "has_delivery",
  "has_vegetarian",
]);

const CARD_FIELDS = new Set([
  "name",
  "category",
  "rating",
  "price_range",
  "distance",
  "opening_hours",
  "cuisine_type",
  "star_rating",
  "entry_fee",
]);

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown, maxLength = 12_000): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function asFiniteNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function asStringArray(value: unknown, max = 25): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, max);
}

function parseJsonObject(content: string): UnknownRecord | null {
  let candidate = content.trim();
  if (candidate.startsWith("```")) {
    candidate = candidate
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }

  try {
    const parsed = JSON.parse(candidate);
    return isRecord(parsed) ? parsed : null;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(candidate.slice(start, end + 1));
      return isRecord(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

function placeIdFromUnknown(
  value: unknown,
  byId: Map<string, NearbyPlace>,
  byName: Map<string, NearbyPlace>,
): string | null {
  if (typeof value === "string" && byId.has(value)) return value;
  if (!isRecord(value)) return null;

  const id = asString(value.place_id ?? value.id, 100);
  if (id && byId.has(id)) return id;

  const name = asString(value.name ?? value.title ?? value.label, 300);
  return name ? byName.get(name.toLocaleLowerCase())?.place_id ?? null : null;
}

function collectPlaceIds(
  props: UnknownRecord,
  byId: Map<string, NearbyPlace>,
  byName: Map<string, NearbyPlace>,
  max = 20,
): string[] {
  const values: unknown[] = [];
  if (Array.isArray(props.place_ids)) values.push(...props.place_ids);
  if (Array.isArray(props.places)) values.push(...props.places);
  if (props.place_id) values.push(props.place_id);
  if (props.place) values.push(props.place);

  return Array.from(
    new Set(
      values
        .map((value) => placeIdFromUnknown(value, byId, byName))
        .filter((id): id is string => Boolean(id)),
    ),
  ).slice(0, max);
}

function normalizeLayout(value: unknown): "scroll" | "grid" | "list" {
  if (value === "grid" || value === "list") return value;
  return "scroll";
}

function normalizeComponent(
  rawComponent: unknown,
  availablePlaces: NearbyPlace[],
  byId: Map<string, NearbyPlace>,
  byName: Map<string, NearbyPlace>,
): UIComponent | null {
  if (!isRecord(rawComponent)) return null;

  const type = asString(rawComponent.type, 50) as UIComponentType;
  if (!UI_COMPONENT_TYPES.has(type)) return null;
  const props = isRecord(rawComponent.props) ? rawComponent.props : {};

  switch (type) {
    case "text": {
      const content = asString(props.content);
      return content ? { type, props: { content } } : null;
    }

    case "place_cards": {
      const explicitIds = collectPlaceIds(props, byId, byName, 12);
      const placeIds =
        explicitIds.length > 0
          ? explicitIds
          : availablePlaces.slice(0, 8).map((place) => place.place_id);
      if (!placeIds.length) return null;

      return {
        type,
        props: {
          title: asString(props.title, 200),
          layout: normalizeLayout(props.layout),
          place_ids: placeIds,
          show: asStringArray(props.show, 8).filter((field) =>
            CARD_FIELDS.has(field),
          ),
        },
      };
    }

    case "place_detail": {
      const [placeId] = collectPlaceIds(props, byId, byName, 1);
      const resolvedId = placeId ?? availablePlaces[0]?.place_id;
      return resolvedId
        ? { type, props: { place_id: resolvedId } }
        : null;
    }

    case "map": {
      const rawMarkers = Array.isArray(props.markers) ? props.markers : [];
      const markerIds = rawMarkers
        .map((marker) => placeIdFromUnknown(marker, byId, byName))
        .filter((id): id is string => Boolean(id));
      const explicitIds = collectPlaceIds(props, byId, byName, 20);
      const ids = Array.from(new Set([...markerIds, ...explicitIds])).slice(
        0,
        20,
      );
      const places = (
        ids.length ? ids.map((id) => byId.get(id)) : availablePlaces.slice(0, 12)
      ).filter((place): place is NearbyPlace => Boolean(place));
      if (!places.length) return null;

      const markers = places.map((place) => ({
        place_id: place.place_id,
        lat: place.lat,
        lng: place.lng,
        label: place.name,
        place_type: place.category,
      }));
      const rawCenter = isRecord(props.center) ? props.center : {};
      const rawLat = asFiniteNumber(rawCenter.lat);
      const rawLng = asFiniteNumber(rawCenter.lng);
      const center =
        rawLat != null &&
        rawLng != null &&
        Math.abs(rawLat) <= 90 &&
        Math.abs(rawLng) <= 180
          ? { lat: rawLat, lng: rawLng }
          : {
              lat:
                markers.reduce((total, marker) => total + marker.lat, 0) /
                markers.length,
              lng:
                markers.reduce((total, marker) => total + marker.lng, 0) /
                markers.length,
            };
      const zoom = asFiniteNumber(props.zoom);

      return {
        type,
        props: {
          center,
          zoom: zoom != null ? Math.min(Math.max(zoom, 1), 18) : 13,
          markers,
        },
      };
    }

    case "tour_timeline": {
      const rawStops = Array.isArray(props.stops) ? props.stops : [];
      const stops = rawStops
        .map((rawStop, index) => {
          if (!isRecord(rawStop)) return null;
          const placeId = placeIdFromUnknown(
            rawStop.place_id ?? rawStop.place,
            byId,
            byName,
          );
          if (!placeId) return null;
          const duration = asFiniteNumber(rawStop.estimated_duration_min);
          return {
            place_id: placeId,
            stop_order: index + 1,
            estimated_duration_min:
              duration != null
                ? Math.min(Math.max(Math.round(duration), 0), 720)
                : 0,
            tips: asString(rawStop.tips, 600),
          };
        })
        .filter((stop): stop is NonNullable<typeof stop> => Boolean(stop))
        .slice(0, 12);

      return stops.length
        ? {
            type,
            props: {
              title: asString(props.title, 200),
              stops,
            },
          }
        : null;
    }

    case "comparison": {
      const placeIds = collectPlaceIds(props, byId, byName, 4);
      if (placeIds.length < 2) return null;
      const fields = asStringArray(props.fields, 8).filter((field) =>
        COMPARISON_FIELDS.has(field),
      );
      return {
        type,
        props: {
          title: asString(props.title, 200),
          place_ids: placeIds,
          fields:
            fields.length > 0
              ? fields
              : ["name", "rating", "price_range", "distance_km"],
        },
      };
    }

    case "image_gallery": {
      const [placeId] = collectPlaceIds(props, byId, byName, 1);
      if (!placeId || !byId.get(placeId)?.images?.length) return null;
      return {
        type,
        props: {
          title: asString(props.title, 200),
          place_id: placeId,
        },
      };
    }
  }

  return null;
}

export function normalizeAIResponse(
  content: string,
  availablePlaces: NearbyPlace[],
): AIResponse {
  const parsed = parseJsonObject(content);
  const byId = new Map(
    availablePlaces.map((place) => [place.place_id, place] as const),
  );
  const byName = new Map(
    availablePlaces.map(
      (place) => [place.name.toLocaleLowerCase(), place] as const,
    ),
  );

  const parsedReply = parsed ? asString(parsed.reply) : "";
  const rawComponents = parsed
    ? Array.isArray(parsed.ui_components)
      ? parsed.ui_components
      : typeof parsed.type === "string"
        ? [parsed]
        : []
    : [];

  const normalized = rawComponents
    .map((component) =>
      normalizeComponent(component, availablePlaces, byId, byName),
    )
    .filter((component): component is UIComponent => Boolean(component));

  const componentReply =
    normalized.find((component) => component.type === "text")?.props.content;
  const reply =
    parsedReply ||
    (typeof componentReply === "string" ? componentReply : "") ||
    (parsed ? "တောင်းဆိုမှုအတွက် အဖြေကို ပြင်ဆင်၍မရပါ။" : content.trim()) ||
    "တောင်းဆိုမှုကို လုပ်ဆောင်၍မရပါ။ ထပ်မံကြိုးစားပါ။";

  const uiComponents: UIComponent[] = [
    { type: "text", props: { content: reply } },
    ...normalized.filter((component) => component.type !== "text"),
  ];

  const referencedIds = extractPlaceIdsFromComponents(uiComponents);
  const selectedPlaces = referencedIds
    .map((id) => byId.get(id))
    .filter((place): place is NearbyPlace => Boolean(place));

  return {
    reply,
    ui_components: uiComponents,
    places:
      selectedPlaces.length > 0
        ? selectedPlaces
        : availablePlaces.slice(0, 20),
  };
}

export function extractPlaceIdsFromComponents(
  components: UIComponent[] | unknown,
): string[] {
  if (!Array.isArray(components)) return [];
  const ids: string[] = [];

  for (const component of components) {
    if (!isRecord(component) || !isRecord(component.props)) continue;
    ids.push(...asStringArray(component.props.place_ids, 25));
    const placeId = asString(component.props.place_id, 100);
    if (placeId) ids.push(placeId);
    if (isRecord(component.props.place)) {
      const inlineId = asString(
        component.props.place.place_id ?? component.props.place.id,
        100,
      );
      if (inlineId) ids.push(inlineId);
    }
    if (Array.isArray(component.props.places)) {
      for (const place of component.props.places) {
        if (!isRecord(place)) continue;
        const inlineId = asString(place.place_id ?? place.id, 100);
        if (inlineId) ids.push(inlineId);
      }
    }

    if (Array.isArray(component.props.stops)) {
      for (const stop of component.props.stops) {
        if (!isRecord(stop)) continue;
        const stopId = asString(stop.place_id, 100);
        if (stopId) ids.push(stopId);
      }
    }

    if (Array.isArray(component.props.markers)) {
      for (const marker of component.props.markers) {
        if (!isRecord(marker)) continue;
        const markerId = asString(marker.place_id, 100);
        if (markerId) ids.push(markerId);
      }
    }
  }

  return Array.from(new Set(ids)).slice(0, 50);
}
