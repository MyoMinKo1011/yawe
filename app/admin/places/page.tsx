"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PLACE_CATEGORIES } from "@/lib/types";
import { placeTypeLabel } from "@/lib/utils";

interface Place {
  id: string;
  category: string;
  name: string;
  address: string | null;
  description: string | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
}

export default function AdminPlacesPage() {
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchPlaces = useCallback(
    async (background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);

      setError(null);
      const params = new URLSearchParams();
      if (categoryFilter) params.set("category", categoryFilter);
      if (debouncedSearch) params.set("q", debouncedSearch);
      params.set("limit", "200");

      try {
        const response = await fetch(`/api/admin/places?${params}`, {
          cache: "no-store",
        });

        if (!response.ok) throw new Error("Unable to load places");

        const result = (await response.json()) as {
          places?: Place[];
          total?: number;
        };
        setPlaces(result.places ?? []);
        setTotal(result.total ?? result.places?.length ?? 0);
      } catch {
        setError("နေရာများ ဖော်ပြ၍မရပါ။");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [categoryFilter, debouncedSearch],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPlaces();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPlaces]);

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;

    try {
      const response = await fetch(`/api/admin/places/${id}`, {
        method: "DELETE",
        cache: "no-store",
      });

      if (!response.ok) throw new Error("Delete failed");

      toast.success(`"${name}" ဖျက်လိုက်ပါပြီ`);
      await fetchPlaces(true);
      router.refresh();
    } catch {
      toast.error(`"${name}" ဖျက်၍မရပါ။`);
    }
  }

  const activeFilters = Number(Boolean(search)) + Number(Boolean(categoryFilter));
  const resultLabel = useMemo(() => {
    if (loading) return "Loading places…";
    if (places.length === total) {
      return `${total} ${total === 1 ? "place" : "places"}`;
    }
    return `Showing ${places.length} of ${total} places`;
  }, [loading, places.length, total]);

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setCategoryFilter("");
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <MapPin size={14} />
            Place directory
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Manage places
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{resultLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => void fetchPlaces(true)}
            disabled={refreshing}
            aria-label="Refresh places"
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : undefined}
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            onClick={() => router.push("/admin/places/new")}
            size="sm"
            className="gap-2"
          >
            <Plus size={14} />
            Add place
          </Button>
        </div>
      </header>

      <section className="rounded-2xl border border-border bg-background p-3 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              placeholder="Search by name, address, or description…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="border-0 bg-muted/70 pl-9 pr-9 shadow-none focus-visible:bg-background"
              aria-label="Search places"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 lg:w-56 lg:flex-none">
              <SlidersHorizontal
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="h-10 w-full appearance-none rounded-xl border-0 bg-muted/70 pl-9 pr-8 text-sm outline-none ring-ring focus:bg-background focus:ring-2"
                aria-label="Filter by category"
              >
                <option value="">All categories</option>
                {PLACE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {placeTypeLabel(category)}
                  </option>
                ))}
              </select>
            </div>
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear
                <Badge className="ml-1 min-w-5 justify-center px-1.5">
                  {activeFilters}
                </Badge>
              </Button>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <PlaceListSkeleton />
      ) : error ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle size={22} />
          </div>
          <div>
            <p className="font-medium">Places could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchPlaces()}
          >
            Try again
          </Button>
        </div>
      ) : places.length === 0 ? (
        <EmptyState
          filtered={activeFilters > 0}
          onClear={clearFilters}
          onCreate={() => router.push("/admin/places/new")}
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {places.map((place) => (
              <article
                key={place.id}
                className="rounded-2xl border border-border bg-background p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <MapPin size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-semibold">
                      {place.name}
                    </h2>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {place.address || "No address yet"}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">
                        {placeTypeLabel(place.category)}
                      </Badge>
                      {place.rating !== null && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium">
                          <Star
                            size={12}
                            className="fill-amber-400 text-amber-400"
                          />
                          {place.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-2"
                    onClick={() =>
                      router.push(`/admin/places/${place.id}/edit`)
                    }
                  >
                    <Pencil size={13} />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => void handleDelete(place.id, place.name)}
                    aria-label={`Delete ${place.name}`}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-border bg-background shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-left">
                    <th className="px-5 py-3 text-xs font-semibold text-muted-foreground">
                      Place
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                      Category
                    </th>
                    <th className="hidden px-4 py-3 text-xs font-semibold text-muted-foreground lg:table-cell">
                      Address
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                      Rating
                    </th>
                    <th className="w-28 px-4 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {places.map((place) => (
                    <tr
                      key={place.id}
                      className="group transition-colors hover:bg-muted/35"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
                            <MapPin size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-64 truncate font-medium">
                              {place.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Updated {formatDate(place.updated_at)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="outline">
                          {placeTypeLabel(place.category)}
                        </Badge>
                      </td>
                      <td className="hidden max-w-64 truncate px-4 py-3.5 text-muted-foreground lg:table-cell">
                        {place.address || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {place.rating !== null ? (
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Star
                              size={12}
                              className="fill-amber-400 text-amber-400"
                            />
                            {place.rating.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              router.push(`/admin/places/${place.id}/edit`)
                            }
                            aria-label={`Edit ${place.name}`}
                            title={`Edit ${place.name}`}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() =>
                              void handleDelete(place.id, place.name)
                            }
                            aria-label={`Delete ${place.name}`}
                            title={`Delete ${place.name}`}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function EmptyState({
  filtered,
  onClear,
  onCreate,
}: {
  filtered: boolean;
  onClear: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-background px-4 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        {filtered ? <Search size={21} /> : <MapPin size={21} />}
      </div>
      <h2 className="mt-4 font-semibold">
        {filtered ? "No matching places" : "No places yet"}
      </h2>
      <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
        {filtered
          ? "Try another search or clear the active filters."
          : "Create the first place to start building the ywae directory."}
      </p>
      <Button
        className="mt-4 gap-2"
        size="sm"
        variant={filtered ? "outline" : "default"}
        onClick={filtered ? onClear : onCreate}
      >
        {filtered ? (
          <>
            <X size={14} />
            Clear filters
          </>
        ) : (
          <>
            <Plus size={14} />
            Add place
          </>
        )}
      </Button>
    </div>
  );
}

function PlaceListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
