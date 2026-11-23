import { AdvisoryBanner, BuoyMetrics, pickMarineAlert, TravelArrow, V8Card, V8Heading, V8Shell, WindReadout } from "@/components/ocean/v8";
import type { MarineForecastDay, OceanConditionSnapshot, SwellObservation, WindObservation } from "@/lib/ocean";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

type ChannelId = "pailolo" | "kaiwi" | "alenuihaha" | "offshore-waters";
type SourceMeta = SwellObservation["source"];

const LIVE_MAX_MINUTES = 180;

const tabs: Array<{ id: ChannelId; label: string; detail: string }> = [
  { id: "pailolo", label: "Pailolo", detail: "Maui to Molokai" },
  { id: "kaiwi", label: "Kaiwi", detail: "Molokai to Oahu" },
  { id: "alenuihaha", label: "Alenuihaha", detail: "Maui to Hawaii" },
  { id: "offshore-waters", label: "Offshore", detail: "Open ocean" },
];

const offshoreBuoys = [
  { stationId: "51213", name: "Lanai", place: "Near islands" },
  { stationId: "51000", name: "Northern Hawaii One", place: "Northeast" },
  { stationId: "51004", name: "Southeast Hawaii", place: "Southeast" },
  { stationId: "51002", name: "Southwest Hawaii", place: "Southwest" },
  { stationId: "51001", name: "NW Hawaii", place: "Northwest" },
];

export function ChannelsV8({
  snapshot,
  channel,
}: {
  snapshot: OceanConditionSnapshot;
  channel: ChannelId;
}) {
  const now = new Date(snapshot.generatedAt).getTime();
  const alert = pickMarineAlert(snapshot.alerts, now);
  const selected = tabs.find((item) => item.id === channel) ?? tabs[0];

  return (
    <V8Shell section="channels">
      {alert ? <AdvisoryBanner alert={alert} /> : null}
      <nav aria-label="Channel" className="mt-3 grid grid-cols-4 gap-1 rounded-ocean bg-[#ececec] p-1">
        {tabs.map((tab) => {
          const active = tab.id === selected.id;
          return (
            <Link
              key={tab.id}
              href={`/channels?channel=${tab.id}`}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "rounded-ocean bg-[linear-gradient(180deg,#67d2f6_0%,#3cbbe8_100%)] px-1 py-2 text-center text-[13px] font-semibold text-white"
                  : "rounded-ocean px-1 py-2 text-center text-[13px] font-semibold text-[#3a454c]"
              }
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {selected.id === "offshore-waters" ? (
        <OffshoreBuoys snapshot={snapshot} now={now} />
      ) : (
        <ChannelDetail snapshot={snapshot} channelId={selected.id} detail={selected.detail} />
      )}
    </V8Shell>
  );
}

function ChannelDetail({
  snapshot,
  channelId,
  detail,
}: {
  snapshot: OceanConditionSnapshot;
  channelId: "pailolo" | "kaiwi" | "alenuihaha";
  detail: string;
}) {
  const channel = snapshot.channelForecasts[channelId];
  const wind = predictionWind(channel.wind);
  const current = snapshot.channelCurrents[channelId];
  const currentUsable = current.speedKt !== null && current.source.status !== "mock" && current.source.status !== "missing" && current.source.status !== "error";
  const swell = channelEnergy(channel.bumpEnergy);
  const usableDays = channel.forecastDays.filter((day) => day.source.status !== "mock" && day.source.status !== "missing" && day.source.status !== "error");
  const daytime = usableDays.filter((day) => !/night/i.test(day.dayLabel));
  const days = (daytime.length ? daytime : usableDays).slice(0, 3);

  return (
    <>
      <p className="mt-4 text-[16px] font-medium text-[#1c1c1c]">{channel.displayName}</p>
      <p className="mt-0.5 text-[15px] text-[#3a454c]">{detail}</p>
      <V8Card>
        <V8Heading>Wind</V8Heading>
        {wind ? (
          <WindReadout
            name={channel.displayName}
            mode="prediction"
            ageLabel={null}
            direction={wind.direction}
            degrees={wind.degrees}
            speedText={wind.speedText}
            gustText={wind.gustText}
            href={wind.href}
          />
        ) : (
          <p className="px-4 py-5 text-[16px] text-[#3a454c]">No wind forecast</p>
        )}
      </V8Card>
      <V8Card prediction>
        <div className="px-4 pb-2 pt-4">
          <h2 className="text-[16px] font-semibold text-[#8a5a12]">Predicción</h2>
          <p className="mt-1 text-[14px] text-[#5c4a28]">Not a live reading</p>
        </div>
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
          <div className="rounded-ocean bg-white/70 px-3 py-3">
            <p className="text-[13px] font-semibold text-[#3a454c]">Seas</p>
            <p className="mt-2 text-[22px] font-bold leading-tight text-[#1c1c1c]">{swell ?? "No swell detail"}</p>
            {cleanSeas(channel.seas) ? <p className="mt-1 text-[15px] text-[#3a454c]">{cleanSeas(channel.seas)}</p> : null}
          </div>
          <div className="rounded-ocean bg-white/70 px-3 py-3">
            <p className="text-[13px] font-semibold text-[#3a454c]">Surface current</p>
            {currentUsable ? (
              <p className="mt-2 flex items-end gap-2 text-[#1c1c1c]">
                <span className="text-[28px] font-bold leading-none">
                  {current.speedKt?.toFixed(1)}
                  <span className="ml-1 text-[15px] font-medium">kt</span>
                </span>
                <span className="mb-0.5 flex items-center gap-1 text-[20px] font-semibold text-[#0c7eab]">
                  {current.directionDeg !== null ? <TravelArrow degrees={current.directionDeg} className="size-5" /> : null}
                  {current.directionCardinal ?? ""}
                </span>
              </p>
            ) : (
              <p className="mt-2 text-[16px] text-[#3a454c]">No current estimate</p>
            )}
          </div>
          {channel.rainSummary ? (
            <div className="rounded-ocean bg-white/70 px-3 py-3 sm:col-span-2">
              <p className="text-[13px] font-semibold text-[#3a454c]">Showers</p>
              <p className="mt-2 text-[16px] leading-6 text-[#1c1c1c]">{channel.rainSummary}</p>
            </div>
          ) : null}
        </div>
      </V8Card>
      {days.length ? <ChannelDays days={days} /> : null}
    </>
  );
}

function ChannelDays({ days }: { days: MarineForecastDay[] }) {
  return (
    <V8Card prediction>
      <div className="px-4 pb-2 pt-4">
        <h2 className="text-[16px] font-semibold text-[#8a5a12]">Coming days</h2>
        <p className="mt-1 text-[14px] text-[#5c4a28]">Predicción · not observed</p>
      </div>
      <div className="overflow-x-auto px-3 pb-3">
        <table className="w-full min-w-[320px] border-collapse text-left">
          <thead>
            <tr className="text-[12px] font-semibold text-[#5c4a28]">
              <th className="px-1 py-2 font-semibold">Day</th>
              <th className="px-1 py-2 font-semibold">Swell</th>
              <th className="px-1 py-2 font-semibold">Dir</th>
              <th className="px-1 py-2 font-semibold">Wind</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => {
              const wind = predictionWind(day.wind);
              const energy = day.groundswell.heightFt !== null ? day.groundswell : day.bumpEnergy.heightFt !== null ? day.bumpEnergy : null;
              return (
                <tr key={day.dayLabel} className="border-t border-[#eadcc4] text-[15px]">
                  <th className="whitespace-nowrap px-1 py-3 text-left font-semibold text-[#1c1c1c]">{plainDay(day.dayLabel)}</th>
                  <td className="whitespace-nowrap px-1 py-3 text-[#1c1c1c]">
                    {energy?.heightFt !== null && energy?.heightFt !== undefined
                      ? `${formatFeet(energy.heightFt)} ft${energy.periodSec !== null ? ` @ ${Math.round(energy.periodSec)}s` : ""}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-1 py-3 font-semibold text-[#0c7eab]">
                    {energy?.directionCardinal ? (
                      <span className="inline-flex items-center gap-1">
                        {cardinalDegrees(energy.directionCardinal) !== null ? <TravelArrow degrees={cardinalDegrees(energy.directionCardinal) ?? 0} className="size-3.5" /> : null}
                        {energy.directionCardinal}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-1 py-3 font-semibold text-[#1c1c1c]">
                    {wind ? `${wind.direction ?? ""} ${wind.speedText} kt`.trim() : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </V8Card>
  );
}

function OffshoreBuoys({ snapshot, now }: { snapshot: OceanConditionSnapshot; now: number }) {
  return (
    <V8Card>
      <V8Heading>Buoys · near to far</V8Heading>
      <ul>
        {offshoreBuoys.map((buoy) => {
          const swell = liveSwell(findSwell(snapshot, buoy.stationId), buoy.stationId, now);
          const href = swell?.href ?? `https://www.ndbc.noaa.gov/station_page.php?station=${buoy.stationId.toLowerCase()}`;
          return (
            <li key={buoy.stationId}>
              <a href={href} target="_blank" rel="noreferrer" className="block border-t border-[#e4e4e4] px-4 py-5">
                <span className="flex items-start justify-between gap-3">
                  <span>
                    <span className="block text-[18px] font-semibold leading-tight text-[#1c1c1c]">
                      {buoy.name} <span className="font-medium text-[#3a454c]">{buoy.stationId}</span>
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[15px] text-[#3a454c]">
                      <span>{buoy.place}</span>
                      <span className={swell ? "size-2 rounded-full bg-[#1f8f4e]" : "size-2 rounded-full border border-[#6d767c]"} aria-hidden />
                      <span>{swell ? `Live · ${formatAge(swell.ageMinutes)}` : "Down"}</span>
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-5 shrink-0 text-[#8b939a]" aria-hidden />
                </span>
                {swell ? (
                  <BuoyMetrics
                    heightFt={swell.heightFt}
                    periodSec={swell.periodSec}
                    directionDeg={swell.directionDeg}
                    directionCardinal={swell.directionCardinal}
                  />
                ) : (
                  <p className="mt-4 text-[16px] text-[#3a454c]">No recent swell</p>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </V8Card>
  );
}

function predictionWind(wind: WindObservation) {
  if (wind.source.status === "mock" || wind.source.status === "missing" || wind.source.status === "error") return null;
  const speedText = windSpeedText(wind);
  if (!speedText) return null;
  return {
    speedText,
    direction: wind.directionCardinal,
    degrees: wind.directionDeg,
    gustText: wind.gustKt !== null ? `gust ${Math.round(wind.gustKt)}` : null,
    href: wind.source.sourceUrl ?? null,
  };
}

function windSpeedText(wind: WindObservation) {
  const range = wind.speedRangeKt;
  if (range && Math.round(range[0]) !== Math.round(range[1])) return `${Math.round(range[0])}–${Math.round(range[1])}`;
  if (wind.speedKt === null) return null;
  return String(Math.round(wind.speedKt));
}

function channelEnergy(bump: { heightFt: number | null; periodSec: number | null; directionCardinal: string | null }) {
  const energy = bump.heightFt !== null ? bump : null;
  if (!energy || energy.heightFt === null) return null;
  const period = energy.periodSec !== null ? ` @ ${Math.round(energy.periodSec)} s` : "";
  return `${formatFeet(energy.heightFt)} ft${period} ${energy.directionCardinal ?? ""}`.trim();
}

function cleanSeas(seas: string | null) {
  if (!seas) return null;
  return seas.replace(/\bfeet\b/gi, "ft");
}

function plainDay(label: string) {
  const token = label.trim().split(/\s+/)[0]?.toLowerCase() ?? label;
  if (token === "tonight") return "Tonight";
  if (token === "today" || token === "this" || token === "rest") return "Today";
  return label.trim().replace(/\b\w/g, (letter) => letter.toUpperCase()).replace(/\s+/g, " ");
}

function cardinalDegrees(cardinal: string | null) {
  if (!cardinal) return null;
  const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = directions.indexOf(cardinal.toUpperCase());
  return index >= 0 ? index * 22.5 : null;
}

function formatFeet(feet: number) {
  return Number.isInteger(feet) ? String(feet) : feet.toFixed(1);
}

function findSwell(snapshot: OceanConditionSnapshot, stationId: string): SwellObservation | null {
  if (snapshot.shoreObservations.north.buoyId === stationId) return snapshot.shoreObservations.north.swell;
  if (snapshot.shoreObservations.south.buoyId === stationId) return snapshot.shoreObservations.south.swell;
  if (snapshot.waimeaProxy.stationId === stationId) return snapshot.waimeaProxy.swell;
  return Object.values(snapshot.offshoreObservations).find((buoy) => buoy.stationId === stationId)?.swell ?? null;
}

function liveSwell(swell: SwellObservation | null, stationId: string, now: number) {
  if (!swell || swell.source.stationId !== stationId || swell.heightFt === null || !isFresh(swell.source, now)) return null;
  const age = ageMinutes(swell.source, now);
  if (age === null) return null;
  return {
    heightFt: swell.heightFt,
    periodSec: swell.dominantPeriodSec,
    directionDeg: swell.directionDeg,
    directionCardinal: swell.directionCardinal,
    ageMinutes: age,
    href: swell.source.sourceUrl ?? `https://www.ndbc.noaa.gov/station_page.php?station=${stationId.toLowerCase()}`,
  };
}

function isFresh(source: SourceMeta, now: number) {
  if (source.status !== "live" || /forecast|model|proxy/i.test(source.source)) return false;
  const age = ageMinutes(source, now);
  return age !== null && age <= LIVE_MAX_MINUTES;
}

function ageMinutes(source: SourceMeta, now: number) {
  if (!source.observedAt) return null;
  const age = Math.round((now - new Date(source.observedAt).getTime()) / 60000);
  return Number.isFinite(age) ? Math.max(0, age) : null;
}

function formatAge(minutes: number) {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "1 hr ago" : `${hours} hr ago`;
}
