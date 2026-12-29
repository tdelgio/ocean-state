import Link from "next/link";
import { MapPin, Waves } from "lucide-react";

import { navItems } from "@/components/ocean/sidebar";
import { ThemeToggle } from "@/components/ocean/theme-toggle";
import { cn } from "@/lib/utils";

export function TopNavigation({
  active,
}: {
  active: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-primary/10 bg-background/88 px-3 pt-3 backdrop-blur-md dark:border-surface/10 dark:bg-background/88">
      <div className="mx-auto flex w-full max-w-2xl items-start justify-between gap-3">
        <Link href="/home?shore=north" className="flex items-center gap-2">
          <span className="mt-0.5 grid size-8 place-items-center rounded-full border border-glow/28 bg-surface/80 text-primary shadow-card dark:border-selected/25 dark:bg-surface dark:text-selected dark:shadow-none">
            <Waves className="size-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-medium text-foreground dark:text-foreground">Ocean State</span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-primary dark:text-primary">
              <MapPin className="size-3" />
              Maui
            </span>
          </span>
        </Link>
        <ThemeToggle compact />
      </div>
      <nav className="mx-auto mt-4 flex w-full max-w-2xl items-center justify-between gap-0 overflow-hidden sm:justify-evenly sm:gap-4 sm:overflow-x-auto">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href === "/home" ? "/home?shore=north" : item.href}
            className={cn(
              "group relative min-w-0 flex-1 border-b-2 border-transparent px-1 pb-2.5 pt-1 text-center text-[0.58rem] font-medium uppercase tracking-[0.05em] transition sm:flex-none sm:shrink-0 sm:px-4 sm:text-[0.72rem] sm:tracking-[0.11em]",
              active === item.href
                ? "text-foreground dark:text-foreground"
                : "text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground",
            )}
          >
            <span className="inline-flex items-center justify-center gap-2">
              {item.href === "/home" ? <span className="live-pulse size-1.5 rounded-full bg-live dark:bg-live" /> : null}
              {item.label}
            </span>
            {active === item.href ? (
              <span className="absolute inset-x-1 -bottom-0.5 h-1 rounded-full bg-glow shadow-card dark:bg-selected dark:shadow-none sm:inset-x-3" />
            ) : null}
          </Link>
        ))}
      </nav>
    </header>
  );
}
