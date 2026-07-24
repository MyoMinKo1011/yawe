"use client";

import type { NearbyPlace } from "@/lib/types";
import { placeTypeLabel } from "@/lib/utils";
import { Navigation, Star, Clock, Heart, MapPin } from "lucide-react";
import type { DynamicRendererAction } from "@/components/chat/DynamicRenderer";
import { cn } from "@/lib/utils";

interface PlaceCardsBlockProps {
  place_ids?: string[];
  layout?: "horizontal_scroll" | "grid" | "list" | "scroll";
  show?: string[];
  places: NearbyPlace[];
  inlinePlaces?: NearbyPlace[];
  onAction?: (action: DynamicRendererAction) => void;
  disabled?: boolean;
}

function placeField(place: NearbyPlace, field: string): string | null {
  switch (field) {
    case "name":
      return place.name;
    case "price_level": {
      const price = place.data?.price_range as string;
      return price || null;
    }
    case "rating":
      return place.rating != null ? `★ ${place.rating.toFixed(1)}` : null;
    case "match_reason":
      return null;
    case "distance":
      return place.distance_km != null
        ? `${place.distance_km.toFixed(1)} ကီလိုမီတာ`
        : null;
    case "category":
      return placeTypeLabel(place.category);
    default: {
      const val = place.data?.[field];
      if (val == null) return null;
      if (typeof val === "string") return val;
      if (typeof val === "boolean") return val ? "ရှိ" : "မရှိ";
      return String(val);
    }
  }
}

function PlaceCardItem({
  place,
  showFields,
  onAction,
  disabled,
  scrollCard = false,
}: {
  place: NearbyPlace;
  showFields: string[];
  onAction?: (action: DynamicRendererAction) => void;
  disabled?: boolean;
  scrollCard?: boolean;
}) {
  return (
    <article
      className={cn(
        "group min-w-0 rounded-2xl border border-border/80 bg-card p-3.5 text-left flex flex-col gap-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md",
        scrollCard && "w-[236px] shrink-0 sm:w-[260px]",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-sm break-words leading-6">
          {place.name}
        </p>
        {place.rating != null ? (
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 flex items-center gap-1">
            <Star size={10} className="fill-amber-500 text-amber-500" />
            {place.rating.toFixed(1)}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground">
        <span className="rounded-full bg-muted px-2 py-1 break-words">
          {placeTypeLabel(place.category)}
        </span>
        {Boolean(place.data?.price_range) && (
          <span className="font-semibold text-emerald-700">
            {String(place.data.price_range)}
          </span>
        )}
      </div>

      {place.address && (
        <p className="line-clamp-2 text-xs text-muted-foreground flex items-start gap-1.5 leading-5">
          <MapPin size={11} className="mt-1 shrink-0 text-primary" />
          <span>{place.address}</span>
        </p>
      )}

      {showFields.map((field) => {
        if (
          field === "name" ||
          field === "category" ||
          field === "rating" ||
          field === "price_range"
        ) {
          return null;
        }
        const value = placeField(place, field);
        if (!value) return null;
        return (
          <p key={field} className="text-xs text-muted-foreground">
            {value}
          </p>
        );
      })}

      {place.distance_km != null && place.distance_km > 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <span>{place.distance_km.toFixed(1)} ကီလိုမီတာ</span>
          {place.duration_sec > 0 && (
            <>
              <span className="text-border">·</span>
              <Clock size={10} />
              <span>{Math.round(place.duration_sec / 60)} မိနစ်</span>
            </>
          )}
        </p>
      )}

      <div className="mt-auto flex items-center gap-2 border-t border-border/70 pt-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onAction?.({
              type: "show_directions",
              payload: { place },
            })
          }
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Navigation size={12} />
          လမ်းညွှန်
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onAction?.({
              type: "save_place",
              payload: { place },
            })
          }
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          aria-label={`${place.name} ကို သိမ်းရန်`}
          title="သိမ်းရန်"
        >
          <Heart size={13} />
        </button>
      </div>
    </article>
  );
}

export function PlaceCardsBlock({
  place_ids = [],
  layout = "horizontal_scroll",
  show = [],
  places,
  inlinePlaces,
  onAction,
  disabled,
}: PlaceCardsBlockProps) {
  const matched = inlinePlaces?.length
    ? inlinePlaces
    : place_ids.length > 0
      ? places.filter((p) => place_ids.includes(p.place_id))
      : places.slice(0, 8);

  if (!matched.length) {
    return (
      <p className="text-sm text-muted-foreground">နေရာများ မတွေ့ပါ</p>
    );
  }

  if (layout === "scroll" || layout === "horizontal_scroll") {
    return (
      <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 scrollbar-thin">
        {matched.map((place) => (
          <div key={place.place_id} className="snap-start">
            <PlaceCardItem
              place={place}
              showFields={show}
              onAction={onAction}
              disabled={disabled}
              scrollCard
            />
          </div>
        ))}
      </div>
    );
  }

  if (layout === "grid") {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {matched.map((place) => (
          <PlaceCardItem
            key={place.place_id}
            place={place}
            showFields={show}
            onAction={onAction}
            disabled={disabled}
          />
        ))}
      </div>
    );
  }

  if (layout === "list") {
    return (
      <div className="space-y-2">
        {matched.map((place) => (
          <button
            key={place.place_id}
            disabled={disabled}
            onClick={() =>
              onAction?.({
                type: "show_directions",
                payload: { place },
              })
            }
            className="w-full flex items-center justify-between rounded-lg border border-border p-3 hover:border-primary/50 hover:bg-muted/30 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm break-words">{place.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {placeTypeLabel(place.category)}
                {place.rating ? ` · ${place.rating.toFixed(1)} ★` : ""}
              </p>
            </div>
            <div className="text-xs text-muted-foreground shrink-0 ml-3 text-right">
              {place.distance_km != null && place.distance_km > 0 ? (
                <p>{place.distance_km.toFixed(1)} ကီလိုမီတာ</p>
              ) : null}
              {place.duration_sec > 0 && (
                <p>{Math.round(place.duration_sec / 60)} မိနစ်</p>
              )}
            </div>
          </button>
        ))}
      </div>
    );
  }

  return null;
}
