import type { OceanConditionSnapshot } from "@/lib/ocean";
import { AlertTriangle, ChevronRight } from "lucide-react";
import Link from "next/link";

type WeatherAlert = OceanConditionSnapshot["alerts"][number];

const HAWAII_TZ = "Pacific/Honolulu";

const sections = [
  { id: "live", href: "/home?shore=north", label: "Live" },
  { id: "channels", href: "/channels", label: "Channels" },
  { id: "harbors", href: "/harbors", label: "Harbors" },
] as const;

export type V8Section = (typeof sections)[number]["id"];

export function V8Shell({
  section,
  children,
}: {
  section: V8Section;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-white text-[#1c1c1c] [color-scheme:light]">
      <div className="mx-auto w-full max-w-[430px] px-4 pb-8 pt-4">
        <header>
          <Link href="/home?shore=north" className="flex items-center gap-2 text-[#1b3a6b]">
            <WaveMark />
            <span className="text-[17px] font-semibold tracking-[0.12em]">OCEAN STATE</span>
          </Link>
        </header>
        <nav aria-label="Sections" className="mt-4 grid grid-cols-3 gap-1 rounded-ocean bg-[#ececec] p-1">
          {sections.map((item) => {
            const active = item.id === section;
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "rounded-ocean bg-[#1b3a6b] py-2.5 text-center text-[15px] font-semibold text-white"
                    : "rounded-ocean py-2.5 text-center text-[15px] font-semibold text-[#3a454c]"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4">{children}</div>
        <footer className="px-1 pt-6 text-center text-[14px] text-[#4e585f]">
          Data: NOAA NDBC · NWS · NOAA Tides
        </footer>
      </div>
    </main>
  );
}

export function V8Card({
  children,
  prediction = false,
  className = "",
}: {
  children: React.ReactNode;
  prediction?: boolean;
  className?: string;
}) {
  return (
    <section className={`mt-3 overflow-hidden rounded-ocean border border-[#d5d5d5] ${prediction ? "v8-prediction" : "bg-white"} ${className}`}>
      {children}
    </section>
  );
}

export function V8Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="px-4 pb-1 pt-4 text-[14px] font-semibold text-[#3a454c]">{children}</h2>;
}

export function WindReadout({
  name,
  mode,
  ageLabel,
  direction,
  degrees,
  speedText,
  gustText,
  href,
}: {
  name: string;
  mode: "live" | "prediction";
  ageLabel: string | null;
  direction: string | null;
  degrees: number | null;
  speedText: string;
  gustText: string | null;
  href: string | null;
}) {
  const content = (
    <>
      <span className="min-w-0">
        <span className="block text-[17px] font-semibold leading-tight text-[#1c1c1c]">{name}</span>
        {mode === "live" ? (
          <span className="mt-1.5 flex items-center gap-1.5 text-[14px] text-[#3a454c]">
            <span className="size-2 rounded-full bg-[#1f8f4e]" aria-hidden />
            Live{ageLabel ? ` · ${ageLabel}` : ""}
          </span>
        ) : (
          <span className="mt-1.5 block">
            <span className="block text-[14px] font-semibold text-[#8a5a12]">Predicción</span>
            <span className="mt-0.5 block text-[13px] text-[#5c4a28]">Not a live reading</span>
          </span>
        )}
      </span>
      <span className="text-right">
        <span className="flex items-end justify-end gap-2">
          {degrees !== null ? <TravelArrow degrees={degrees} className="mb-1 size-7 text-[#0c7eab]" /> : null}
          <span className="text-[28px] font-semibold leading-none text-[#0c7eab]">{direction ?? "—"}</span>
        </span>
        <span className="mt-1 block text-[34px] font-semibold leading-none tracking-tight text-[#1c1c1c]">
          {speedText}
          <span className="ml-1 text-[16px] font-medium text-[#3a454c]">kt</span>
        </span>
        {gustText ? <span className="mt-1 block text-[15px] text-[#3a454c]">{gustText}</span> : null}
      </span>
      {href ? <ChevronRight className="size-5 text-[#8b939a]" aria-hidden /> : null}
    </>
  );
  const className = `grid grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-3 border-t border-[#e4e4e4] px-4 py-5 ${mode === "prediction" ? "v8-prediction" : "bg-white"}`;
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function AdvisoryBanner({ alert }: { alert: WeatherAlert }) {
  const until = alert.expiresAt ? `Until ${formatUntil(alert.expiresAt)}` : null;
  const title = alertTitle(alert.event);
  const className = "flex items-start gap-3 rounded-ocean border border-[#e7d3a8] bg-[#fff8ee] px-4 py-3.5";
  const body = (
    <>
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#b8860b]" aria-hidden />
      <span>
        <span className="block text-[15px] font-bold text-[#1c1c1c]">{title}</span>
        {until ? <span className="mt-0.5 block text-[15px] text-[#3a454c]">{until}</span> : null}
      </span>
    </>
  );
  return alert.source.sourceUrl ? (
    <a href={alert.source.sourceUrl} target="_blank" rel="noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function pickMarineAlert(alerts: WeatherAlert[], now: number) {
  const active = alerts.filter((alert) => {
    if (!isMarineAlert(alert.event)) return false;
    if (alert.source.status === "mock" || alert.source.status === "missing" || alert.source.status === "error") return false;
    if (alert.effectiveAt && new Date(alert.effectiveAt).getTime() > now) return false;
    if (alert.expiresAt && new Date(alert.expiresAt).getTime() <= now) return false;
    return true;
  });
  return active.sort((left, right) => {
    const rank = alertRank(left.event) - alertRank(right.event);
    if (rank !== 0) return rank;
    return new Date(right.expiresAt ?? 0).getTime() - new Date(left.expiresAt ?? 0).getTime();
  })[0] ?? null;
}

export function BuoyMetrics({
  heightFt,
  periodSec,
  directionDeg,
  directionCardinal,
}: {
  heightFt: number;
  periodSec: number | null;
  directionDeg: number | null;
  directionCardinal: string | null;
}) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-3">
      <BuoyMetric icon={<WaveGlyph />} label="Height" value={`${heightFt.toFixed(1)} ft`} />
      <BuoyMetric icon={<PeriodGlyph />} label="Period" value={periodSec !== null ? `${Math.round(periodSec)} s` : "—"} />
      <BuoyMetric
        icon={directionDeg !== null ? <TravelArrow degrees={directionDeg} className="size-5 text-[#0c7eab]" /> : <span className="size-5" />}
        label="Direction"
        value={directionCardinal ?? "—"}
      />
    </div>
  );
}

function BuoyMetric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-ocean bg-[#f4f7f8] px-2 py-3 text-center">
      <div className="flex justify-center text-[#0c7eab]">{icon}</div>
      <p className="mt-1.5 text-[18px] font-bold leading-none text-[#1c1c1c]">{value}</p>
      <p className="mt-1.5 text-[12px] font-medium text-[#3a454c]">{label}</p>
    </div>
  );
}

function WaveGlyph() {
  return (
    <svg viewBox="0 0 24 16" className="h-5 w-6" aria-hidden>
      <path d="M1 11c2.2 0 2.2-4 4.4-4s2.2 4 4.4 4 2.2-4 4.4-4 2.2 4 4.4 4 2.2-4 4.4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PeriodGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function TravelArrow({ degrees, className }: { degrees: number; className?: string }) {
  const travel = ((degrees + 180) % 360 + 360) % 360;
  return (
    <svg viewBox="0 0 24 24" className={className} style={{ transform: `rotate(${travel}deg)` }} aria-hidden>
      <path d="M12 2.2 18.4 19.2 12 15.6 5.6 19.2 12 2.2Z" fill="currentColor" />
    </svg>
  );
}

function WaveMark() {
  return (
    <svg viewBox="0 0 28 16" className="h-4 w-7" aria-hidden>
      <path
        d="M1 6.5c2.2 0 2.2-3.2 4.4-3.2S7.6 6.5 9.8 6.5s2.2-3.2 4.4-3.2 2.2 3.2 4.4 3.2 2.2-3.2 4.4-3.2 2.2 3.2 4.4 3.2"
        fill="none"
        stroke="#1b3a6b"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M1 12.2c2.2 0 2.2-2.6 4.4-2.6s2.2 2.6 4.4 2.6 2.2-2.6 4.4-2.6 2.2 2.6 4.4 2.6 2.2-2.6 4.4-2.6 2.2 2.6 4.4 2.6"
        fill="none"
        stroke="#3cbbe8"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function isMarineAlert(event: string) {
  return /small craft|gale|storm warning|hurricane|high surf|hazardous seas|special marine|tropical/i.test(event);
}

function alertRank(event: string) {
  const name = event.toLowerCase();
  if (name.includes("hurricane warning")) return 0;
  if (name.includes("tropical storm warning")) return 1;
  if (name.includes("storm warning")) return 2;
  if (name.includes("gale")) return 3;
  if (name.includes("small craft")) return 4;
  if (name.includes("high surf warning")) return 5;
  if (name.includes("high surf")) return 6;
  return 7;
}

function alertTitle(event: string) {
  if (/small craft/i.test(event)) return "Small Craft Advisory";
  if (/high surf warning/i.test(event)) return "High Surf Warning";
  if (/high surf/i.test(event)) return "High Surf Advisory";
  if (/gale warning/i.test(event)) return "Gale Warning";
  if (/hurricane warning/i.test(event)) return "Hurricane Warning";
  if (/hurricane watch/i.test(event)) return "Hurricane Watch";
  if (/tropical storm warning/i.test(event)) return "Tropical Storm Warning";
  if (/tropical storm watch/i.test(event)) return "Tropical Storm Watch";
  return event.replace(/\b[A-Z]{2,3}\d{3}\b/g, "").replace(/\s+/g, " ").trim();
}

function formatUntil(value: string) {
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: HAWAII_TZ,
  }).format(new Date(value)).replace(":00", "");
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: HAWAII_TZ,
  }).format(new Date(value));
  return `${time} ${day}`;
}
