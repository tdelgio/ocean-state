import { HomeMenu } from "@/components/ocean/home-menu";
import type {
  MarineForecastDay,
  OceanConditionSnapshot,
  SwellObservation,
  TideObservation,
  WindObservation,
} from "@/lib/ocean";

type SourceMeta = SwellObservation["source"];
type TideEvent = NonNullable<TideObservation["nextHigh"]>;
type WeatherAlert = OceanConditionSnapshot["alerts"][number];
import { AlertTriangle, ChevronRight } from "lucide-react";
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
  kind: "coastal" | "harbor";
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

type LiveWind = {
  speedKt: number;
  gustKt: number | null;
  directionDeg: number | null;
  directionCardinal: string | null;
  ageMinutes: number;
  href: string | null;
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
    winds: [],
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
    winds: [],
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
    winds: [],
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
  const winds = config.winds.map((wind) => {
    const observation = findWind(snapshot, wind);
    const reading = liveWind(observation, now);
    return {
      ...wind,
      reading,
      href: reading?.href ?? observation?.source.sourceUrl ?? null,
    };
  });
  const alert = pickMarineAlert(snapshot.alerts, now);
  const forecast = buildForecast(snapshot, config, now);
  const tide = kahuluiTide(snapshot.tide, now);

  return (
    <main className="min-h-screen bg-white text-[#2e2e2e] [color-scheme:light]">
      <div className="mx-auto w-full max-w-[430px] px-4 pb-8 pt-4">
        <header className="flex items-center justify-between">
          <Link href="/home?shore=north" className="flex items-center gap-2 text-[#1b3a6b]">
            <WaveMark />
            <span className="text-[15px] font-semibold tracking-[0.16em]">OCEAN STATE</span>
          </Link>
          <HomeMenu />
        </header>

        {alert ? <AdvisoryBanner alert={alert} /> : null}

        <nav aria-label="Shore" className="mt-4 grid grid-cols-4 gap-1 rounded-full bg-[#f2f2f2] p-1">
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
                    ? "rounded-full bg-[linear-gradient(180deg,#67d2f6_0%,#3cbbe8_100%)] py-2 text-center text-[12px] font-semibold uppercase tracking-[0.08em] text-white shadow-[0_4px_10px_rgba(60,187,232,0.35)]"
                    : "rounded-full py-2 text-center text-[12px] font-semibold uppercase tracking-[0.08em] text-[#8b939a]"
                }
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <SwellHero title={config.heroTitle} buoy={hero} />

        <section className="mt-3 overflow-hidden rounded-[18px] border border-[#e6e6e6] bg-white">
          <h2 className="px-4 pb-1 pt-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b939a]">
            Buoys · near to far
          </h2>
          <ul>
            {buoys.map((buoy) => (
              <li key={buoy.stationId}>
                <BuoyRow buoy={buoy} />
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-3 overflow-hidden rounded-[18px] border border-[#e6e6e6] bg-white">
          <h2 className="px-4 pb-1 pt-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b939a]">
            Wind
          </h2>
          {winds.length ? (
            <ul>
              {winds.map((wind) => (
                <li key={wind.id}>
                  <WindRow wind={wind} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-[#5a6167]">No recent wind for this shore.</p>
          )}
        </section>

        <TideCard tide={tide} />
        <ForecastCard forecast={forecast} />

        <footer className="px-2 pb-2 pt-5 text-center text-[12px] text-[#8b939a]">
          Data: NOAA NDBC · NWS · NOAA Tides
        </footer>
      </div>
    </main>
  );
}

function AdvisoryBanner({ alert }: { alert: WeatherAlert }) {
  const until = alert.expiresAt ? `Until ${formatUntil(alert.expiresAt)}` : null;
  const title = alertTitle(alert.event);
  const className = "mt-4 flex items-start gap-3 rounded-2xl border border-[#f0e2c4] bg-[#fff8ee] px-4 py-3";
  const body = (
    <>
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#e0a23a]" aria-hidden />
      <span>
        <span className="block text-[13px] font-bold uppercase tracking-[0.04em] text-[#2e2e2e]">{title}</span>
        {until ? <span className="mt-0.5 block text-[13px] text-[#5a6167]">{until}</span> : null}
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
    <section className="mt-4 overflow-hidden rounded-[20px] bg-[linear-gradient(105deg,#5ed0f5_0%,#2eb4ea_46%,#1496d4_100%)] px-5 pb-4 pt-4 text-white shadow-[0_10px_24px_rgba(20,150,212,0.18)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/90">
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
              <p className="text-[28px] font-medium leading-none">{swell.periodSec !== null ? `${Math.round(swell.periodSec)} s` : "—"}</p>
              <p className="mt-1 text-[13px] font-semibold tracking-[0.08em]">{swell.directionCardinal ?? ""}</p>
            </div>
          </div>
        ) : (
          <p className="mb-3 text-sm font-medium text-white/90">No recent swell</p>
        )}
      </div>
      <a href={href} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-1 text-[13px] text-white/90">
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
  const reading = swell
    ? [
        `${formatHeight(swell.heightFt)} ft`,
        swell.periodSec !== null ? `@ ${Math.round(swell.periodSec)} s` : null,
        swell.directionCardinal,
      ].filter(Boolean).join(" ")
    : "—";

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="grid grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-3 border-t border-[#ededed] px-4 py-3.5"
    >
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold leading-tight text-[#2e2e2e]">
          {buoy.name} <span className="font-medium text-[#5a6167]">{buoy.stationId}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[#8b939a]">
          <span className="font-semibold uppercase tracking-[0.06em]">{buoy.place}</span>
          <StatusMark live={Boolean(swell)} />
          <span>{swell ? `Live · ${formatAge(swell.ageMinutes)}` : "Down"}</span>
        </span>
      </span>
      <span className="text-right text-[13px] font-semibold leading-tight text-[#2e2e2e]">{reading}</span>
      <ChevronRight className="size-4 text-[#c5c8cc]" aria-hidden />
    </a>
  );
}

function WindRow({ wind }: { wind: WindConfig & { reading: LiveWind | null; href: string | null } }) {
  const reading = wind.reading;
  const content = (
    <>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-[#2e2e2e]">{wind.name}</span>
        <span className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#8b939a]">
          <StatusMark live={Boolean(reading)} />
          <span>{reading ? `Live · ${formatAge(reading.ageMinutes)}` : "No recent wind"}</span>
        </span>
      </span>
      <span className="ml-auto flex items-center gap-2.5">
        {reading ? (
          <>
            {reading.directionDeg !== null ? <TravelArrow degrees={reading.directionDeg} className="size-5 text-[#3cbbe8]" /> : null}
            <span className="text-[15px] font-semibold text-[#1aa3d6]">{reading.directionCardinal ?? "Variable"}</span>
            <span className="text-[15px] font-semibold text-[#2e2e2e]">{Math.round(reading.speedKt)} kt</span>
            {reading.gustKt !== null ? <span className="text-[13px] text-[#8b939a]">gust {Math.round(reading.gustKt)}</span> : null}
          </>
        ) : (
          <span className="text-[15px] font-semibold text-[#2e2e2e]">—</span>
        )}
        {wind.href ? <ChevronRight className="size-4 text-[#c5c8cc]" aria-hidden /> : null}
      </span>
    </>
  );

  const className = "flex items-center gap-3 border-t border-[#ededed] px-4 py-5";
  return wind.href ? (
    <a href={wind.href} target="_blank" rel="noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

function TideCard({
  tide,
}: {
  tide: {
    href: string;
    summary: string | null;
    events: TideEvent[];
    now: number;
  };
}) {
  return (
    <section className="mt-3 rounded-[18px] border border-[#e6e6e6] bg-white px-4 py-4">
      <div className="flex items-center gap-3">
        <TideMark />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <a href={tide.href} target="_blank" rel="noreferrer" className="text-[16px] font-semibold text-[#2e2e2e]">
              Kahului
            </a>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8b939a]">Predicted</span>
          </div>
          <p className="mt-1 text-[13px] leading-5 text-[#5a6167]">{tide.summary ?? "No tide prediction"}</p>
        </div>
        <TideCurve events={tide.events} now={tide.now} />
      </div>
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
    <section className="mt-3 overflow-hidden rounded-[18px] border border-[#e6e6e6] bg-white">
      <div className="px-4 pb-2 pt-3.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b939a]">Forecast</h2>
        <p className="mt-1 text-[12px] text-[#8b939a]">3-day estimate · not observed</p>
      </div>
      {forecast ? (
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[360px] border-collapse text-left">
            <thead>
              <tr className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#a0a7ad]">
                <th className="px-1 py-2 font-semibold">Day</th>
                <th className="px-1 py-2 font-semibold">Surf</th>
                <th className="px-1 py-2 font-semibold">Swell</th>
                <th className="px-1 py-2 font-semibold">Dir</th>
                <th className="px-1 py-2 font-semibold">Wind</th>
              </tr>
            </thead>
            <tbody>
              {forecast.days.map((day) => (
                <tr key={day.label} className="border-t border-[#f0f0f0] text-[13px]">
                  <th className="whitespace-nowrap px-1 py-2.5 text-left font-semibold text-[#2e2e2e]">{day.label}</th>
                  <td className="whitespace-nowrap px-1 py-2.5 text-[#2e2e2e]">{day.surf ?? "—"}</td>
                  <td className="whitespace-nowrap px-1 py-2.5 text-[#2e2e2e]">{day.swell ?? "—"}</td>
                  <td className="whitespace-nowrap px-1 py-2.5 text-[#1aa3d6]">
                    {day.direction ? (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {day.directionDeg !== null ? <TravelArrow degrees={day.directionDeg} className="size-3.5" /> : null}
                        {day.direction}
                      </span>
                    ) : (
                      <span className="text-[#2e2e2e]">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-1 py-2.5">
                    {day.wind ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#2e2e2e]">
                        <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: windColor(day.windKt) }} aria-hidden />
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
        <p className="px-4 pb-5 text-sm text-[#5a6167]">Forecast unavailable</p>
      )}
    </section>
  );
}

function StatusMark({ live }: { live: boolean }) {
  return live ? (
    <span className="size-1.5 rounded-full bg-[#2faf62]" aria-hidden />
  ) : (
    <span className="size-1.5 rounded-full border border-[#c5c5c5]" aria-hidden />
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

function kahuluiTide(tide: TideObservation, now: number) {
  const href = tide.source.sourceUrl ?? `https://tidesandcurrents.noaa.gov/stationhome.html?id=${tide.stationId || "1615680"}`;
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
  return { href, summary, events, now };
}

function findSwell(snapshot: OceanConditionSnapshot, stationId: string): SwellObservation | null {
  if (snapshot.shoreObservations.north.buoyId === stationId) return snapshot.shoreObservations.north.swell;
  if (snapshot.shoreObservations.south.buoyId === stationId) return snapshot.shoreObservations.south.swell;
  if (snapshot.waimeaProxy.stationId === stationId) return snapshot.waimeaProxy.swell;
  const offshore = Object.values(snapshot.offshoreObservations).find((buoy) => buoy.stationId === stationId);
  return offshore?.swell ?? null;
}

function findWind(snapshot: OceanConditionSnapshot, wind: WindConfig): WindObservation | null {
  if (wind.kind === "coastal") {
    return snapshot.coastalWinds.find((item) => item.id === wind.id)?.observation ?? null;
  }
  return snapshot.harborWinds.find((item) => item.id === wind.id)?.observation ?? null;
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

function liveWind(wind: WindObservation | null, now: number): LiveWind | null {
  if (!wind || wind.speedKt === null || !isFreshObservation(wind.source, now)) return null;
  const age = ageMinutes(wind.source, now);
  if (age === null) return null;
  return {
    speedKt: wind.speedKt,
    gustKt: wind.gustKt,
    directionDeg: wind.directionDeg,
    directionCardinal: wind.directionCardinal,
    ageMinutes: age,
    href: wind.source.sourceUrl ?? null,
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

function pickMarineAlert(alerts: WeatherAlert[], now: number) {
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

function formatUntil(value: string) {
  const time = formatClock(value).replace(":00", "");
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: HAWAII_TZ,
  }).format(new Date(value));
  return `${time} ${day}`;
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
