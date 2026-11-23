import { AdvisoryBanner, BuoyMetrics, pickMarineAlert, V8Card, V8Heading, V8Shell, WindReadout } from "@/components/ocean/v8";
import type {
  MarineForecastDay,
  OceanConditionSnapshot,
  SwellObservation,
  TideObservation,
  WindObservation,
} from "@/lib/ocean";

type SourceMeta = SwellObservation["source"];
type TideEvent = NonNullable<TideObservation["nextHigh"]>;
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export type HomeShore = "north" | "south" | "west" | "east";

const HAWAII_TZ = "Pacific/Honolulu";
const LIVE_MAX_MINUTES = 180;
const WEEKDAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

type ShoreConfig = {
  id: HomeShore;
  label: string;
  heroTitle: string;
  heroStationId: string;
  buoys: BuoyConfig[];
  winds: WindConfig[];
  marineZone: "windward" | "leeward";
};

type BuoyConfig = {
  stationId: string;
  name: string;
  place: string;
};

type WindConfig = {
  kind: "coastal" | "harbor" | "east-shore";
  id: string;
  name: string;
};

type LiveSwell = {
  heightFt: number;
  periodSec: number | null;
  directionDeg: number | null;
  directionCardinal: string | null;
  ageMinutes: number;
  href: string;
};

const shoreConfigs: Record<HomeShore, ShoreConfig> = {
  north: {
    id: "north",
    label: "North",
    heroTitle: "North shore swell",
    // NW Hawaii is the open-ocean reading the north-shore hero features when it is fresh.
    heroStationId: "51001",
    marineZone: "windward",
    buoys: [
      { stationId: "51205", name: "Pauwela", place: "Near shore" },
      { stationId: "51201", name: "Waimea Bay", place: "North" },
      { stationId: "51000", name: "Northern Hawaii One", place: "Offshore waters" },
      { stationId: "51001", name: "NW Hawaii", place: "Offshore waters" },
    ],
    winds: [
      { kind: "coastal", id: "kanaha", name: "Kanaha" },
      { kind: "harbor", id: "kahului-harbor", name: "Kahului Harbor" },
    ],
  },
  south: {
    id: "south",
    label: "South",
    heroTitle: "South shore swell",
    heroStationId: "51213",
    marineZone: "leeward",
    buoys: [
      { stationId: "51213", name: "Lanai", place: "Near islands" },
      { stationId: "51002", name: "Southwest Hawaii", place: "Offshore waters" },
    ],
    winds: [
      { kind: "coastal", id: "kihei", name: "Kihei" },
      { kind: "harbor", id: "maalaea-harbor", name: "Maalaea Harbor" },
    ],
  },
  west: {
    id: "west",
    label: "West",
    heroTitle: "West shore swell",
    heroStationId: "51213",
    marineZone: "leeward",
    buoys: [
      { stationId: "51213", name: "Lanai", place: "Near islands" },
      { stationId: "51002", name: "Southwest Hawaii", place: "Offshore waters" },
    ],
    winds: [
      { kind: "coastal", id: "lahaina", name: "Lahaina" },
      { kind: "harbor", id: "lahaina-harbor", name: "Lahaina Harbor" },
    ],
  },
  east: {
    id: "east",
    label: "East",
    heroTitle: "East shore swell",
    heroStationId: "51000",
    marineZone: "windward",
    buoys: [
      { stationId: "51000", name: "Northern Hawaii One", place: "Northeast" },
      { stationId: "51004", name: "Southeast Hawaii", place: "Southeast" },
    ],
    winds: [{ kind: "east-shore", id: "east", name: "Hana" }],
  },
};

const tabs: Array<{ id: HomeShore; label: string }> = [
  { id: "north", label: "North" },
  { id: "south", label: "South" },
  { id: "west", label: "West" },
  { id: "east", label: "East" },
];

export function HomeRedesign({
  snapshot,
  shore,
}: {
  snapshot: OceanConditionSnapshot;
  shore: HomeShore;
}) {
  const now = new Date(snapshot.generatedAt).getTime();
  const config = shoreConfigs[shore];
  const buoys = config.buoys.map((buoy) => ({
    ...buoy,
    swell: liveSwell(findSwell(snapshot, buoy.stationId), buoy.stationId, now),
  }));
  const hero =
    buoys.find((buoy) => buoy.stationId === config.heroStationId && buoy.swell) ??
    buoys.find((buoy) => buoy.swell) ??
    buoys.find((buoy) => buoy.stationId === config.heroStationId) ??
    buoys[0];
  const winds = config.winds.flatMap((wind) => {
    const shown = presentShoreWind(findWind(snapshot, wind), now);
    return shown ? [{ id: wind.id, name: wind.name, ...shown }] : [];
  });
  const alert = pickMarineAlert(snapshot.alerts, now);
  const forecast = buildForecast(snapshot, config, now);
  const tide = tideForShore(snapshot, shore, now);

  return (
    <V8Shell section="live">
      {alert ? <div className="mb-3"><AdvisoryBanner alert={alert} /></div> : null}

      <nav aria-label="Shore" className="grid grid-cols-4 gap-1 rounded-ocean bg-[#ececec] p-1">
        {tabs.map((tab) => {
          const active = tab.id === shore;
          return (
            <Link
              key={tab.id}
              href={`/home?shore=${tab.id}`}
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

      <SwellHero title={config.heroTitle} buoy={hero} />

      <V8Card>
        <V8Heading>Buoys · near to far</V8Heading>
        <ul>
          {buoys.map((buoy) => (
            <li key={buoy.stationId}>
              <BuoyRow buoy={buoy} />
            </li>
          ))}
        </ul>
      </V8Card>

      <V8Card>
        <V8Heading>Wind</V8Heading>
        {winds.length ? (
          <ul>
            {winds.map((wind) => (
              <li key={wind.id}>
                <WindReadout
                  name={wind.name}
                  mode={wind.mode}
                  ageLabel={wind.ageLabel}
                  direction={wind.direction}
                  degrees={wind.degrees}
                  speedText={wind.speedText}
                  gustText={wind.gustText}
                  href={wind.href}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-5 text-[16px] text-[#3a454c]">No wind reading</p>
        )}
      </V8Card>

      <TideCard tide={tide} />
      <ForecastCard forecast={forecast} />
    </V8Shell>
  );
}

function SwellHero({
  title,
  buoy,
}: {
  title: string;
  buoy: BuoyConfig & { swell: LiveSwell | null };
}) {
  const swell = buoy.swell;
  const href = swell?.href ?? ndbcUrl(buoy.stationId);
  return (
    <section className="mt-4 overflow-hidden rounded-ocean bg-[linear-gradient(105deg,#5ed0f5_0%,#2eb4ea_46%,#1496d4_100%)] px-5 pb-4 pt-4 text-white shadow-[0_10px_24px_rgba(20,150,212,0.18)]">
      <p className="text-[14px] font-semibold text-white/95">
        {title}
        {swell ? " · Live" : ""}
      </p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <p className="text-[64px] font-semibold leading-none tracking-tight">
          {swell ? (
            <>
              {formatHeight(swell.heightFt)}
              <span className="ml-1 text-[28px] font-semibold">ft</span>
            </>
          ) : (
            "—"
          )}
        </p>
        {swell ? (
          <div className="mb-1.5 flex items-center gap-2">
            {swell.directionDeg !== null ? <TravelArrow degrees={swell.directionDeg} className="size-8 text-white" /> : null}
            <div className="text-right">
              <p className="text-[30px] font-semibold leading-none">{swell.periodSec !== null ? `${Math.round(swell.periodSec)} s` : "—"}</p>
              <p className="mt-1 text-[16px] font-semibold">{swell.directionCardinal ?? ""}</p>
            </div>
          </div>
        ) : (
          <p className="mb-3 text-sm font-medium text-white/90">No recent swell</p>
        )}
      </div>
      <a href={href} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-1 text-[15px] text-white">
        <span>
          {buoy.name} {buoy.stationId}
          {swell ? ` · ${formatAge(swell.ageMinutes)}` : " · Down"}
        </span>
        <ChevronRight className="size-3.5" aria-hidden />
      </a>
    </section>
  );
}

function BuoyRow({ buoy }: { buoy: BuoyConfig & { swell: LiveSwell | null } }) {
  const swell = buoy.swell;
  const href = swell?.href ?? ndbcUrl(buoy.stationId);

  return (
    <a href={href} target="_blank" rel="noreferrer" className="block border-t border-[#e4e4e4] px-4 py-5">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[18px] font-semibold leading-tight text-[#1c1c1c]">
            {buoy.name} <span className="font-medium text-[#3a454c]">{buoy.stationId}</span>
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[#3a454c]">
            <span>{buoy.place}</span>
            <StatusMark live={Boolean(swell)} />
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
  );
}

function TideCard({
  tide,
}: {
  tide: {
    name: string;
    href: string;
    summary: string | null;
    events: TideEvent[];
    now: number;
  };
}) {
  return (
    <section className="v8-prediction mt-3 rounded-ocean border border-[#e4d3b0] px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <TideMark />
            <a href={tide.href} target="_blank" rel="noreferrer" className="text-[18px] font-semibold text-[#1c1c1c]">
              {tide.name}
            </a>
            <span className="text-[14px] font-semibold text-[#8a5a12]">Predicted</span>
          </div>
          <p className="mt-1 text-[13px] text-[#5c4a28]">Not a live reading</p>
        </div>
        <TideCurve events={tide.events} now={tide.now} />
      </div>
      <p className="mt-3 text-[17px] leading-6 text-[#1c1c1c]">{tide.summary ?? "No tide prediction"}</p>
    </section>
  );
}

function ForecastCard({
  forecast,
}: {
  forecast: {
    days: ForecastDay[];
  } | null;
}) {
  return (
    <section className="v8-prediction mt-3 overflow-hidden rounded-ocean border border-[#e4d3b0]">
      <div className="px-4 pb-2 pt-4">
        <h2 className="text-[16px] font-semibold text-[#8a5a12]">Predicción</h2>
        <p className="mt-1 text-[14px] text-[#5c4a28]">3-day estimate · not observed</p>
      </div>
      {forecast ? (
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[360px] border-collapse text-left">
            <thead>
              <tr className="text-[12px] font-semibold text-[#5c4a28]">
                <th className="px-1 py-2 font-semibold">Day</th>
                <th className="px-1 py-2 font-semibold">Surf</th>
                <th className="px-1 py-2 font-semibold">Swell</th>
                <th className="px-1 py-2 font-semibold">Dir</th>
                <th className="px-1 py-2 font-semibold">Wind</th>
              </tr>
            </thead>
            <tbody>
              {forecast.days.map((day) => (
                <tr key={day.label} className="border-t border-[#eadcc4] text-[15px]">
                  <th className="whitespace-nowrap px-1 py-3 text-left font-semibold text-[#1c1c1c]">{day.label}</th>
                  <td className="whitespace-nowrap px-1 py-3 text-[#1c1c1c]">{day.surf ?? "—"}</td>
                  <td className="whitespace-nowrap px-1 py-3 text-[#1c1c1c]">{day.swell ?? "—"}</td>
                  <td className="whitespace-nowrap px-1 py-3 text-[#0c7eab]">
                    {day.direction ? (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {day.directionDeg !== null ? <TravelArrow degrees={day.directionDeg} className="size-3.5" /> : null}
                        {day.direction}
                      </span>
                    ) : (
                      <span className="text-[#1c1c1c]">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-1 py-3">
                    {day.wind ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c1c1c]">
                        <span className="size-2.5 rounded-ocean" style={{ backgroundColor: windColor(day.windKt) }} aria-hidden />
                        {day.wind}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-4 pb-5 text-[16px] text-[#3a454c]">Forecast unavailable</p>
      )}
    </section>
  );
}

function StatusMark({ live }: { live: boolean }) {
  return live ? (
    <span className="size-2 rounded-full bg-[#1f8f4e]" aria-hidden />
  ) : (
    <span className="size-2 rounded-full border border-[#6d767c]" aria-hidden />
  );
}

function TravelArrow({ degrees, className }: { degrees: number; className?: string }) {
  const travel = ((degrees + 180) % 360 + 360) % 360;
  return (
    <svg viewBox="0 0 24 24" className={className} style={{ transform: `rotate(${travel}deg)` }} aria-hidden>
      <path d="M12 2.2 18.4 19.2 12 15.6 5.6 19.2 12 2.2Z" fill="currentColor" />
    </svg>
  );
}

function TideMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0 text-[#3cbbe8]" aria-hidden>
      <path
        d="M4 20c3.2 0 3.2-4 6.2-4s3 4 6.2 4 3-4 6.2-4 3 4 6.2 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 25c3.2 0 3.2-3 6.2-3s3 3 6.2 3 3-3 6.2-3 3 3 6.2 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TideCurve({ events, now }: { events: TideEvent[]; now: number }) {
  const sorted = [...events]
    .filter((event) => Number.isFinite(new Date(event.time).getTime()))
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime());
  if (sorted.length < 2) return null;

  const nextIndex = sorted.findIndex((event) => new Date(event.time).getTime() >= now);
  const start = Math.max(0, nextIndex === -1 ? sorted.length - 3 : nextIndex - 1);
  const window = sorted.slice(start, start + 4);
  if (window.length < 2) return null;

  const times = window.map((event) => new Date(event.time).getTime());
  const minT = times[0];
  const maxT = times[times.length - 1];
  const span = Math.max(1, maxT - minT);
  const heights = window.map((event) => event.heightFt);
  const minH = Math.min(...heights);
  const maxH = Math.max(...heights);
  const heightSpan = Math.max(0.1, maxH - minH);
  const points = window.map((event, index) => ({
    x: ((times[index] - minT) / span) * 112 + 4,
    y: 8 + (1 - (event.heightFt - minH) / heightSpan) * 36,
  }));
  const dot = tideDot(sorted, now, minT, maxT, span, minH, heightSpan);

  return (
    <svg viewBox="0 0 120 52" className="h-12 w-28 shrink-0" aria-hidden>
      <path d={smoothPath(points)} fill="none" stroke="#8fd4f2" strokeWidth="2.4" strokeLinecap="round" />
      {dot ? <circle cx={dot.x} cy={dot.y} r="3.5" fill="#3cbbe8" /> : null}
    </svg>
  );
}

function tideDot(
  events: TideEvent[],
  now: number,
  minT: number,
  maxT: number,
  span: number,
  minH: number,
  heightSpan: number,
) {
  const previous = [...events].reverse().find((event) => new Date(event.time).getTime() <= now);
  const next = events.find((event) => new Date(event.time).getTime() >= now);
  if (!previous || !next) return null;
  const start = new Date(previous.time).getTime();
  const end = new Date(next.time).getTime();
  const progress = end === start ? 0 : Math.min(1, Math.max(0, (now - start) / (end - start)));
  const smoothed = (1 - Math.cos(Math.PI * progress)) / 2;
  const height = previous.heightFt + (next.heightFt - previous.heightFt) * smoothed;
  const time = start + (end - start) * progress;
  if (time < minT || time > maxT) return null;
  return {
    x: ((time - minT) / span) * 112 + 4,
    y: 8 + (1 - (height - minH) / heightSpan) * 36,
  };
}

function smoothPath(points: Array<{ x: number; y: number }>) {
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const mid = (current.x + next.x) / 2;
    path += ` C ${mid.toFixed(1)} ${current.y.toFixed(1)}, ${mid.toFixed(1)} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }
  return path;
}

type ForecastDay = {
  label: string;
  surf: string | null;
  swell: string | null;
  direction: string | null;
  directionDeg: number | null;
  wind: string | null;
  windKt: number;
};

function buildForecast(snapshot: OceanConditionSnapshot, config: ShoreConfig, now: number) {
  const days = snapshot.marineForecastDays[config.marineZone].filter((day) => isUsableForecast(day.source));
  if (!days.length) return null;

  const today = hawaiiTodayNoon(now);
  const surfDays = forecastSurfDays(snapshot, config.id);
  const rows = [0, 1, 2].map((offset) => {
    const date = addUtcDays(today, offset);
    const period = pickDayPeriod(days, date, today);
    const energy = period ? primaryEnergy(period) : null;
    const wind = period ? forecastWind(period.wind) : null;
    return {
      label: forecastDayLabel(date, today),
      surf: surfDays[offset] ?? null,
      swell: energy?.text ?? null,
      direction: energy?.direction ?? null,
      directionDeg: energy?.degrees ?? null,
      wind: wind?.text ?? null,
      windKt: wind?.knots ?? 0,
    } satisfies ForecastDay;
  });

  if (rows.every((row) => !row.surf && !row.swell && !row.wind)) return null;
  return { days: rows };
}

function pickDayPeriod(days: MarineForecastDay[], date: Date, today: Date) {
  const matches = days.filter((day, index) => sameUtcDay(marineDate(day.dayLabel, index, today), date));
  return matches.find((day) => !/NIGHT|OVERNIGHT|TONIGHT/i.test(day.dayLabel)) ?? matches[0] ?? null;
}

function primaryEnergy(day: MarineForecastDay) {
  const energy = day.groundswell.heightFt !== null ? day.groundswell : day.bumpEnergy.heightFt !== null ? day.bumpEnergy : null;
  if (!energy || energy.heightFt === null) return null;
  const height = Number.isInteger(energy.heightFt) ? String(energy.heightFt) : energy.heightFt.toFixed(1);
  const period = energy.periodSec !== null ? ` @ ${Math.round(energy.periodSec)}s` : "";
  return {
    text: `${height} ft${period}`,
    direction: energy.directionCardinal,
    degrees: energy.directionCardinal ? cardinalToDegrees(energy.directionCardinal) : null,
  };
}

function forecastWind(wind: WindObservation) {
  if (!isUsableForecast(wind.source)) return null;
  const range = wind.speedRangeKt;
  const knots = range ? range[1] : wind.speedKt;
  if (knots === null || !Number.isFinite(knots)) return null;
  const text = range && Math.round(range[0]) !== Math.round(range[1])
    ? `${Math.round(range[0])}-${Math.round(range[1])} kt`
    : `${Math.round(knots)} kt`;
  return { text, knots };
}

function forecastSurfDays(snapshot: OceanConditionSnapshot, shore: HomeShore) {
  const outlook = snapshot.surfOutlook;
  const shoreOutlook = isUsableForecast(outlook?.source) ? outlook?.shores[shore] : null;
  if (!shoreOutlook) return [];
  if (shoreOutlook.dailySurf?.length) return shoreOutlook.dailySurf;
  const today = summarizeSurf(shoreOutlook.surf);
  return today ? [today] : [];
}

function summarizeSurf(value: string | null | undefined) {
  if (!value) return null;
  const numbers = [...value.matchAll(/(\d+(?:\.\d+)?)/g)].map((match) => Number(match[1])).filter(Number.isFinite);
  if (!numbers.length) return null;
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const format = (feet: number) => (Number.isInteger(feet) ? String(feet) : feet.toFixed(1));
  return min === max ? `${format(min)} ft` : `${format(min)}-${format(max)} ft`;
}

function tideForShore(snapshot: OceanConditionSnapshot, shore: HomeShore, now: number) {
  if (shore === "south") return presentTide("Kihei", snapshot.shoreTides.south, now);
  if (shore === "west") return presentTide("Lahaina", snapshot.shoreTides.west, now);
  return presentTide("Kahului", snapshot.shoreTides.north, now);
}

function presentTide(name: string, tide: TideObservation, now: number) {
  const href = tide.source.sourceUrl
    ?? (tide.stationId.startsWith("TPT")
      ? `https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${tide.stationId}`
      : `https://tidesandcurrents.noaa.gov/stationhome.html?id=${tide.stationId || "1615680"}`);
  const usable = tide.source.status !== "mock" && tide.source.status !== "missing" && tide.source.status !== "error";
  const events = usable ? tide.predictions : [];
  const upcoming = [tide.nextHigh, tide.nextLow]
    .flatMap((event) => (usable && event ? [event] : []))
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime());
  const summary = upcoming.length
    ? upcoming
        .map((event) => `${event.type === "high" ? "High" : "Low"} ${event.heightFt.toFixed(1)} ft at ${formatClock(event.time)}`)
        .join(" · ")
    : null;
  return { name, href, summary, events, now };
}

function findSwell(snapshot: OceanConditionSnapshot, stationId: string): SwellObservation | null {
  if (snapshot.shoreObservations.north.buoyId === stationId) return snapshot.shoreObservations.north.swell;
  if (snapshot.shoreObservations.south.buoyId === stationId) return snapshot.shoreObservations.south.swell;
  if (snapshot.waimeaProxy.stationId === stationId) return snapshot.waimeaProxy.swell;
  const offshore = Object.values(snapshot.offshoreObservations).find((buoy) => buoy.stationId === stationId);
  return offshore?.swell ?? null;
}

function findWind(snapshot: OceanConditionSnapshot, wind: WindConfig): WindObservation | null {
  if (wind.kind === "east-shore") {
    const window = snapshot.shoreForecastWindows.east[0];
    if (!window) return null;
    return {
      speedKt: window.windSpeedKt,
      gustKt: window.windGustKt,
      directionDeg: window.windDirectionDeg,
      directionCardinal: window.windDirectionCardinal,
      source: window.source,
    };
  }
  if (wind.kind === "coastal") {
    return snapshot.coastalWinds.find((item) => item.id === wind.id)?.observation ?? null;
  }
  return snapshot.harborWinds.find((item) => item.id === wind.id)?.observation ?? null;
}

function presentShoreWind(wind: WindObservation | null, now: number) {
  if (!wind || wind.source.status === "mock" || wind.source.status === "missing" || wind.source.status === "error") return null;
  const speedText = shoreWindSpeed(wind);
  if (!speedText) return null;
  const forecast = /forecast|model|proxy/i.test(wind.source.source) || wind.source.status === "stale";
  const age = ageMinutes(wind.source, now);
  const live = isFreshObservation(wind.source, now);
  if (!live && !forecast) return null;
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

function shoreWindSpeed(wind: WindObservation) {
  const range = wind.speedRangeKt;
  const forecast = /forecast|model|proxy/i.test(wind.source.source);
  if (forecast && range && Math.round(range[0]) !== Math.round(range[1])) {
    return `${Math.round(range[0])}–${Math.round(range[1])}`;
  }
  if (wind.speedKt === null) return null;
  return String(Math.round(wind.speedKt));
}

function liveSwell(swell: SwellObservation | null, stationId: string, now: number): LiveSwell | null {
  if (!swell || swell.source.stationId !== stationId || swell.heightFt === null) return null;
  if (!isFreshObservation(swell.source, now)) return null;
  const age = ageMinutes(swell.source, now);
  if (age === null) return null;
  return {
    heightFt: swell.heightFt,
    periodSec: swell.dominantPeriodSec,
    directionDeg: swell.directionDeg,
    directionCardinal: swell.directionCardinal,
    ageMinutes: age,
    href: swell.source.sourceUrl ?? ndbcUrl(stationId),
  };
}

function isFreshObservation(source: SourceMeta, now: number) {
  if (source.status !== "live") return false;
  if (/forecast|model|proxy/i.test(source.source)) return false;
  const age = ageMinutes(source, now);
  return age !== null && age <= LIVE_MAX_MINUTES;
}

function isUsableForecast(source: SourceMeta | null | undefined) {
  return Boolean(source && source.status !== "mock" && source.status !== "missing" && source.status !== "error");
}

function ageMinutes(source: SourceMeta, now: number) {
  if (!source.observedAt) return null;
  const age = Math.round((now - new Date(source.observedAt).getTime()) / 60000);
  return Number.isFinite(age) ? Math.max(0, age) : null;
}

function ndbcUrl(stationId: string) {
  return `https://www.ndbc.noaa.gov/station_page.php?station=${stationId.toLowerCase()}`;
}

function formatHeight(feet: number) {
  return feet.toFixed(1);
}

function formatAge(minutes: number) {
  if (minutes < 1) return "just now";
  if (minutes === 1) return "1 min ago";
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

function windColor(knots: number) {
  if (knots >= 21) return "#e15b55";
  if (knots >= 15) return "#f08c2e";
  return "#3dae6a";
}

function hawaiiTodayNoon(now: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: HAWAII_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day"), 12));
}

function addUtcDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function sameUtcDay(left: Date, right: Date) {
  return left.getUTCFullYear() === right.getUTCFullYear() && left.getUTCMonth() === right.getUTCMonth() && left.getUTCDate() === right.getUTCDate();
}

function marineDate(label: string, index: number, today: Date) {
  const token = label.trim().split(/\s+/)[0]?.toUpperCase() ?? "";
  if (token === "TODAY" || token === "TONIGHT" || token === "THIS" || token === "REST") return today;
  const weekday = WEEKDAYS.findIndex((day) => day === token || (token.length >= 3 && day.startsWith(token)));
  if (weekday < 0) return addUtcDays(today, index);
  return addUtcDays(today, (weekday - today.getUTCDay() + 7) % 7);
}

function forecastDayLabel(date: Date, today: Date) {
  if (sameUtcDay(date, today)) return "Today";
  if (sameUtcDay(date, addUtcDays(today, 1))) return "Tomorrow";
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date);
}

function cardinalToDegrees(cardinal: string) {
  const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = directions.indexOf(cardinal.toUpperCase());
  return index >= 0 ? index * 22.5 : null;
}
