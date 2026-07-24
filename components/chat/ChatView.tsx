"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useChat } from "@/hooks/useChat";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { DirectionsPopup } from "@/components/chat/DirectionsSheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useGeolocation } from "@/hooks/useGeolocation";
import type { DynamicRendererAction } from "@/components/chat/DynamicRenderer";
import type { NearbyPlace, GeoPosition } from "@/lib/types";
import { toast } from "sonner";
import {
  MapPin,
  AlertTriangle,
  Compass,
  Utensils,
  Landmark,
  Hotel,
  Coffee,
  RotateCcw,
} from "lucide-react";

const SUGGESTIONS = [
  {
    label: "အကောင်းဆုံး မြန်မာစားသောက်ဆိုင်များ",
    query: "ပြည်မြို့ရဲ့ အကောင်းဆုံး မြန်မာစားသောက်ဆိုင်များ",
    icon: Utensils,
  },
  {
    label: "လည်ပတ်စရာ ဘုရားစေတီများ",
    query: "လည်ပတ်စရာ ဘုရားစေတီများ",
    icon: Landmark,
  },
  {
    label: "တစ်ရက်တာ ခရီးစဉ်",
    query: "တစ်ရက်တာ ခရီးစဉ် စီစဉ်ပေးပါ",
    icon: Compass,
  },
  {
    label: "အဆင့်ကောင်းတဲ့ ဟိုတယ်များ",
    query: "အဆင့်ကောင်းတဲ့ ဟိုတယ်များ",
    icon: Hotel,
  },
  {
    label: "အနီးအနားက ကော်ဖီဆိုင်များ",
    query: "အနီးအနားက ကော်ဖီဆိုင်များ",
    icon: Coffee,
  },
] as const;

export function ChatView() {
  const {
    messages,
    loading,
    sessionLoading,
    error,
    sessionId,
    sendMessage,
    startNewSession,
  } = useChat();
  const { location, error: geoError, loading: geoLoading, getLocation } = useGeolocation();
  const { displayName, avatarUrl } = useSupabase();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [directions, setDirections] = useState<{
    place: NearbyPlace;
    origin: GeoPosition;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (geoError) {
      toast.warning(geoError, {
        duration: 6000,
        action: {
          label: "ထပ်ကြိုးစား",
          onClick: () => getLocation(),
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoError]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [messages]);

  const handleAction = useCallback(
    async (action: DynamicRendererAction) => {
      switch (action.type) {
        case "show_directions": {
          const place = action.payload.place;
          if (!place) return;
          if (!location) {
            toast.error("တည်နေရာကို ဦးစွာဖွင့်ပေးပါ");
            return;
          }
          const origin = location;
          setDirections({ place, origin });
          break;
        }
        case "save_place": {
          const places = (action.payload.places as NearbyPlace[] | undefined) ?? [];
          const singlePlace = action.payload.place as NearbyPlace | undefined;
          const allToSave = places.length > 0 ? places : singlePlace ? [singlePlace] : [];

          if (allToSave.length === 0) return;

          setSaving(true);
          let saved = 0;
          let failed = 0;
          for (const place of allToSave) {
            try {
              const res = await fetch("/api/favorites", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  place_id: place.place_id,
                  place_data: {
                    name: place.name,
                    category: place.category,
                    rating: place.rating,
                    address: place.address,
                    distance_km: place.distance_km,
                    duration_sec: place.duration_sec,
                    lat: place.lat,
                    lng: place.lng,
                    images: place.images,
                  },
                }),
              });
              if (res.ok) saved++;
              else failed++;
            } catch {
              failed++;
            }
          }
          setSaving(false);
          if (failed > 0) {
            toast.error(`${saved} နေရာ သိမ်းဆည်းပြီး · ${failed} နေရာ မအောင်မြင်ပါ`);
          } else {
            toast.success(`${saved} နေရာ သိမ်းဆည်းလိုက်ပါပြီ`);
          }
          break;
        }
        default:
          break;
      }
    },
    [location]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0 max-w-4xl mx-auto w-full px-3 sm:px-5">
      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center py-8 sm:py-12">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary shadow-sm">
            <Compass size={26} />
          </div>
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Your local Pyay guide
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight px-2 text-balance">
              ပြည်မြို့ကို AI ဖြင့် ရှာဖွေပါ
            </h1>
            <p className="text-muted-foreground max-w-xl text-sm sm:text-base px-2 leading-7 text-balance">
              ပြည်မြို့အကြောင်း မေးမြန်းပါ — စားသောက်ဆိုင်များ၊ ဘုရားများ၊
              ဟိုတယ်များ၊ ခရီးစဉ်များ နှင့် အခြားအကြောင်းအရာများ
            </p>
          </div>
          <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map(({ label, query, icon: Icon }) => (
              <button
                key={query}
                type="button"
                disabled={sessionLoading || !sessionId}
                onClick={() =>
                  sendMessage(query, location?.lat, location?.lng)
                }
                className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-card/70 px-4 py-3 text-left text-sm shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:bg-card hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                  <Icon size={15} />
                </span>
                <span className="leading-6">{label}</span>
              </button>
            ))}
          </div>
          <div
            className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-5 min-h-5"
            aria-live="polite"
          >
            {sessionLoading ? (
              <>
                <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                စကားပြောခန်း ပြင်ဆင်နေသည်...
              </>
            ) : error && !sessionId ? (
              <button
                type="button"
                onClick={() => startNewSession()}
                className="inline-flex items-center gap-1.5 text-destructive hover:underline"
              >
                <RotateCcw size={12} />
                {error} ထပ်ကြိုးစားရန်
              </button>
            ) : geoLoading ? (
              <>
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                နေရာရှာဖွေနေသည်...
              </>
            ) : geoError ? (
              <>
                <AlertTriangle size={12} className="text-amber-500" />
                {geoError.length > 60 ? geoError.slice(0, 60) + "..." : geoError}
              </>
            ) : location ? (
              <>
                <MapPin size={12} className="text-green-500" />
                နေရာရရှိပါပြီ
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto py-5 sm:py-7 space-y-6 scrollbar-none min-w-0">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} displayName={displayName} avatarUrl={avatarUrl} onAction={handleAction} disabled={saving} />
          ))}
          {loading && (
            <div className="flex items-start gap-3" aria-live="polite">
              <div className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Compass size={15} className="text-primary animate-pulse" />
              </div>
              <div className="space-y-2 flex-1 rounded-2xl rounded-tl-md border border-border/70 bg-card p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      <div className="sticky bottom-0 bg-gradient-to-t from-background via-background to-background/0 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] px-1 sm:px-0">
        {error && sessionId && !loading && (
          <div
            className="mb-2 flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            role="alert"
          >
            <AlertTriangle size={13} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <ChatInput
          onSubmit={(msg) =>
            sendMessage(msg, location?.lat, location?.lng)
          }
          loading={loading}
          disabled={sessionLoading || !sessionId}
        />
        <div className="flex items-center gap-1.5 justify-center text-xs text-muted-foreground mt-1.5 h-5">
          {geoLoading ? (
            <>
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              တည်နေရာရှာဖွေနေသည်...
            </>
          ) : geoError ? (
            <button onClick={() => getLocation()} className="flex items-center gap-1 hover:text-foreground transition-colors">
              <AlertTriangle size={12} className="text-amber-500 shrink-0" />
              <span className="truncate max-w-[280px]">{geoError}</span>
              <span className="text-primary underline shrink-0 ml-0.5">ထပ်ကြိုးစား</span>
            </button>
          ) : location ? (
            <>
              <MapPin size={12} className="text-green-500" />
              တည်နေရာရရှိပါပြီ
            </>
          ) : null}
        </div>
      </div>

      {directions && (
        <DirectionsPopup
          origin={directions.origin}
          destination={{
            lat: directions.place.lat,
            lng: directions.place.lng,
          }}
          placeName={directions.place.name}
          placeType={directions.place.category}
          placeRating={directions.place.rating ?? undefined}
          placeAddress={directions.place.address ?? undefined}
          placeDistanceKm={directions.place.distance_km ?? undefined}
          placeDurationSec={directions.place.duration_sec ?? undefined}
          onClose={() => setDirections(null)}
        />
      )}
    </div>
  );
}
