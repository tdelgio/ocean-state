import { CloudRain, Moon, Sun, Waves, Wind } from "lucide-react";
import type { ReactNode } from "react";

import { SwellArrow } from "@/components/ocean/swell-arrow";
import {
  buildOutlookSlots,
  outlookDayGroups,
  presentOutlookRain,
  type OutlookSlot,
  type OutlookWave,
} from "@/lib/ocean/forecast-outlook";
import type { MarineForecastDay } from "@/lib/ocean/types";

const CARDINALS = /^(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)$/;
const CARDINAL_DEGREES: Record<string, number> = {
  N: 0, NNE: 23, NE: 45, ENE: 68, E: 90, ESE: 113, SE: 135, SSE: 158,
  S: 180, SSW: 203, SW: 225, WSW: 248, W: 270, WNW: 293, NW: 315, NNW: 338,
};

export function ForecastOutlook({
  periods,
  title,
  subtitle,
  variant,
}: {
  periods: MarineForecastDay[];
  title: string;
  subtitle: string;
  variant: "shore" | "channel";
}) {
  const slots = buildOutlookSlots(periods, variant === "channel" ? { maxDays: 4 } : undefined);
  if (!slots.length) {
    return variant === "shore" ? <p className="px-1 text-sm font-semibold text-muted-foreground">Forecast unavailable</p> : null;
  }

  const rain = presentOutlookRain(slots.map((slot) => slot.rain));
  const showWindSwell = variant === "channel" && slots.some((slot) => slot.windSwell);
  const maxWind = Math.max(...slots.map((slot) => slot.windKt ?? 0), 0);

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="forecast-outlook-scroll overflow-x-auto pb-1">
        <div
          className="forecast-outlook-track"
          style={{ ["--outlook-cols" as string]: String(slots.length) }}
        >
          <OutlookSection title="Wind" icon="wind" slots={slots}>
            <div className="forecast-outlook-cols">
              {slots.map((slot) => {
                const bar = slot.windKt !== null && maxWind > 0 ? Math.max(18, Math.round((slot.windKt / maxWind) * 100)) : 0;
                return (
                  <div key={`${slot.key}-wind`} className="flex min-w-0 flex-col items-center px-1 pb-3 pt-1.5">
                    <div className="flex h-10 w-4 items-end justify-center">
                      {bar > 0 ? <span className="w-full rounded-t-[2px] bg-gradient-to-b from-primary/65 to-primary/10" style={{ height: `${bar}%` }} /> : null}
                    </div>
                    <p className="weather-data mt-2 text-center text-[0.95rem] leading-tight text-foreground">
                      {slot.windSpeed}
                      {slot.windKt !== null ? <span className="ml-0.5 text-xs">kt</span> : null}
                    </p>
                    {slot.windDirection !== "—" ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        {CARDINALS.test(slot.windDirection) ? <WindArrow degrees={CARDINAL_DEGREES[slot.windDirection] ?? 90} /> : null}
                        {slot.windDirection}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </OutlookSection>

          <SwellSection
            title={variant === "channel" ? "Ground swell" : "Swell"}
            slots={slots}
            pick={(slot) => slot.groundSwell}
            showTrend
          />

          {showWindSwell ? (
            <OutlookSection title="Wind swell" icon="waves" slots={slots} quiet>
              <div className="forecast-outlook-cols">
                {slots.map((slot) => (
                  <div key={`${slot.key}-wind-swell`} className="flex min-w-0 flex-col items-center px-1 pb-3 pt-1.5 text-muted-foreground">
                    {slot.windSwell ? (
                      <>
                        <p className="weather-data text-[1.15rem] leading-none text-foreground/80">
                          {slot.windSwell.heightFt}
                          <span className="ml-0.5 text-xs">ft</span>
                        </p>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs">
                          {CARDINALS.test(slot.windSwell.direction) ? (
                            <SwellArrow degrees={CARDINAL_DEGREES[slot.windSwell.direction] ?? 90} size={13} thin className="text-muted-foreground" />
                          ) : null}
                          <span>{slot.windSwell.direction}</span>
                          <span aria-hidden className="px-0.5">·</span>
                          <span>{slot.windSwell.period}</span>
                        </p>
                      </>
                    ) : (
                      <span className="text-xs">—</span>
                    )}
                  </div>
                ))}
              </div>
            </OutlookSection>
          ) : null}

          <OutlookSection title={rain.title} icon="rain" slots={slots}>
            <div className="forecast-outlook-cols">
              {rain.cells.map((cell, index) => (
                <div key={`${slots[index]?.key}-rain`} className="flex min-w-0 flex-col items-center px-1.5 pb-3.5 pt-2 text-center">
                  {cell.primary ? (
                    <>
                      <p className="text-[0.78rem] leading-4 text-foreground">{cell.primary}</p>
                      {cell.secondary ? <p className="mt-0.5 text-[0.7rem] leading-4 text-muted-foreground">{cell.secondary}</p> : null}
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </OutlookSection>
        </div>
      </div>
      <p className="mt-2 px-1 text-right text-[0.68rem] text-muted-foreground md:hidden">Swipe to see more →</p>
      <p className="sr-only">
        {slots.map((slot) => {
          const ground = slot.groundSwell
            ? `ground swell ${slot.groundSwell.heightFt} ft ${slot.groundSwell.direction} ${slot.groundSwell.period}${slot.groundSwell.trend ? ` ${slot.groundSwell.trend}` : ""}`
            : "ground swell unavailable";
          const windSwell = variant === "channel"
            ? slot.windSwell
              ? `, wind swell ${slot.windSwell.heightFt} ft ${slot.windSwell.direction} ${slot.windSwell.period}`
              : ", wind swell unavailable"
            : "";
          return `${slot.label}: wind ${slot.windSpeed} ${slot.windDirection}, ${ground}${windSwell}${slot.rain ? `, ${slot.rain}` : ""}`;
        }).join(". ")}
      </p>
    </section>
  );
}

function SwellSection({
  title,
  slots,
  pick,
  showTrend,
}: {
  title: string;
  slots: OutlookSlot[];
  pick: (slot: OutlookSlot) => OutlookWave | null;
  showTrend: boolean;
}) {
  return (
    <OutlookSection title={title} icon="waves" slots={slots}>
      <div className="forecast-outlook-cols">
        {slots.map((slot) => {
          const wave = pick(slot);
          return (
            <div key={`${slot.key}-swell`} className="flex min-w-0 flex-col items-center px-1 pb-2 pt-1.5">
              {wave ? (
                <>
                  <p className="weather-data text-[1.7rem] leading-none text-foreground">
                    {wave.heightFt}
                    <span className="ml-0.5 text-sm">ft</span>
                  </p>
                  <div className="mt-2 flex flex-col items-center gap-0.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      {CARDINALS.test(wave.direction) ? (
                        <SwellArrow degrees={CARDINAL_DEGREES[wave.direction] ?? 90} size={13} thin className="text-muted-foreground" />
                      ) : null}
                      <span>{wave.direction}</span>
                    </span>
                    <span>{wave.period}</span>
                  </div>
                  {showTrend ? (
                    wave.trend ? <p className="mt-1 text-[0.68rem] font-semibold text-muted-foreground">{wave.trend}</p> : <span className="mt-1 h-[1.05rem]" />
                  ) : null}
                </>
              ) : (
                <span className="py-3 text-xs text-muted-foreground">—</span>
              )}
            </div>
          );
        })}
      </div>
      <SwellCurve heights={slots.map((slot) => pick(slot)?.heightFt ?? null)} />
    </OutlookSection>
  );
}

function OutlookSection({
  title,
  icon,
  slots,
  quiet = false,
  children,
}: {
  title: string;
  icon: "wind" | "waves" | "rain";
  slots: OutlookSlot[];
  quiet?: boolean;
  children: ReactNode;
}) {
  const groups = outlookDayGroups(slots);
  return (
    <section className={`forecast-outlook-section relative rounded-[0.9rem] bg-card shadow-card ring-1 ring-border/60 dark:bg-panel dark:ring-surface/10 ${quiet ? "text-muted-foreground" : ""}`}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[0.9rem]" aria-hidden>
        {groups.map((group) => (
          <div
            key={group.key}
            className={`absolute inset-y-0 ${group.index % 2 === 1 ? "bg-foreground/[0.035] dark:bg-foreground/[0.045]" : ""} ${group.start > 0 ? "border-l border-border/80 dark:border-border" : ""}`}
            style={{
              left: `${(group.start / slots.length) * 100}%`,
              width: `${(group.span / slots.length) * 100}%`,
            }}
          />
        ))}
      </div>
      <h3 className="relative px-3 pt-3 text-sm font-semibold text-foreground">
        <span className="sticky left-3 z-10 inline-flex items-center gap-2 rounded-md bg-card/90 px-0.5 dark:bg-panel/90">
          <OutlookIcon name={icon} />
          {title}
        </span>
      </h3>
      <div className="forecast-outlook-cols relative">
        {slots.map((slot) => (
          <div key={`${slot.key}-label`} className="flex min-w-0 items-center justify-center gap-0.5 px-0.5 pb-0.5 pt-1.5 text-center text-[0.68rem] font-semibold leading-4 text-foreground">
            {slot.kind === "day" ? <Sun className="size-3 shrink-0 text-warning" aria-hidden /> : null}
            {slot.kind === "night" ? <Moon className="size-3 shrink-0 text-muted-foreground" aria-hidden /> : null}
            <span className="whitespace-nowrap">{slot.label}</span>
          </div>
        ))}
      </div>
      <div className="relative">{children}</div>
    </section>
  );
}

function OutlookIcon({ name }: { name: "wind" | "waves" | "rain" }) {
  if (name === "wind") return <Wind className="size-4 text-muted-foreground" aria-hidden />;
  if (name === "rain") return <CloudRain className="size-4 text-muted-foreground" aria-hidden />;
  return <Waves className="size-4 text-muted-foreground" aria-hidden />;
}

function SwellCurve({ heights }: { heights: Array<number | null> }) {
  const usable = heights.flatMap((height, index) => (height === null ? [] : [{ height, index }]));
  if (usable.length < 2) return <div className="h-4" />;
  const width = 100;
  const height = 64;
  const max = Math.max(...usable.map((item) => item.height), 1);
  const min = Math.min(...usable.map((item) => item.height));
  const span = Math.max(max - min, 1);
  const points = usable.map((item) => ({
    x: ((item.index + 0.5) / heights.length) * width,
    y: 10 + (1 - (item.height - min) / span) * 36,
  }));
  const line = points.map((point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const prev = points[index - 1];
    const mid = (prev.x + point.x) / 2;
    return `C ${mid} ${prev.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }).join(" ");
  const fill = `${line} L ${points.at(-1)?.x ?? width} ${height} L ${points[0]?.x ?? 0} ${height} Z`;

  return (
    <div className="relative mt-1 h-16">
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden>
        <path d={fill} className="fill-primary/20" />
        <path d={line} className="fill-none stroke-primary/70" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map((point, index) => (
        <span
          key={`${point.x}-${index}`}
          className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card dark:ring-panel"
          style={{ left: `${point.x}%`, top: `${(point.y / height) * 100}%` }}
        />
      ))}
    </div>
  );
}

function WindArrow({ degrees }: { degrees: number }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" className="shrink-0 text-muted-foreground" style={{ transform: `rotate(${degrees + 180}deg)` }} aria-hidden>
      <path fill="currentColor" d="M12 3.4 19.2 12h-4.1v8.4H8.9V12H4.8z" />
    </svg>
  );
}
