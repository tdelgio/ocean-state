import Link from "next/link";
import { Anchor, CalendarDays, Home, MapPin, Ship } from "lucide-react";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ocean/theme-toggle";

const navItems = [
  { href: "/home", label: "Live", description: "Right now", icon: Home },
  { href: "/forecast", label: "Forecast", description: "Models", icon: CalendarDays },
  { href: "/channels", label: "Channels", description: "Inter-island", icon: Ship },
  { href: "/harbors", label: "Harbors", description: "Launches", icon: Anchor },
];

export function Sidebar({ active }: { active: string }) {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-primary/12 bg-sidebar p-4 lg:block">
      <Link
        href="/home?shore=north"
        className="flex items-center gap-3 rounded-2xl bg-background p-3 ring-1 ring-border"
      >
        <span className="grid size-11 place-items-center rounded-full bg-surface text-primary ring-1 ring-border">
          <Ship className="size-5" />
        </span>
        <span>
          <span className="block text-base font-semibold tracking-[0.01em] text-foreground">
            Ocean State
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-primary">
            <MapPin className="size-3" />
            Maui
          </span>
        </span>
      </Link>

      <nav className="mt-6 space-y-2">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href === "/home" ? "/home?shore=north" : item.href}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-3 py-3 transition",
              active === item.href
                ? "border border-emphasis bg-emphasis text-emphasis-foreground shadow-card"
                : "border border-transparent text-muted-foreground hover:border-border hover:bg-surface hover:text-foreground",
            )}
          >
            <item.icon className="size-5" />
            <span>
              <span className="flex items-center gap-2 text-sm font-semibold">
                {item.href === "/home" ? (
                  <span className="live-pulse size-2 rounded-full bg-live dark:bg-live" />
                ) : null}
                {item.label}
              </span>
              <span
                className={cn(
                  "block text-xs font-medium",
                  active === item.href ? "text-emphasis-foreground/78" : "text-muted-foreground",
                )}
              >
                {item.description}
              </span>
            </span>
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        <ThemeToggle />
      </div>
    </aside>
  );
}

export { navItems };
