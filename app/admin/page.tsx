"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleGauge,
  Clock3,
  Database,
  FileText,
  ImageOff,
  Layers3,
  MapPin,
  MessageSquareText,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Star,
  Store,
  Upload,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PLACE_CATEGORIES } from "@/lib/types";
import { cn, placeTypeLabel } from "@/lib/utils";

interface DashboardData {
  summary: {
    totalPlaces: number;
    categories: number;
    averageRating: number | null;
    ratedPlaces: number;
    contentCompleteness: number;
    addedLast30Days: number;
    lastUpdated: string | null;
  };
  coverage: Record<
    "address" | "description" | "images" | "contact" | "rating",
    { complete: number; total: number }
  >;
  categoryCounts: {
    category: string;
    label: string;
    count: number;
  }[];
  recentPlaces: {
    id: string;
    name: string;
    category: string;
    rating: number | null;
    updatedAt: string;
  }[];
  activity: {
    users: number;
    chatSessions: number;
    searches: number;
    tours: number;
  };
}

const coverageMeta = {
  address: { label: "Address", icon: MapPin },
  description: { label: "Description", icon: FileText },
  images: { label: "Images", icon: ImageOff },
  contact: { label: "Contact", icon: Phone },
  rating: { label: "Rating", icon: Star },
} as const;

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (background = false) => {
    if (background) setRefreshing(true);

    try {
      const response = await fetch("/api/admin/dashboard", {
        cache: "no-store",
      });

      if (!response.ok) throw new Error("Unable to load dashboard");

      const nextData = (await response.json()) as DashboardData;
      setData(nextData);
      setError(null);
    } catch {
      setError("Dashboard statistics could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void fetchDashboard();
    }, 0);

    function handleFocus() {
      void fetchDashboard(true);
    }

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchDashboard]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-7xl items-center justify-center p-6">
        <Card className="w-full max-w-md border-amber-200 bg-amber-50/70 text-center">
          <CardContent className="flex flex-col items-center gap-4 p-5 text-foreground">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <AlertTriangle size={22} />
            </div>
            <div>
              <h1 className="font-semibold">Dashboard unavailable</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {error ?? "Something went wrong while loading the overview."}
              </p>
            </div>
            <Button onClick={() => void fetchDashboard()} size="sm">
              <RefreshCw size={14} />
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <CircleGauge size={14} />
            Operations overview
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Keep ywae useful and up to date
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Track place coverage, spot missing content, and jump straight to the
            work that improves recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void fetchDashboard(true)}
            disabled={refreshing}
            className="gap-2 text-muted-foreground"
          >
            <RefreshCw
              size={14}
              className={cn(refreshing && "animate-spin")}
            />
            Refresh
          </Button>
          <Link href="/admin/import">
            <Button variant="outline" size="sm" className="gap-2">
              <Upload size={14} />
              Import data
            </Button>
          </Link>
          <Link href="/admin/places/new">
            <Button size="sm" className="gap-2">
              <Plus size={14} />
              Add place
            </Button>
          </Link>
        </div>
      </header>

      <section
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Content summary"
      >
        <SummaryCard
          icon={Store}
          label="Total places"
          value={data.summary.totalPlaces}
          detail={`${data.summary.addedLast30Days} added in the last 30 days`}
          tone="blue"
        />
        <SummaryCard
          icon={Layers3}
          label="Categories covered"
          value={`${data.summary.categories}/${PLACE_CATEGORIES.length}`}
          detail={`${Math.max(PLACE_CATEGORIES.length - data.summary.categories, 0)} categories still empty`}
          tone="violet"
        />
        <SummaryCard
          icon={Star}
          label="Average rating"
          value={data.summary.averageRating?.toFixed(1) ?? "—"}
          detail={`${data.summary.ratedPlaces} places have ratings`}
          tone="amber"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Content completeness"
          value={`${data.summary.contentCompleteness}%`}
          detail={healthLabel(data.summary.contentCompleteness)}
          tone="emerald"
          progress={data.summary.contentCompleteness}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
        <CategoryCoverage data={data} />
        <ContentHealth data={data} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <RecentPlaces places={data.recentPlaces} />
        <QuickActions />
      </div>

      <ActivityOverview activity={data.activity} />
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  progress,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: string | number;
  detail: string;
  tone: "blue" | "violet" | "amber" | "emerald";
  progress?: number;
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  };

  return (
    <Card className="group overflow-hidden p-0 transition-all hover:-translate-y-0.5 hover:shadow-md">
      <CardContent className="p-5 text-foreground">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1",
              tones[tone],
            )}
          >
            <Icon size={19} />
          </div>
        </div>
        {progress !== undefined && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        <p className={cn("text-xs text-muted-foreground", progress ? "mt-2" : "mt-4")}>
          {detail}
        </p>
      </CardContent>
    </Card>
  );
}

function CategoryCoverage({ data }: { data: DashboardData }) {
  const maxCount = Math.max(
    ...data.categoryCounts.map((category) => category.count),
    1,
  );

  return (
    <Card className="p-0">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 className="font-semibold">Category coverage</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Ranked by number of places in your directory
          </p>
        </div>
        <Link
          href="/admin/places"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Manage
          <ArrowUpRight size={13} />
        </Link>
      </div>
      <CardContent className="space-y-4 p-5 text-foreground">
        {data.categoryCounts.length === 0 ? (
          <EmptyInline
            icon={Database}
            title="No place data yet"
            description="Add your first place to start building category coverage."
          />
        ) : (
          data.categoryCounts.slice(0, 10).map((item, index) => (
            <div key={item.category} className="grid grid-cols-[1fr_auto] gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-medium">
                    {placeTypeLabel(item.category)}
                  </span>
                  <span className="tabular-nums text-muted-foreground sm:hidden">
                    {item.count}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      index === 0 ? "bg-primary" : "bg-primary/55",
                    )}
                    style={{ width: `${(item.count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
              <div className="hidden min-w-16 items-end justify-end sm:flex">
                <span className="text-sm font-semibold tabular-nums">
                  {item.count}
                </span>
                <span className="ml-1 text-xs text-muted-foreground">
                  {item.count === 1 ? "place" : "places"}
                </span>
              </div>
            </div>
          ))
        )}
        {data.categoryCounts.length > 10 && (
          <p className="pt-1 text-xs text-muted-foreground">
            +{data.categoryCounts.length - 10} more populated categories
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ContentHealth({ data }: { data: DashboardData }) {
  const rows = useMemo(
    () =>
      (
        Object.entries(data.coverage) as [
          keyof typeof coverageMeta,
          { complete: number; total: number },
        ][]
      )
        .map(([key, value]) => ({
          key,
          ...value,
          percent:
            value.total === 0
              ? 0
              : Math.round((value.complete / value.total) * 100),
          missing: value.total - value.complete,
        }))
        .sort((a, b) => a.percent - b.percent),
    [data.coverage],
  );

  return (
    <Card className="p-0">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Content health</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Complete records produce stronger AI answers
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "border-0",
              data.summary.contentCompleteness >= 75
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700",
            )}
          >
            {data.summary.contentCompleteness}% overall
          </Badge>
        </div>
      </div>
      <CardContent className="space-y-4 p-5 text-foreground">
        {rows.map((row) => {
          const meta = coverageMeta[row.key];
          const Icon = meta.icon;

          return (
            <div key={row.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs font-medium">
                  <Icon size={13} className="text-muted-foreground" />
                  {meta.label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {row.missing === 0
                    ? "Complete"
                    : `${row.missing} missing`}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full",
                    row.percent >= 75
                      ? "bg-emerald-500"
                      : row.percent >= 40
                        ? "bg-amber-500"
                        : "bg-rose-500",
                  )}
                  style={{ width: `${row.percent}%` }}
                />
              </div>
            </div>
          );
        })}

        <Link
          href="/admin/places"
          className="flex items-center justify-between rounded-xl bg-muted/70 px-3 py-2.5 text-xs font-medium transition-colors hover:bg-muted"
        >
          Review incomplete records
          <ArrowUpRight size={13} />
        </Link>
      </CardContent>
    </Card>
  );
}

function RecentPlaces({ places }: { places: DashboardData["recentPlaces"] }) {
  return (
    <Card className="p-0">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 className="font-semibold">Recently updated</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Continue where your team left off
          </p>
        </div>
        <Clock3 size={17} className="text-muted-foreground" />
      </div>
      <CardContent className="p-2 text-foreground">
        {places.length === 0 ? (
          <div className="p-3">
            <EmptyInline
              icon={Store}
              title="No recent places"
              description="New and edited places will appear here."
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {places.map((place) => (
              <Link
                key={place.id}
                href={`/admin/places/${place.id}/edit`}
                className="group flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/70"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
                  <MapPin size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{place.name}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {placeTypeLabel(place.category)}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>{relativeTime(place.updatedAt)}</span>
                  </div>
                </div>
                {place.rating !== null && (
                  <span className="hidden items-center gap-1 text-xs font-medium sm:inline-flex">
                    <Star
                      size={12}
                      className="fill-amber-400 text-amber-400"
                    />
                    {place.rating.toFixed(1)}
                  </span>
                )}
                <ArrowUpRight
                  size={14}
                  className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function QuickActions() {
  const actions = [
    {
      href: "/admin/places/new",
      icon: Plus,
      title: "Add a new place",
      description: "Create one complete record",
      tone: "bg-blue-50 text-blue-700",
    },
    {
      href: "/admin/places",
      icon: Search,
      title: "Find and edit",
      description: "Search the place directory",
      tone: "bg-violet-50 text-violet-700",
    },
    {
      href: "/admin/import",
      icon: Upload,
      title: "Import or export",
      description: "Move or back up place data",
      tone: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <Card className="p-0">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-semibold">Quick actions</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Common admin workflows, one click away
        </p>
      </div>
      <CardContent className="space-y-2 p-3 text-foreground">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-muted/70"
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  action.tone,
                )}
              >
                <Icon size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{action.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {action.description}
                </p>
              </div>
              <ArrowUpRight
                size={14}
                className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}

function ActivityOverview({
  activity,
}: {
  activity: DashboardData["activity"];
}) {
  const items = [
    { label: "Registered users", value: activity.users, icon: Users },
    {
      label: "Chat sessions",
      value: activity.chatSessions,
      icon: MessageSquareText,
    },
    { label: "Searches made", value: activity.searches, icon: Search },
    { label: "Tours created", value: activity.tours, icon: Activity },
  ];

  return (
    <section className="rounded-2xl border border-border bg-foreground px-5 py-5 text-background shadow-sm">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background/10">
                <Icon size={17} />
              </div>
              <div>
                <p className="text-xl font-semibold tabular-nums">
                  {item.value.toLocaleString()}
                </p>
                <p className="text-xs text-background/60">{item.label}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function EmptyInline({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center py-7 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon size={18} />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-full max-w-lg" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-36 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Skeleton className="h-[430px] rounded-xl" />
        <Skeleton className="h-[430px] rounded-xl" />
      </div>
    </div>
  );
}

function healthLabel(value: number) {
  if (value >= 90) return "Excellent data quality";
  if (value >= 75) return "Healthy, with a few gaps";
  if (value >= 50) return "Needs focused cleanup";
  return "High-priority cleanup needed";
}

function relativeTime(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
