"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Database,
  LayoutDashboard,
  Plus,
  ShieldCheck,
  Store,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  {
    href: "/admin",
    label: "Overview",
    shortLabel: "Overview",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/places",
    label: "Places",
    shortLabel: "Places",
    icon: Store,
  },
  {
    href: "/admin/import",
    label: "Import & export",
    shortLabel: "Data",
    icon: Upload,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  function isActive(href: string) {
    return href === "/admin"
      ? pathname === "/admin"
      : pathname.startsWith(href);
  }

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-border bg-background sm:flex sm:flex-col">
        <div className="border-b border-border px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-primary/20">
              <ShieldCheck size={19} />
            </div>
            <div>
              <p className="text-sm font-semibold">ywae admin</p>
              <p className="text-[11px] text-muted-foreground">
                Content operations
              </p>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col p-3">
          <p className="px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Workspace
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                    active
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <item.icon size={17} />
                  <span className="flex-1">{item.label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/admin/places/new"
            className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus size={16} />
            Add a place
          </Link>

          <div className="mt-auto space-y-3 p-2">
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Database size={14} className="text-emerald-600" />
                Supabase workspace
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                Changes here update the live place directory.
              </p>
            </div>
            <Link
              href="/explore"
              className="flex items-center justify-between px-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              View public experience
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </aside>

      <nav
        className="flex shrink-0 items-stretch overflow-x-auto border-b border-border bg-background px-2 sm:hidden"
        aria-label="Admin navigation"
      >
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-w-20 flex-1 flex-col items-center gap-1 px-3 py-2.5 text-[11px] font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <item.icon size={17} />
              {item.shortLabel}
              {active && (
                <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />
              )}
            </Link>
          );
        })}
        <Link
          href="/admin/places/new"
          className="flex min-w-16 flex-col items-center gap-1 px-3 py-2.5 text-[11px] font-medium text-primary"
        >
          <Plus size={17} />
          Add
        </Link>
      </nav>
    </>
  );
}
