import { AdvisoryBanner, pickMarineAlert, V8Card, V8Heading, V8Shell, WindReadout } from "@/components/ocean/v8";
import type { OceanConditionSnapshot, TideObservation, WindObservation } from "@/lib/ocean";
import { ExternalLink } from "lucide-react";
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
  const swell = entrySwell(snapshot, selected.shore, now);
  const rain = rainOutlook(snapshot.shoreForecastWindows[selected.shore]);
  const alerts = marineAlertNames(snapshot.alerts, now);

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
      <div className="mt-3 grid gap-3">
        <V8Card className="mt-0">
          <div className="px-4 py-4">
            <p className="text-[13px] font-semibold text-[#3a454c]">Entrance swell</p>
            {swell ? (
              <>
                <p className={`mt-2 text-[14px] font-semibold ${swell.predicted ? "text-[#8a5a12]" : "text-[#1f8f4e]"}`}>
                  {swell.predicted ? "Predicted" : `Live${swell.ageLabel ? ` · ${swell.ageLabel}` : ""}`}
                </p>
                <p className="mt-2 text-[26px] font-bold leading-none text-[#1c1c1c]">{swell.value}</p>
                <p className="mt-2 text-[15px] text-[#3a454c]">{swell.detail}</p>
              </>
            ) : (
              <p className="mt-2 text-[16px] text-[#3a454c]">No swell reading</p>
            )}
          </div>
        </V8Card>
        <V8Card prediction className="mt-0">
          <div className="px-4 py-4">
            <div className="flex flex-wrap items-baseline gap-2">
              {tide.href ? (
                <a href={tide.href} target="_blank" rel="noreferrer" className="text-[18px] font-semibold text-[#1c1c1c]">
                  {selected.tideName}
                </a>
              ) : (
                <span className="text-[18px] font-semibold text-[#1c1c1c]">{selected.tideName}</span>
              )}
              <span className="text-[14px] font-semibold text-[#8a5a12]">Predicted</span>
            </div>
            <p className="mt-1 text-[13px] text-[#5c4a28]">Not a live reading</p>
            <p className="mt-3 text-[17px] leading-7 text-[#1c1c1c]">{tide.summary ?? "No tide prediction"}</p>
            {tide.trend ? <p className="mt-1 text-[15px] text-[#3a454c]">{tide.trend}</p> : null}
          </div>
        </V8Card>
        <V8Card prediction className="mt-0">
          <div className="px-4 py-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <p className="text-[18px] font-semibold text-[#1c1c1c]">Showers</p>
              <span className="text-[14px] font-semibold text-[#8a5a12]">Predicted</span>
            </div>
            <p className="mt-1 text-[13px] text-[#5c4a28]">Not a live reading</p>
            <p className="mt-3 text-[26px] font-bold leading-none text-[#1c1c1c]">{rain.chance}</p>
            <p className="mt-2 text-[15px] text-[#3a454c]">{rain.detail}</p>
          </div>
        </V8Card>
      </div>
      <V8Card>
        <div className="px-4 py-4">
          <p className="text-[13px] font-semibold text-[#3a454c]">Marine alerts</p>
          {alerts.length ? (
            <ul className="mt-2 space-y-1">
              {alerts.map((name) => (
                <li key={name} className="text-[16px] font-semibold text-[#1c1c1c]">{name}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[16px] text-[#3a454c]">No active marine alerts</p>
          )}
        </div>
      </V8Card>
      <V8Card>
        <div className="px-4 py-4">
          <p className="text-[13px] font-semibold text-[#3a454c]">Vessel activity</p>
          <p className="mt-2 text-[16px] leading-6 text-[#1c1c1c]">Live schedule from Hawaii PortCall</p>
          <a
            href={portCallUrl(selected.label)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded-ocean border border-[#d5d5d5] bg-white px-3 py-2 text-[15px] font-semibold text-[#1b3a6b]"
          >
            Open vessel schedule
            <ExternalLink className="size-4" aria-hidden />
          </a>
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
  const trend = usable && tide.trend !== "unknown" ? tide.trend.charAt(0).toUpperCase() + tide.trend.slice(1) : null;
  return { href, summary, trend };
}

function entrySwell(snapshot: OceanConditionSnapshot, shore: "north" | "south" | "west", now: number) {
  const ocean = snapshot.shoreObservations[shore];
  const bump = ocean.bumpEnergy;
  const age = bump.source.observedAt ? Math.max(0, Math.round((now - new Date(bump.source.observedAt).getTime()) / 60000)) : null;
  const live = bump.heightFt !== null && bump.source.status === "live" && !/forecast|model|proxy/i.test(bump.source.source) && age !== null && age <= 180;
  if (live && bump.heightFt !== null) {
    return {
      predicted: false,
      ageLabel: formatAge(age),
      value: `${formatFeet(bump.heightFt)} ft`,
      detail: [bump.periodSec !== null ? `${Math.round(bump.periodSec)} s` : null, bump.directionCardinal].filter(Boolean).join(" · "),
    };
  }
  const zone = shore === "north" ? "windward" : "leeward";
  const forecast = snapshot.marineForecastDays[zone].find((day) => day.source.status !== "mock" && day.bumpEnergy.heightFt !== null);
  const forecastHeight = forecast?.bumpEnergy.heightFt;
  if (forecast && forecastHeight !== null && forecastHeight !== undefined) {
    const energy = forecast.bumpEnergy;
    return {
      predicted: true,
      ageLabel: null,
      value: `${formatFeet(forecastHeight)} ft`,
      detail: [energy.periodSec !== null ? `${Math.round(energy.periodSec)} s` : null, energy.directionCardinal].filter(Boolean).join(" · "),
    };
  }
  return null;
}

function rainOutlook(windows: OceanConditionSnapshot["shoreForecastWindows"]["north"]) {
  const window = windows.find((item) => item.source.status !== "mock" && item.source.status !== "missing" && item.source.status !== "error");
  const rain = window?.precipitationChancePercent;
  if (rain === null || rain === undefined) return { chance: "—", detail: "No shower forecast" };
  const detail = rain >= 40 ? "Showers likely" : rain >= 25 ? "Passing showers possible" : "Few showers expected";
  return { chance: `${rain}%`, detail };
}

function marineAlertNames(alerts: OceanConditionSnapshot["alerts"], now: number) {
  const names: string[] = [];
  for (const alert of alerts) {
    if (alert.source.status === "mock" || alert.source.status === "missing" || alert.source.status === "error") continue;
    if (!/small craft|gale|storm|hurricane|high surf|hazardous seas|marine|tropical/i.test(alert.event)) continue;
    if (alert.expiresAt && new Date(alert.expiresAt).getTime() <= now) continue;
    const name = alert.event.replace(/\b[A-Z]{2,3}\d{3}\b/g, "").replace(/\s+/g, " ").trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names.slice(0, 3);
}

function portCallUrl(harborName: string) {
  return `https://hawaii.portcall.com/#!?port=${encodeURIComponent(harborName)}`;
}

function formatFeet(feet: number) {
  return Number.isInteger(feet) ? String(feet) : feet.toFixed(1);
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
