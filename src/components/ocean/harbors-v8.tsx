import { AdvisoryBanner, pickMarineAlert, V8Card, V8Heading, V8Shell, WindReadout } from "@/components/ocean/v8";
import type { OceanConditionSnapshot, TideObservation, WindObservation } from "@/lib/ocean";
import Link from "next/link";

type HarborId = "kahului-harbor" | "maalaea-harbor" | "lahaina-harbor";

const tabs: Array<{ id: HarborId; label: string; shore: "north" | "south" | "west"; tideName: string }> = [
  { id: "kahului-harbor", label: "Kahului", shore: "north", tideName: "Kahului" },
  { id: "maalaea-harbor", label: "Maalaea", shore: "south", tideName: "Kihei" },
  { id: "lahaina-harbor", label: "Lahaina", shore: "west", tideName: "Lahaina" },
];

const HAWAII_TZ = "Pacific/Honolulu";

export function HarborsV8({
  snapshot,
  harbor,
}: {
  snapshot: OceanConditionSnapshot;
  harbor: HarborId;
}) {
  const now = new Date(snapshot.generatedAt).getTime();
  const alert = pickMarineAlert(snapshot.alerts, now);
  const selected = tabs.find((item) => item.id === harbor) ?? tabs[0];
  const observation = snapshot.harborWinds.find((item) => item.id === selected.id)?.observation ?? null;
  const wind = presentWind(observation, now);
  const tide = presentTide(snapshot.shoreTides[selected.shore]);

  return (
    <V8Shell section="harbors">
      {alert ? <AdvisoryBanner alert={alert} /> : null}
      <nav aria-label="Harbor" className="mt-3 grid grid-cols-3 gap-1 rounded-ocean bg-[#ececec] p-1">
        {tabs.map((tab) => {
          const active = tab.id === selected.id;
          return (
            <Link
              key={tab.id}
              href={`/harbors?harbor=${tab.id}`}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "rounded-ocean bg-[linear-gradient(180deg,#67d2f6_0%,#3cbbe8_100%)] py-2.5 text-center text-[15px] font-semibold text-white"
                  : "rounded-ocean py-2.5 text-center text-[15px] font-semibold text-[#3a454c]"
              }
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <V8Card>
        <V8Heading>Wind</V8Heading>
        {wind ? (
          <WindReadout
            name={selected.label}
            mode={wind.mode}
            ageLabel={wind.ageLabel}
            direction={wind.direction}
            degrees={wind.degrees}
            speedText={wind.speedText}
            gustText={wind.gustText}
            href={wind.href}
          />
        ) : (
          <p className="px-4 py-5 text-[16px] text-[#3a454c]">No wind reading</p>
        )}
      </V8Card>
      <V8Card prediction>
        <div className="px-4 py-4">
          <div className="flex flex-wrap items-baseline gap-2">
            {tide.href ? (
              <a href={tide.href} target="_blank" rel="noreferrer" className="text-[18px] font-semibold text-[#1c1c1c]">
                {selected.tideName}
              </a>
            ) : (
              <span className="text-[18px] font-semibold text-[#1c1c1c]">{selected.tideName}</span>
            )}
            <span className="text-[14px] font-semibold text-[#8a5a12]">Predicción</span>
          </div>
          <p className="mt-1 text-[13px] text-[#5c4a28]">Not a live reading</p>
          <p className="mt-3 text-[18px] leading-7 text-[#1c1c1c]">{tide.summary ?? "No tide prediction"}</p>
        </div>
      </V8Card>
    </V8Shell>
  );
}

function presentWind(wind: WindObservation | null, now: number) {
  if (!wind || wind.source.status === "mock" || wind.source.status === "missing" || wind.source.status === "error") return null;
  const speedText = windSpeedText(wind);
  if (!speedText) return null;
  const forecast = /forecast|model|proxy/i.test(wind.source.source) || wind.source.status === "stale";
  const age = ageMinutes(wind.source, now);
  const live = wind.source.status === "live" && !forecast && age !== null && age <= 180;
  if (!live && !forecast && wind.source.status !== "stale") return null;
  return {
    mode: live ? "live" as const : "prediction" as const,
    ageLabel: live && age !== null ? formatAge(age) : null,
    direction: wind.directionCardinal,
    degrees: wind.directionDeg,
    speedText,
    gustText: wind.gustKt !== null ? `gust ${Math.round(wind.gustKt)}` : null,
    href: wind.source.sourceUrl ?? null,
  };
}

function windSpeedText(wind: WindObservation) {
  const range = wind.speedRangeKt;
  if (range && Math.round(range[0]) !== Math.round(range[1]) && /forecast|model|proxy/i.test(wind.source.source)) {
    return `${Math.round(range[0])}–${Math.round(range[1])}`;
  }
  if (wind.speedKt === null) return null;
  return String(Math.round(wind.speedKt));
}

function presentTide(tide: TideObservation) {
  const href = tide.source.sourceUrl ?? null;
  const usable = tide.source.status !== "mock" && tide.source.status !== "missing" && tide.source.status !== "error";
  const upcoming = [tide.nextHigh, tide.nextLow]
    .flatMap((event) => (usable && event ? [event] : []))
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime());
  const summary = upcoming.length
    ? upcoming.map((event) => `${event.type === "high" ? "High" : "Low"} ${event.heightFt.toFixed(1)} ft at ${formatClock(event.time)}`).join(" · ")
    : null;
  return { href, summary };
}

function ageMinutes(source: WindObservation["source"], now: number) {
  if (!source.observedAt) return null;
  const age = Math.round((now - new Date(source.observedAt).getTime()) / 60000);
  return Number.isFinite(age) ? Math.max(0, age) : null;
}

function formatAge(minutes: number) {
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "1 hr ago" : `${hours} hr ago`;
}

function formatClock(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: HAWAII_TZ,
  }).format(new Date(value));
}
