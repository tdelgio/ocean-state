import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CloudRain,
  Compass,
  ExternalLink,
  Info,
  Navigation,
  Ship,
  Waves,
} from "lucide-react";

import { PreserveForecastScroll } from "@/components/ocean/preserve-forecast-scroll";
import { SwellArrow } from "@/components/ocean/swell-arrow";
import { TideChart } from "@/components/ocean/tide-chart";
import { RunSourcePopover } from "@/components/ocean/run-source-popover";
import {
  getChannelCurrentDetail,
  getCurrentSourceLabel,
  getForecastFallbackNote,
  getForecastMarineZoneLabel,
  getPauwelaProxyNote,
  getSourceDisplayName,
} from "@/lib/ocean/display-labels";
import { getHomeWindKind, isForecastWindSource, isLiveWindSource } from "@/lib/ocean/live-wind";
import {
  formatSwellTrend,
  parseHeightFeet,
  trendFromForecast,
  trendFromHistory,
  type SwellTrend,
} from "@/lib/ocean/swell-trend";
import type {
  ForecastRegionId,
  ForecastWindow,
  HarborWindObservation,
  MarineForecastDay,
  OceanConditionSnapshot,
  ShoreOceanObservations,
} from "@/lib/ocean";

type ObservationMode = "shores" | "channels" | "harbors";
type Activity = ObservationMode | "downwind" | "fishing";
type Zone = "windward" | "leeward" | "maalaea";
type Shore = "north" | "south" | "west";
type ForecastRegion = ForecastRegionId;
type Channel = "pailolo" | "kaiwi" | "alenuihaha" | "offshore-waters";
type InterIslandChannel = Exclude<Channel, "offshore-waters">;
type Harbor = "kahului-harbor" | "maalaea-harbor" | "lahaina-harbor";
type WindTone = "light" | "clean" | "medium" | "strong" | "wild";
type SurfSpot = NonNullable<OceanConditionSnapshot["surfOutlook"]>["spots"][number];
type SourceLike = {
  source: string;
  status: string;
  stationId?: string;
  sourceUrl?: string;
  freshnessMinutes?: number;
  observedAt?: string;
  fetchedAt?: string;
};

type VesselActivity = {
  vesselName: string;
  arrivalTime?: string | null;
  departureTime?: string | null;
  status: "arriving" | "departing" | "docked" | "scheduled";
  harborName: string;
};

const HAWAII_PORTCALL_URL = "https://hawaii.portcall.com/";

const forecastRegionTabs = [
  { id: "north", label: "North" },
  { id: "south", label: "South" },
  { id: "east", label: "East" },
  { id: "west", label: "West" },
] satisfies Array<{ id: ForecastRegion; label: string }>;

type ChannelConfig = {
  id: Channel;
  name: string;
  shortLabel: string;
  detail: string;
};

const channelConfigs: ChannelConfig[] = [
  { id: "pailolo", name: "Pailolo Channel", shortLabel: "Pailolo", detail: "Maui -> Molokai" },
  { id: "kaiwi", name: "Kaiwi Channel", shortLabel: "Kaiwi", detail: "Molokai -> Oahu" },
  { id: "alenuihaha", name: "Alenuihaha Channel", shortLabel: "Alenuihaha", detail: "Maui -> Big Island" },
  { id: "offshore-waters", name: "Offshore Waters", shortLabel: "Offshore Waters", detail: "Open-ocean validation" },
];

const interIslandChannelConfigs = channelConfigs.filter((channel) => channel.id !== "offshore-waters");

const harborTabs: Array<{ id: Harbor; label: string }> = [
  { id: "kahului-harbor", label: "Kahului" },
  { id: "maalaea-harbor", label: "Maalaea" },
  { id: "lahaina-harbor", label: "Lahaina" },
];

export function ActivityForecastPage({
  activity,
  selectedShore = "north",
  selectedChannel = "pailolo",
  selectedHarbor = "kahului-harbor",
  snapshot,
}: {
  activity: Activity;
  selectedShore?: Shore;
  selectedChannel?: Channel;
  selectedHarbor?: Harbor;
  snapshot: OceanConditionSnapshot;
}) {
  const mode = normalizeMode(activity);
  const shores: Shore[] = ["north", "south", "west"];
  const activeShore = getShoreConfig(selectedShore);
  const activeShoreOcean = getShoreOcean(snapshot, selectedShore);

  return (
    <div className={`mx-auto w-full space-y-6 ${mode === "harbors" || mode === "channels" ? "max-w-5xl" : "max-w-2xl"}`}>
      {mode === "shores" ? (
        <div className="flex w-full max-w-full items-center justify-evenly gap-1.5 overflow-x-auto py-2">
          {shores.map((shore) => (
            <ShoreChip
              key={shore}
              shore={shore}
              active={shore === selectedShore}
              href={`/shores?shore=${shore}`}
            />
          ))}
        </div>
      ) : null}
      <section className="ocean-card rounded-[1.5rem] border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {getModeKicker(mode, activeShore)}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-normal text-foreground">
              {getModeTitle(mode, activeShore)}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {getModeSubtitle(mode, activeShore)}
            </p>
          </div>
        </div>
        {mode === "shores" ? (
          <ShoresMode
            zoneWind={windObservationToDisplayWithFallback(activeShoreOcean.wind, getZoneWindFallback(activeShore.zone))}
            shoreOcean={activeShoreOcean}
            snapshot={snapshot}
          />
        ) : mode === "channels" ? (
          <ChannelsMode
            selectedChannel={selectedChannel}
            snapshot={snapshot}
          />
        ) : (
          <HarborsMode selectedHarbor={selectedHarbor} snapshot={snapshot} />
        )}
      </section>
    </div>
  );
}

export function HomeForecastOverview({
  snapshot,
  selectedShore = "north",
}: {
  snapshot: OceanConditionSnapshot;
  selectedShore?: Shore;
}) {
  const shores: Shore[] = ["north", "south", "west"];
  const shore = getShoreConfig(selectedShore);
  const shoreOcean = getShoreOcean(snapshot, selectedShore);
  const current = snapshot.shoreCurrents[selectedShore];
  const hasCurrent = current.speedKt !== null;
  const wind = windObservationToDisplayWithFallback(shoreOcean.wind, getZoneWindFallback(shore.zone));
  const liveRunPoints =
    selectedShore === "north"
      ? buildMalikoRunPoints(snapshot).filter((point) => isLiveWindSource(point.source))
      : [];
  const hasRunWind = liveRunPoints.length >= 2;
  const homeWindKind = getHomeWindKind(shoreOcean.wind);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7">
      <div className="flex w-full max-w-full items-center justify-evenly gap-1.5 overflow-x-auto py-2">
        {shores.map((item) => (
          <ShoreChip
            key={item}
            shore={item}
            active={item === selectedShore}
            href={`/home?shore=${item}`}
          />
        ))}
      </div>

      {hasRunWind ? (
        <RunWindCard points={liveRunPoints} />
      ) : null}

      <section className="space-y-4">
        <div className="grid gap-4">
          {!hasRunWind && homeWindKind === "live" ? <LiveWindCard wind={wind} source={shoreOcean.wind.source} /> : null}
          {!hasRunWind && homeWindKind === "forecast" ? <LiveWindCard wind={wind} source={shoreOcean.wind.source} forecast /> : null}
          {!hasRunWind && homeWindKind === "unavailable" ? (
            <p className="px-1 text-sm font-semibold text-muted-foreground dark:text-muted-foreground">Wind unavailable</p>
          ) : null}
          <LiveSeaInlineCard shoreOcean={shoreOcean} snapshot={snapshot} />
        </div>
        <div className="grid gap-4">
          <TideCard tide={snapshot.shoreTides[selectedShore]} />
          {hasCurrent ? <CurrentCard current={current} /> : null}
        </div>
      </section>
    </div>
  );
}

export function ExtendedForecastOverview({
  snapshot,
  selectedRegion = "north",
}: {
  snapshot: OceanConditionSnapshot;
  selectedRegion?: ForecastRegion;
}) {
  const forecastSource = getForecastSourceForRegion(snapshot, selectedRegion);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <PreserveForecastScroll />
      <section className="rounded-[1.15rem] bg-surface/58 p-2.5 shadow-card ring-1 ring-border/70 dark:bg-card/72 dark:ring-surface/10 sm:p-4">
        <div className="flex items-center justify-between gap-3 border-b border-border/75 px-0.5 pb-2.5 dark:border-surface/12">
          <h1 className="flex items-center gap-2 text-xl font-semibold uppercase leading-none tracking-[0.03em] text-foreground dark:text-foreground sm:text-2xl">
            <Waves className="size-4 text-accent sm:size-5" />
            Forecast
          </h1>
          <ForecastSourceIcon source={forecastSource} />
        </div>
        <div>
          <SegmentedTabs
            items={forecastRegionTabs.map((region) => ({
              ...region,
              href: `/forecast?region=${region.id}`,
            }))}
            activeId={selectedRegion}
            fullWidth
          />
        </div>
        <div className="mt-4">
          <ModelTimeline snapshot={snapshot} region={selectedRegion} />
        </div>
        <SurfReportSummary snapshot={snapshot} selectedRegion={selectedRegion} />
      </section>
    </div>
  );
}

function getForecastSourceForRegion(snapshot: OceanConditionSnapshot, region: ForecastRegion) {
  const regionConfig = getForecastRegionConfig(region);
  if (region === "south" || region === "west") {
    return getForecastTimelineSource(snapshot.shoreForecastWindows[region])
      ?? getForecastMarineSource(snapshot, regionConfig.zone);
  }
  return getForecastMarineSource(snapshot, regionConfig.zone)
    ?? getForecastTimelineSource(snapshot.shoreForecastWindows[region]);
}

function ForecastSourceIcon({
  source,
}: {
  source: SourceLike | null;
}) {
  return (
    <>
      {source?.sourceUrl ? (
        <a
          href={source.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="grid size-7 shrink-0 place-items-center text-muted-foreground transition hover:text-primary dark:text-muted-foreground dark:hover:text-primary"
          title={`Open forecast source: ${getSourceDisplayName(source)}`}
          aria-label={`Open forecast source: ${getSourceDisplayName(source)}`}
        >
          <Info className="size-5" />
        </a>
      ) : (
        <Info className="size-5 shrink-0 text-muted-foreground dark:text-muted-foreground" aria-hidden />
      )}
    </>
  );
}

function SurfReportSummary({
  snapshot,
  selectedRegion,
}: {
  snapshot: OceanConditionSnapshot;
  selectedRegion: ForecastRegion;
}) {
  const surfOutlook = snapshot.surfOutlook;
  const shore = surfOutlook?.shores[selectedRegion];
  const spots = buildSurfReportSpotList(surfOutlook?.spots ?? [], selectedRegion);
  const sourceUrl = surfOutlook?.source.sourceUrl;
  const sourceName = surfOutlook?.source.source ?? "surf forecast source";
  const briefing = formatFullSurfBriefing(surfOutlook?.briefing ?? null);
  const forecastRange = formatSurfForecastRange(surfOutlook?.issuedAt, surfOutlook?.validThrough);
  const reportText = briefing
    ?? shore?.summary
    ?? (spots.length ? `Local ${selectedRegion} Maui readings are shown below.` : null)
    ?? "Surf report temporarily unavailable. The source will be checked again on the next refresh.";

  return (
    <section className="ocean-card mt-3 rounded-[1.5rem] border border-border bg-card p-5 shadow-card dark:border-border dark:bg-card">
      <div className="flex items-center gap-2">
        <span className="relative grid h-9 w-11 shrink-0 place-items-center text-accent dark:text-accent">
          <SurfWaveIcon />
        </span>
        <span className="inline-flex rounded-full border border-forecast/50 bg-transparent px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-forecast">
          Surf report
        </span>
          {sourceUrl ? (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-auto grid size-7 shrink-0 place-items-center text-muted-foreground transition hover:text-primary dark:text-muted-foreground dark:hover:text-primary"
              title={`Open ${sourceName}`}
              aria-label={`Open ${sourceName}`}
            >
              <Info className="size-5" strokeWidth={2.2} />
            </a>
          ) : null}
      </div>
      {forecastRange ? (
        <p className="mt-3 text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground dark:text-muted-foreground">
          {forecastRange}
        </p>
      ) : null}
      {spots.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {spots.map((spot) => (
            <span key={spot.id} className="inline-flex items-center gap-1 rounded-full bg-surface/75 px-2.5 py-1 text-xs font-semibold text-muted-foreground ring-1 ring-border/70 dark:bg-surface/8 dark:text-muted-foreground dark:ring-surface/10">
              <Waves className="size-3" />
              {[spot.name, spot.surf].filter(Boolean).join(" ")}
            </span>
          ))}
        </div>
      ) : null}
      {spots.length && surfOutlook?.spotBriefing ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground dark:text-muted-foreground">
          {surfOutlook.spotBriefing}
        </p>
      ) : null}
      <p className={`${spots.length ? "mt-3" : forecastRange ? "mt-2" : "mt-3"} text-sm font-semibold leading-6 text-foreground dark:text-foreground`}>
        {reportText}
      </p>
    </section>
  );
}

function formatSurfForecastRange(issuedAt?: string | null, validThrough?: string | null) {
  if (!issuedAt || !validThrough) return null;
  const start = new Date(issuedAt);
  const end = new Date(validThrough);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return null;
  const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "Pacific/Honolulu" }).format(start);
  const startDay = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "Pacific/Honolulu" }).format(start);
  const endDay = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "Pacific/Honolulu" }).format(end);
  return `${month} ${startDay}–${endDay}`;
}

function SurfWaveIcon({ className = "h-8 w-10" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 40"
      fill="none"
      aria-hidden
    >
      <path
        d="M8 17.5c5.1 2.9 10.6-.9 14.7-7 4-6 11.8-7 16.3-3.1-5.9-.2-9.1 2.3-9.3 7.5-.1 5.1 4.3 8.2 9.6 5.4"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 26c3.7 3 7.4 3 11.1 0 3.7 3 7.4 3 11.1 0 3.7 3 7.4 3 11.1 0"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 33c3.7 3 7.4 3 11.1 0 3.7 3 7.4 3 11.1 0 3.7 3 7.4 3 11.1 0"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function buildSurfReportSpotList(
  spots: SurfSpot[],
  selectedRegion: ForecastRegion,
) {
  const regionSpots = spots.filter((spot) => spot.region === selectedRegion);
  const preferredNames: Partial<Record<ForecastRegion, string[]>> = {
    north: ["Hookipa", "Paia", "Kanaha", "Mejana"],
    south: ["Kihei", "Wailea", "Maalaea"],
    east: ["Hana"],
    west: ["Lahaina", "Upper West"],
  };
  const preferred = preferredNames[selectedRegion] ?? [];
  const ordered = [
    ...preferred.flatMap((name) =>
      regionSpots.filter((spot) => normalizeSpotName(spot.name).includes(normalizeSpotName(name))),
    ),
    ...regionSpots,
  ];
  return dedupeSurfSpots(ordered)
    .filter((spot) => spot.surf.trim().length > 0)
    .slice(0, 4);
}

function dedupeSurfSpots(spots: SurfSpot[]) {
  const seen = new Set<string>();
  return spots.filter((spot) => {
    const key = normalizeSpotName(spot.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeSpotName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function ShoresMode({
  zoneWind,
  shoreOcean,
  snapshot,
}: {
  zoneWind: WindDisplay;
  shoreOcean: ShoreOceanObservations;
  snapshot: OceanConditionSnapshot;
}) {
  const bumpEnergy = formatSeaEnergy(shoreOcean.bumpEnergy);
  const groundswell = formatSeaEnergy(shoreOcean.groundswell);
  const energyDirection = shoreOcean.bumpEnergy.directionCardinal ?? shoreOcean.swell.directionCardinal ?? "direction unavailable";
  const hasLiveWind = isLiveWindSource(shoreOcean.wind.source) && shoreOcean.wind.speedKt !== null;
  const liveRunPoints = buildRunWindPoints(shoreOcean.shoreId, shoreOcean, snapshot).filter((point) => isLiveWindSource(point.source));
  const liveDataItemCandidates: Array<LiveDataListItem | null> = [
    shoreOcean.bumpEnergy.heightFt !== null
      ? {
          icon: Waves,
          label: "Wind swell",
          tone: "swell",
          primary: bumpEnergy.height,
          secondary: `${bumpEnergy.period} · ${bumpEnergy.direction}`,
          source: shoreOcean.bumpEnergy.source,
        }
      : null,
    shoreOcean.groundswell.heightFt !== null
      ? {
          icon: Waves,
          label: "Ground swell",
          tone: "swell",
          primary: groundswell.height,
          secondary: `${groundswell.period} · ${groundswell.direction}`,
          source: shoreOcean.groundswell.source,
        }
      : null,
    hasLiveWind ? {
      icon: Navigation,
      label: "Swell Direction",
      tone: "swell",
      primary: getSwellAlignment(zoneWind, energyDirection),
      secondary: `${energyDirection} sea energy vs ${zoneWind.direction} wind`,
      source: shoreOcean.swell.source,
    } : null,
    {
      icon: Compass,
      label: "Current",
      tone: "current",
      primary: formatCurrent(snapshot),
      secondary: `${snapshot.current.trend} · ${getCurrentSourceLabel(snapshot.current.source)}`,
      source: snapshot.current.source,
    },
  ];
  const liveDataItems = liveDataItemCandidates.filter((item): item is LiveDataListItem => item !== null);

  return (
    <div className="mt-5 space-y-5">
      <div>
                  {liveRunPoints.length >= 2 ? (
                    <RunWindCard
                      points={liveRunPoints}
                    />
                  ) : null}
        {hasLiveWind ? <LiveWindBlock label="Wind now" wind={zoneWind} source={shoreOcean.wind.source} /> : null}
        <LiveDataList
          className="mt-4"
          items={liveDataItems}
        />
      </div>
    </div>
  );
}

function ChannelsMode({
  selectedChannel,
  snapshot,
}: {
  selectedChannel: Channel;
  snapshot: OceanConditionSnapshot;
}) {
  const channelTabBase = "inline-flex min-w-0 items-center justify-center rounded-[0.9rem] px-1 py-2 text-center text-[0.58rem] font-semibold uppercase leading-4 tracking-[0.06em] transition sm:px-4 sm:text-xs sm:tracking-[0.14em]";
  const channelTabActive = "bg-selected text-selected-foreground";
  const channelTabIdle = "text-foreground hover:bg-surface/80 hover:text-foreground dark:text-foreground dark:hover:bg-surface/8 dark:hover:text-foreground";

  return (
    <div className="mt-6 space-y-5">
      <div className="w-full pb-1">
        <div className="grid w-full grid-cols-4 items-stretch gap-0.5 rounded-2xl border border-border bg-card/78 p-0.5 shadow-card dark:border-surface/12 dark:bg-background sm:gap-1">
          {interIslandChannelConfigs.map((channel) => (
            <Link
              key={channel.id}
              href={`/channels?channel=${channel.id}`}
              prefetch={false}
              scroll={false}
              className={`${channelTabBase} ${channel.id === selectedChannel ? channelTabActive : channelTabIdle}`}
            >
              {channel.shortLabel}
            </Link>
          ))}
          <Link
            href="/channels?channel=offshore-waters"
            prefetch={false}
            scroll={false}
            className={`${channelTabBase} ${selectedChannel === "offshore-waters" ? channelTabActive : channelTabIdle}`}
          >
            Offshore
          </Link>
        </div>
      </div>
      {selectedChannel === "offshore-waters" ? (
        <OffshoreWatersSection snapshot={snapshot} />
      ) : (
        <ChannelWindsSection selectedChannel={selectedChannel} snapshot={snapshot} />
      )}
    </div>
  );
}

function HarborsMode({
  selectedHarbor,
  snapshot,
}: {
  selectedHarbor: Harbor;
  snapshot: OceanConditionSnapshot;
}) {
  const harborTabBase = "inline-flex min-w-0 items-center justify-center rounded-[0.9rem] px-1 py-2 text-center text-[0.58rem] font-semibold uppercase leading-4 tracking-[0.06em] transition sm:px-4 sm:text-xs sm:tracking-[0.14em]";
  const harborTabActive = "bg-selected text-selected-foreground";
  const harborTabIdle = "text-foreground hover:bg-surface/80 hover:text-foreground dark:text-foreground dark:hover:bg-surface/8 dark:hover:text-foreground";

  return (
    <div className="mt-6 space-y-5">
      <div className="w-full pb-1">
        <div className="grid w-full grid-cols-3 items-stretch gap-0.5 rounded-2xl border border-border bg-card/78 p-0.5 shadow-card dark:border-surface/12 dark:bg-background sm:gap-1">
          {harborTabs.map((harbor) => (
            <Link
              key={harbor.id}
              href={`/harbors?harbor=${harbor.id}`}
              prefetch={false}
              scroll={false}
              className={`${harborTabBase} ${harbor.id === selectedHarbor ? harborTabActive : harborTabIdle}`}
            >
              {harbor.label}
            </Link>
          ))}
        </div>
      </div>
      <HarborWindsSection selectedHarbor={selectedHarbor} harbors={snapshot.harborWinds} snapshot={snapshot} />
    </div>
  );
}

function ModelTimeline({
  snapshot,
  region,
}: {
  snapshot: OceanConditionSnapshot;
  region: ForecastRegion;
}) {
  const regionConfig = getForecastRegionConfig(region);
  const periods = snapshot.marineForecastDays[regionConfig.zone];

  return (
    <ForecastOutlook
      periods={periods}
      zoneLabel={getForecastMarineZoneLabel(regionConfig.zone)}
    />
  );
}

type OutlookWave = {
  label: string;
  heightFt: number;
  period: string;
  direction: string;
  trend: string | null;
};

type OutlookPeriod = {
  key: string;
  dayLabel: string;
  dayKey: string;
  dayStart: boolean;
  daySpan: number;
  part: string;
  windSpeed: string;
  windDirection: string;
  windKt: number | null;
  waves: OutlookWave[];
  silhouetteFt: number | null;
  rain: string | null;
};

function ForecastOutlook({ periods, zoneLabel }: { periods: MarineForecastDay[]; zoneLabel: string }) {
  const slots = buildOutlookPeriods(periods);
  if (!slots.length) {
    return <p className="px-1 text-sm font-semibold text-muted-foreground">Forecast unavailable</p>;
  }

  const maxWind = Math.max(...slots.map((slot) => slot.windKt ?? 0), 0);
  const dayGroups = slots.reduce<Array<{ label: string; span: number; tone: number }>>((groups, slot) => {
    if (slot.dayStart) groups.push({ label: slot.dayLabel, span: slot.daySpan, tone: groups.length });
    return groups;
  }, []);

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-foreground">5 day outlook</h2>
        <p className="text-xs text-muted-foreground">{zoneLabel}</p>
      </div>
      <div className="overflow-x-auto pb-1">
        <div
          className="relative grid w-max md:w-full"
          style={{ gridTemplateColumns: `3.4rem repeat(${slots.length}, minmax(5.4rem, 1fr))` }}
        >
          <div />
          {dayGroups.map((group, index) => (
            <div
              key={`${group.label}-${index}`}
              className={`px-1 pb-1 pt-2 text-center text-sm font-semibold text-foreground ${group.tone % 2 === 0 ? "rounded-t-xl bg-surface/70 dark:bg-surface/40" : ""}`}
              style={{ gridColumn: `span ${group.span}` }}
            >
              {group.label}
            </div>
          ))}
          <div />
          {slots.map((slot) => (
            <div key={`${slot.key}-part`} className="px-1 pb-2 text-center text-xs text-muted-foreground">
              {slot.part}
            </div>
          ))}

          <OutlookRowLabel label="Wind" />
          {slots.map((slot) => {
            const bar = slot.windKt !== null && maxWind > 0 ? Math.max(18, Math.round((slot.windKt / maxWind) * 100)) : 0;
            return (
              <div key={`${slot.key}-wind`} className="flex flex-col items-center px-1 pb-3 pt-2">
                <div className="flex h-11 w-7 items-end justify-center">
                  {bar > 0 ? <span className="w-full rounded-t-md bg-gradient-to-b from-primary/65 to-primary/10" style={{ height: `${bar}%` }} /> : null}
                </div>
                <p className="weather-data mt-2 text-center text-[0.95rem] leading-tight text-foreground">
                  {slot.windSpeed}
                  {slot.windKt !== null ? <span className="text-xs"> kt</span> : null}
                </p>
                {slot.windDirection !== "-" ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {isKnownCardinalDirection(slot.windDirection) ? (
                      <WindArrow degrees={cardinalToDegrees(slot.windDirection)} compact className="text-muted-foreground" />
                    ) : null}
                    {slot.windDirection}
                  </p>
                ) : null}
              </div>
            );
          })}

          <div className="relative col-span-full" style={{ gridColumn: "1 / -1" }}>
            <div className="pointer-events-none absolute inset-y-0 left-[3.4rem] right-0">
              <SwellSilhouette heights={slots.map((slot) => slot.silhouetteFt)} />
            </div>
            <div className="relative grid" style={{ gridTemplateColumns: `3.4rem repeat(${slots.length}, minmax(5.4rem, 1fr))` }}>
              <OutlookRowLabel label="Swell" />
              {slots.map((slot) => (
                <div key={`${slot.key}-swell`} className="relative z-10 flex flex-col items-center gap-2 px-1 pb-3 pt-2">
                  {slot.waves.length ? slot.waves.map((wave) => (
                    <div key={`${slot.key}-${wave.label}-${wave.direction}-${wave.period}`} className="flex flex-col items-center">
                      {slot.waves.length > 1 ? (
                        <p className="text-[0.52rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{wave.label}</p>
                      ) : null}
                      <p className="weather-data text-[1.7rem] leading-none text-primary">
                        {wave.heightFt}
                        <span className="ml-0.5 text-sm">ft</span>
                      </p>
                      <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        {isKnownCardinalDirection(wave.direction) ? (
                          <SwellArrow degrees={cardinalToDegrees(wave.direction)} size={13} thin className="text-muted-foreground" />
                        ) : null}
                        <span>{wave.direction}</span>
                        <span aria-hidden>·</span>
                        <span>{wave.period}</span>
                      </div>
                      {wave.trend ? <p className="mt-1 text-[0.68rem] font-semibold text-foreground">{wave.trend}</p> : <span className="mt-1 h-[1.05rem]" />}
                    </div>
                  )) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <OutlookRowLabel label="Rain" />
          {slots.map((slot) => (
            <p key={`${slot.key}-rain`} className="px-1.5 pb-3 pt-1 text-center text-[0.68rem] leading-4 text-muted-foreground">
              {slot.rain ?? ""}
            </p>
          ))}
        </div>
      </div>
      <p className="mt-2 px-1 text-right text-[0.68rem] text-muted-foreground md:hidden">Swipe to see more →</p>
      <p className="sr-only">
        {slots.map((slot) => `${slot.dayLabel} ${slot.part}: wind ${slot.windSpeed} ${slot.windDirection}, ${slot.waves.map((wave) => `${wave.label} ${wave.heightFt} ft ${wave.direction} ${wave.period}${wave.trend ? ` ${wave.trend}` : ""}`).join(", ")}${slot.rain ? `, ${slot.rain}` : ""}`).join(". ")}
      </p>
    </section>
  );
}

function OutlookRowLabel({ label }: { label: string }) {
  return (
    <div className="flex items-center px-1 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {label}
    </div>
  );
}

function SwellSilhouette({ heights }: { heights: Array<number | null> }) {
  const usable = heights.map((height, index) => ({ height, index })).filter((item): item is { height: number; index: number } => item.height !== null);
  if (usable.length < 2) return null;
  const width = 100;
  const height = 100;
  const max = Math.max(...usable.map((item) => item.height), 1);
  const points = heights.map((value, index) => {
    const x = ((index + 0.5) / heights.length) * width;
    const y = value === null ? height : 18 + (1 - value / max) * 52;
    return { x, y };
  });
  const line = points.map((point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const prev = points[index - 1];
    const mid = (prev.x + point.x) / 2;
    return `C ${mid} ${prev.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }).join(" ");
  const fill = `${line} L ${points.at(-1)?.x ?? width} ${height} L ${points[0]?.x ?? 0} ${height} Z`;

  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden>
      <path d={fill} className="fill-primary/20" />
      <path d={line} className="fill-none stroke-primary/40" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function buildOutlookPeriods(periods: MarineForecastDay[]): OutlookPeriod[] {
  const dated = periods.map((period) => ({
    period,
    date: getMarinePeriodDate(period.dayLabel, period.source.observedAt),
  }));
  const counts = new Map<string, number>();
  for (const item of dated) {
    const key = formatHawaiiDateKey(item.date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return dated.map(({ period, date }, index) => {
    const dayKey = formatHawaiiDateKey(date);
    const previous = dated[index - 1]?.period;
    const waves = (period.waveComponents ?? []).map((component) => {
      const previousMatch = previous?.waveComponents?.find((candidate) =>
        candidate.directionCardinal === component.directionCardinal && forecastComponentLabel(candidate.periodSec) === forecastComponentLabel(component.periodSec),
      ) ?? previous?.waveComponents?.find((candidate) => forecastComponentLabel(candidate.periodSec) === forecastComponentLabel(component.periodSec));
      const change = previousMatch ? classifyOutlookTrend(component.heightFt, previousMatch.heightFt) : null;
      return {
        label: forecastComponentLabel(component.periodSec),
        heightFt: component.heightFt,
        period: `${component.periodSec}s`,
        direction: component.directionCardinal ?? "—",
        trend: change,
      };
    });
    const windSpeed = formatOutlookWindSpeed(period.wind, period.summary);
    return {
      key: `${period.dayLabel}-${index}`,
      dayLabel: formatOutlookDayLabel(date),
      dayKey,
      dayStart: index === 0 || formatHawaiiDateKey(dated[index - 1].date) !== dayKey,
      daySpan: counts.get(dayKey) ?? 1,
      part: formatMarinePeriodLabel(period.dayLabel),
      windSpeed: windSpeed.label,
      windDirection: period.wind.directionCardinal ?? "-",
      windKt: windSpeed.kt,
      waves,
      silhouetteFt: waves.length ? Math.max(...waves.map((wave) => wave.heightFt)) : null,
      rain: period.rainSummary ? formatMarineRainCell(period.rainSummary).replace(/^-$/, "") || null : null,
    };
  });
}

function formatOutlookDayLabel(date: Date) {
  const todayKey = formatHawaiiDateKey(getHawaiiTodayDate());
  const dateKey = formatHawaiiDateKey(date);
  if (dateKey === todayKey) return "Today";
  const tomorrow = new Date(getHawaiiTodayDate().getTime() + 24 * 60 * 60 * 1000);
  if (dateKey === formatHawaiiDateKey(tomorrow)) return "Tomorrow";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "numeric",
    day: "numeric",
    timeZone: "Pacific/Honolulu",
  }).format(date);
}

function formatOutlookWindSpeed(wind: MarineForecastDay["wind"], summary?: string | null) {
  if (wind.speedRangeKt) {
    const low = Math.round(wind.speedRangeKt[0]);
    const high = Math.round(wind.speedRangeKt[1]);
    return { label: `${low}–${high}`, kt: high };
  }
  const upToMatch = summary?.match(/\bwinds?\s+(?:[a-z]+(?:\s+[a-z]+)?\s+)?to\s+(\d+(?:\.\d+)?)\s+knots?/i);
  if (upToMatch) {
    const kt = Math.round(Number.parseFloat(upToMatch[1]));
    return { label: `Up to ${kt}`, kt };
  }
  if (wind.speedKt !== null) {
    const kt = Math.round(wind.speedKt);
    return { label: `${kt}`, kt };
  }
  return { label: formatMarineWindSpeed(wind, summary), kt: null };
}

function classifyOutlookTrend(currentFt: number, previousFt: number) {
  const delta = currentFt - previousFt;
  const threshold = Math.max(0.5, Math.abs(previousFt) * 0.1);
  if (delta >= threshold) return "Rising";
  if (delta <= -threshold) return "Dropping";
  return "Holding";
}

type ForecastMatrixSlot = {
  key: string;
  day: string;
  isDayStart: boolean;
  dayTone: number;
  time: string;
  windDirection: string;
  windSpeed: string;
  gust: string;
  swellHeight: string;
  period: string;
  waveDirection: string;
  waves: Array<{ height: string; period: string; direction: string; label?: string }>;
  rain: string;
  tone: WindTone;
};

function ForecastMatrix({ slots }: { slots: ForecastMatrixSlot[] }) {
  const columns = `4rem repeat(${slots.length}, minmax(4.15rem, 1fr))`;
  const cellBase = "flex min-h-[2.75rem] flex-col items-center justify-center px-2 py-2 text-center";
  const hasGust = slots.some((slot) => slot.gust !== "-");
  return (
    <div className="overflow-x-auto pb-3">
      <div
        className="min-w-[48rem] overflow-hidden rounded-[0.95rem] bg-surface shadow-card ring-1 ring-border/65 dark:bg-surface dark:ring-surface/10"
        style={{ gridTemplateColumns: columns }}
      >
        <ForecastMatrixRow label="Period" columns={columns} labelClassName="bg-muted dark:bg-card">
          {slots.map((slot) => (
            <div
              key={`${slot.key}-period`}
              className={`${cellBase} min-h-[3.15rem] py-1.5 ${getDayBandClasses(slot)}`}
            >
              <p className="min-h-[0.75rem] text-[0.58rem] font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground dark:text-muted-foreground">
                {slot.isDayStart ? slot.day : " "}
              </p>
              <p className="weather-data mt-1 text-[0.78rem] leading-none text-foreground dark:text-foreground">
                {slot.time}
              </p>
            </div>
          ))}
        </ForecastMatrixRow>

        <ForecastMatrixRow label="Wind" columns={columns} icon={Navigation}>
          {slots.map((slot) => {
            const power = getForecastPowerClasses(slot.tone);
            const isWindMetric = slot.windSpeed !== "-" && /[0-9]/.test(slot.windSpeed);
            return (
              <div key={`${slot.key}-wind`} className={`${cellBase} ${slot.isDayStart ? "border-l border-border dark:border-surface/18" : "border-l border-border/50 dark:border-surface/6"}`}>
                <p className={`weather-data max-w-[5.2rem] whitespace-normal text-center text-xs leading-tight ${power.speedText}`}>
                  {isWindMetric ? `${slot.windSpeed} kt` : slot.windSpeed}
                </p>
                <div className="mt-1 flex items-center justify-center gap-1">
                  {isKnownCardinalDirection(slot.windDirection) ? (
                    <WindArrow degrees={cardinalToDegrees(slot.windDirection)} compact className="text-foreground dark:text-foreground" />
                  ) : null}
                  {slot.windDirection !== "-" ? (
                    <p className="weather-data text-xs leading-none text-foreground dark:text-foreground">{slot.windDirection}</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </ForecastMatrixRow>

        {hasGust ? (
          <ForecastMatrixRow label="Gust" columns={columns} icon={Compass}>
            {slots.map((slot) => (
              <div key={`${slot.key}-gust`} className={`${cellBase} ${slot.isDayStart ? "border-l border-border dark:border-surface/18" : "border-l border-border/60 dark:border-surface/6"}`}>
                <p className="weather-data text-xs leading-none text-wind-strong">{slot.gust} kt</p>
              </div>
            ))}
          </ForecastMatrixRow>
        ) : null}

        <ForecastMatrixRow label="Swell" columns={columns} icon={Waves}>
          {slots.map((slot) => {
            const waves = slot.waves.length ? slot.waves : slot.swellHeight !== "-" || slot.period !== "-" || slot.waveDirection !== "-"
              ? [{ height: slot.swellHeight, period: slot.period, direction: slot.waveDirection }]
              : [];
            return (
              <div key={`${slot.key}-swell`} className={`${cellBase} ${slot.isDayStart ? "border-l border-border dark:border-surface/18" : "border-l border-border/70 dark:border-surface/6"}`}>
                {waves.length ? (
                  <div className="flex flex-col items-center justify-center gap-2">
                    {waves.map((wave, index) => {
                      const hasWaveDirection = isKnownCardinalDirection(wave.direction);
                      const meta = [
                        wave.direction !== "-" ? wave.direction : "",
                        wave.period !== "-" ? wave.period : "",
                      ].filter(Boolean).join(" · ");
                      return (
                        <div key={`${slot.key}-wave-${index}`} className="flex flex-col items-center justify-center">
                          {wave.label ? (
                            <p className="mb-1 text-[0.52rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{wave.label}</p>
                          ) : null}
                          {wave.height !== "-" ? (
                            <p className={`weather-data text-xl leading-none ${getWaveHeightClass(wave.height)}`}>
                              {wave.height}
                              <span className="text-sm"> ft</span>
                            </p>
                          ) : null}
                          {meta || hasWaveDirection ? (
                            <div className="mt-1 flex items-center justify-center gap-1 text-muted-foreground dark:text-muted-foreground">
                              {hasWaveDirection ? (
                                <SwellArrow degrees={cardinalToDegrees(wave.direction)} size={13} thin className="text-muted-foreground dark:text-muted-foreground" />
                              ) : null}
                              {meta ? (
                                <span className="weather-data text-[0.68rem] leading-none">{meta}</span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <span className="weather-data text-xs text-muted-foreground dark:text-muted-foreground">—</span>
                )}
              </div>
            );
          })}
        </ForecastMatrixRow>

        <ForecastMatrixRow label="Rain" columns={columns} icon={CloudRain}>
          {slots.map((slot) => (
            <div key={`${slot.key}-rain`} className={`${cellBase} ${slot.isDayStart ? "border-l border-border dark:border-surface/18" : "border-l border-border/70 dark:border-surface/6"}`}>
              <p className="weather-data max-w-[5.5rem] whitespace-normal text-center text-[0.7rem] leading-[1.3] text-rain-forecast">
                {slot.rain}
              </p>
            </div>
          ))}
        </ForecastMatrixRow>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[0.62rem] font-semibold text-muted-foreground">
        <span>Swell height:</span>
        <span className="text-wave-small">&lt;3 ft</span>
        <span className="text-wave-moderate">3–6 ft</span>
        <span className="text-wave-solid">6–10 ft</span>
        <span className="text-wave-large">10–15 ft</span>
        <span className="text-wave-huge">15+ ft</span>
      </p>
    </div>
  );
}

function getDayBandClasses(slot: ForecastMatrixSlot) {
  const palette = [
    "bg-day-band-1",
    "bg-day-band-2",
    "bg-day-band-3",
    "bg-day-band-4",
  ];
  const tone = palette[slot.dayTone % palette.length] ?? palette[0];
  return `${tone} ${slot.isDayStart ? "border-l border-border dark:border-surface/18" : "border-l border-transparent"}`;
}

function ForecastMatrixRow({
  label,
  columns,
  children,
  labelClassName,
  icon: Icon,
}: {
  label: string;
  columns: string;
  children: ReactNode;
  labelClassName?: string;
  icon?: ElementType;
}) {
  return (
    <div className="grid" style={{ gridTemplateColumns: columns }}>
      <div className={`flex min-h-[2.5rem] items-center gap-1.5 px-2.5 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground dark:text-muted-foreground ${labelClassName ?? "bg-card dark:bg-card"}`}>
        {Icon ? <Icon className="size-3 shrink-0" /> : null}
        {label}
      </div>
      {children}
    </div>
  );
}

function buildForecastMatrixSlots(
  windows: ForecastWindow[],
  days: ReturnType<typeof buildFiveDayForecast>,
  snapshot: OceanConditionSnapshot,
  region: ForecastRegion,
): ForecastMatrixSlot[] {
  const regionConfig = getForecastRegionConfig(region);
  if ((region === "south" || region === "west") && hasUsableForecastWindows(windows)) {
    const localSlots = buildForecastDaypartSlots(windows, days);
    if (localSlots.length) return localSlots;
  }
  const marineSlots = buildMarineForecastPeriodSlots(
    snapshot.marineForecastDays[regionConfig.zone],
  );
  if (marineSlots.length) {
    return marineSlots;
  }

  const sampledWindows = buildForecastDaypartSlots(windows, days);

  if (sampledWindows.length) {
    return sampledWindows;
  }

  return days.slice(0, 4).map((day, index) => {
    const wind = parseWind(day.wind);
    const waves = forecastWaveCells(day.waveComponents, day.groundswell, day.bumpEnergy);
    const energy = waves[0] ?? null;
    return {
      key: day.day,
      day: index === 0 ? `TODAY ${getForecastDateLabel(day.day, index)}` : getForecastCardLabel(day.day, index),
      isDayStart: true,
      dayTone: index,
      time: "DAY",
      windDirection: wind.direction,
      windSpeed: stripKt(wind.speed),
      gust: wind.gust === "-" ? "-" : stripKt(wind.gust),
      swellHeight: energy?.height ?? "-",
      period: energy?.period ?? "-",
      waveDirection: energy?.direction ?? "-",
      waves,
      rain: day.rain,
      tone: getWindToneFromText(wind.speed, wind.gust),
    };
  });
}

function hasUsableForecastWindows(windows: ForecastWindow[]) {
  return windows.length > 0 && windows.some((window) => window.source.status !== "mock" && window.source.status !== "missing");
}

function formatLocalRainCell(shortForecast: string) {
  const normalized = shortForecast.trim().replace(/\s+/g, " ");
  if (!/\b(?:rain|showers?|thunderstorms?|drizzle)\b/i.test(normalized)) return "-";
  const rainOnly = normalized
    .replace(/\brain\s+showers?\b/gi, "showers")
    .replace(/\bchance of\b/gi, "chance")
    .trim();
  return rainOnly
    ? `${rainOnly.charAt(0).toUpperCase()}${rainOnly.slice(1)}`
    : "Showers";
}

function buildMarineForecastPeriodSlots(
  marineForecastDays: MarineForecastDay[],
): ForecastMatrixSlot[] {
  const datedPeriods = marineForecastDays.slice(0, 8).map((period) => ({
    period,
    date: getMarinePeriodDate(period.dayLabel, period.source.observedAt),
  }));
  const shownDayKeys = [...new Set(datedPeriods.map(({ date }) => formatHawaiiDateKey(date)))].slice(0, 4);
  const shownPeriods = datedPeriods.filter(({ date }) => shownDayKeys.includes(formatHawaiiDateKey(date)));
  const seenDayKeys = new Set<string>();

  return shownPeriods.map(({ period, date }, index) => {
    const dayKey = formatHawaiiDateKey(date);
    const isDayStart = !seenDayKeys.has(dayKey);
    seenDayKeys.add(dayKey);

    const windSpeed = formatMarineWindSpeed(period.wind, period.summary);
    const windDirection = period.wind.directionCardinal ?? "-";
    const waves = forecastWaveCells(
      period.waveComponents,
      formatMarineForecastEnergy(period.groundswell),
      formatMarineForecastEnergy(period.bumpEnergy),
    );
    const energy = waves[0] ?? null;
    return {
      key: `${period.dayLabel}-${index}`,
      day: formatMatrixDayLabel(date),
      isDayStart,
      dayTone: seenDayKeys.size - 1,
      time: formatMarinePeriodLabel(period.dayLabel),
      windDirection,
      windSpeed,
      gust: period.wind.gustKt !== null ? `${Math.round(period.wind.gustKt)}` : "-",
      swellHeight: energy?.height ?? "-",
      period: energy?.period ?? "-",
      waveDirection: energy?.direction ?? "-",
      waves,
      rain: formatMarineRainCell(period.rainSummary),
      tone: getWindToneFromText(
        `${windSpeed} kt`,
        period.wind.gustKt !== null ? `${period.wind.gustKt} kt` : undefined,
      ),
    };
  });
}

function formatMarineWindSpeed(wind: MarineForecastDay["wind"], summary?: string | null) {
  if (wind.speedRangeKt) return `${Math.round(wind.speedRangeKt[0])}-${Math.round(wind.speedRangeKt[1])}`;
  const upToMatch = summary?.match(/\bwinds?\s+(?:[a-z]+(?:\s+[a-z]+)?\s+)?to\s+(\d+(?:\.\d+)?)\s+knots?/i);
  if (upToMatch) return `to ${Math.round(Number.parseFloat(upToMatch[1]))}`;
  if (wind.speedKt !== null) return `${Math.round(wind.speedKt)}`;
  const normalized = summary?.toLowerCase() ?? "";
  if (normalized.includes("hurricane conditions possible")) return "Hurricane period · no wind value";
  if (normalized.includes("tropical storm conditions possible")) return "Storm period · no wind value";
  return "No wind value";
}

function formatMarineRainCell(summary: string | null) {
  if (!summary) return "-";
  const normalized = summary.trim().replace(/\s+/g, " ");
  return normalized
    ? `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}`
    : "-";
}

function formatMarinePeriodLabel(label: string) {
  const normalized = label.trim().replace(/\s+/g, " ").toUpperCase();
  if (normalized === "TODAY") return "Day";
  if (normalized === "TONIGHT") return "Tonight";
  if (normalized.includes("NIGHT")) return "Night";
  return "Day";
}

function getMarinePeriodDate(label: string, issuedAt?: string) {
  const normalized = label.trim().replace(/\s+/g, " ").toUpperCase();
  const issuedDate = issuedAt ? getHawaiiDateFromInstant(issuedAt) : getHawaiiTodayDate();
  if (normalized === "TODAY" || normalized === "TONIGHT") return issuedDate;
  return getMarineForecastDate(getWeekdayToken(normalized), 0, issuedDate);
}

function getForecastEnergyForRows(
  groundswell: ReturnType<typeof formatMarineForecastEnergy>,
  observedGroundswell: ReturnType<typeof formatSeaEnergy> | null,
  windSwell: ReturnType<typeof formatMarineForecastEnergy>,
) {
  const energy = observedGroundswell ?? (groundswell.height !== "No data" ? groundswell : windSwell);
  if (energy.height === "No data") return null;
  const metaParts = energy.meta.split("·").map((part) => part.trim()).filter(Boolean);
  return {
    height: stripFeet(energy.height),
    period: metaParts[0] ?? "-",
    direction: getCardinalDirectionFromMeta(metaParts.slice(1).join(" · ")) ?? "-",
  };
}

function forecastWaveCells(
  components: MarineForecastDay["waveComponents"],
  groundswell: ReturnType<typeof formatMarineForecastEnergy>,
  windSwell: ReturnType<typeof formatMarineForecastEnergy>,
) {
  if (components?.length) {
    return components.map((component) => ({
      height: `${component.heightFt}`,
      period: `${component.periodSec}s`,
      direction: component.directionCardinal ?? "-",
      label: forecastComponentLabel(component.periodSec),
    }));
  }
  return [
    { energy: groundswell, label: "Ground swell" },
    { energy: windSwell, label: "Wind swell" },
  ].flatMap(({ energy, label }) => {
    const cell = getForecastEnergyForRows(energy, null, energy);
    return cell ? [{ ...cell, label }] : [];
  });
}

function forecastComponentLabel(periodSec: number) {
  return periodSec >= 10 ? "Ground swell" : "Wind swell";
}

function buildForecastDaypartSlots(
  windows: ForecastWindow[],
  days: ReturnType<typeof buildFiveDayForecast>,
) {
  const dayparts = [
    { label: "Day", targetHour: 12 },
    { label: "Night", targetHour: 21 },
  ] as const;
  const grouped = new Map<string, ForecastWindow[]>();
  for (const window of windows) {
    const key = formatHawaiiDateKey(new Date(window.startTime));
    grouped.set(key, [...(grouped.get(key) ?? []), window]);
  }

  return days.slice(0, 4).flatMap((day, dayIndex) => {
    const weekday = getWeekdayToken(day.day.trim().replace(/\s+/g, " ").toUpperCase());
    const date = getMarineForecastDate(weekday, dayIndex);
    const dayKey = formatHawaiiDateKey(date);
    const dayWindows = grouped.get(dayKey) ?? [];
    const sorted = [...dayWindows].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    const waves = forecastWaveCells(day.waveComponents, day.groundswell, day.bumpEnergy);
    const energy = waves[0] ?? null;
    const parsedWind = parseWind(day.wind);
    const fallbackWindSpeed = stripKt(parsedWind.speed);
    const fallbackGust = parsedWind.gust === "-" ? "-" : stripKt(parsedWind.gust);
    const fallbackDirection = parsedWind.direction;

    if (sorted.length) {
      const picked = new Set<string>();
      return dayparts.flatMap(({ label, targetHour }) => {
        const candidate = sorted
          .filter((window) => !picked.has(window.startTime))
          .map((window) => ({
            window,
            distance: Math.abs(getHawaiiHour(new Date(window.startTime)) - targetHour),
          }))
          .sort((a, b) => a.distance - b.distance)[0]?.window;
        if (!candidate) return [];
        picked.add(candidate.startTime);
        const candidateDate = new Date(candidate.startTime);
        const windSpeed = candidate.windSpeedKt !== null ? `${Math.round(candidate.windSpeedKt)}` : fallbackWindSpeed;
        const gust = candidate.windGustKt !== null ? `${Math.round(candidate.windGustKt)}` : fallbackGust;
        const windDirection = candidate.windDirectionCardinal ?? fallbackDirection;
        return [{
          key: candidate.startTime,
          day: formatMatrixDayLabel(candidateDate),
          isDayStart: false,
          time: label,
          windDirection,
          windSpeed,
          gust,
          swellHeight: energy?.height ?? "-",
          period: energy?.period ?? "-",
          waveDirection: energy?.direction ?? "-",
          waves,
          rain: formatLocalRainCell(candidate.shortForecast),
          tone: getWindToneFromText(`${windSpeed} kt`, gust !== "-" ? `${gust} kt` : undefined),
        }];
      }).map((slot, index) => ({ ...slot, isDayStart: index === 0, dayTone: dayIndex }));
    }

    return dayparts.map(({ label }) => ({
      key: `${dayKey}-${label.toLowerCase()}`,
      day: formatMatrixDayLabel(date),
      isDayStart: false,
      dayTone: dayIndex,
      time: label,
      windDirection: fallbackDirection,
      windSpeed: fallbackWindSpeed,
      gust: fallbackGust,
      swellHeight: energy?.height ?? "-",
      period: energy?.period ?? "-",
      waveDirection: energy?.direction ?? "-",
      waves,
      rain: day.rain,
      tone: getWindToneFromText(parsedWind.speed, parsedWind.gust),
    })).map((slot, index) => ({ ...slot, isDayStart: index === 0 }));
  });
}

function getForecastTimelineSource(
  windows: ForecastWindow[],
): SourceLike | null {
  return windows.find((window) => window.source.sourceUrl)?.source
    ?? windows[0]?.source
    ?? null;
}

function getForecastMarineSource(
  snapshot: OceanConditionSnapshot,
  zone: Zone,
): SourceLike | null {
  return snapshot.marineForecastDays[zone].find((day) => day.source.sourceUrl)?.source
    ?? snapshot.marineForecastDays[zone][0]?.source
    ?? null;
}

function ForecastZoneSourceChip({ source, label }: { source: SourceLike | null; label: string }) {
  const className = "rounded-full bg-surface/65 px-2 py-0.5 text-[0.52rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground ring-1 ring-border/70 transition hover:text-primary dark:bg-surface/8 dark:text-muted-foreground dark:ring-surface/10 dark:hover:text-primary";
  return source?.sourceUrl ? (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className={className} title={`Open source: ${getSourceDisplayName(source)}`}>
      {label}
    </a>
  ) : (
    <span className={className}>{label}</span>
  );
}

function formatMatrixDayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(date).replace(",", "").toUpperCase();
}

function getHawaiiHour(date: Date) {
  const hour = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Pacific/Honolulu",
  }).format(date);
  return Number(hour === "24" ? "0" : hour);
}

function formatHawaiiDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function stripKt(value: string) {
  return value.replace(/\s*kt\b/i, "").trim();
}

function stripFeet(value: string) {
  return value.replace(/\s*ft\b/i, "").trim();
}

function getForecastPowerClasses(tone: WindTone) {
  const classes = {
    light: {
      label: "light",
      background: "bg-wind-light-wash",
      speedText: "text-wind-light",
      badge: "bg-wind-light-wash text-wind-light ring-1 ring-wind-light/30",
    },
    clean: {
      label: "clean",
      background: "bg-wind-clean-wash",
      speedText: "text-wind-clean",
      badge: "bg-wind-clean-wash text-wind-clean ring-1 ring-wind-clean/30",
    },
    medium: {
      label: "active",
      background: "bg-wind-medium-wash",
      speedText: "text-wind-medium",
      badge: "bg-wind-medium-wash text-wind-medium ring-1 ring-wind-medium/30",
    },
    strong: {
      label: "strong",
      background: "bg-wind-strong-wash",
      speedText: "text-wind-strong",
      badge: "bg-wind-strong-wash text-wind-strong ring-1 ring-wind-strong/30",
    },
    wild: {
      label: "wild",
      background: "bg-wind-wild-wash",
      speedText: "text-wind-wild",
      badge: "bg-wind-wild-wash text-wind-wild ring-1 ring-wind-wild/30",
    },
  } satisfies Record<WindTone, { label: string; background: string; speedText: string; badge: string }>;
  return classes[tone];
}

type LiveDataListItem = {
  icon: ElementType;
  label: string;
  tone: "wind" | "swell" | "tide" | "current" | "rain" | "alert";
  primary: string;
  secondary: string;
  meta?: string;
  source?: SourceLike;
};

function LiveDataList({
  items,
  className,
}: {
  items: LiveDataListItem[];
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-[1.35rem] border border-primary/14 bg-surface shadow-card dark:border-surface/12 dark:bg-card ${className ?? ""}`}>
      {items.map((item) => (
        <LiveDataRow key={`${item.label}-${item.primary}`} item={item} />
      ))}
    </div>
  );
}

function LiveDataRow({ item }: { item: LiveDataListItem }) {
  const Icon = item.icon;
  const toneClasses = {
    wind: "bg-card text-foreground",
    swell: "bg-muted text-foreground",
    tide: "bg-muted text-foreground",
    current: "bg-muted text-foreground",
    rain: "bg-card text-foreground",
    alert: "bg-alert-wash text-foreground",
  };

  return (
    <div className={`border-b border-primary/10 px-4 py-4 last:border-b-0 ${toneClasses[item.tone]}`}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <Icon className="size-5 shrink-0 opacity-80" />
          <div className="min-w-0">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] opacity-70">
              {item.label}
            </p>
            <div className="mt-1 flex flex-col items-start gap-1">
              <p className="weather-data text-3xl leading-none text-destructive">{item.primary}</p>
              <p className="text-sm font-semibold opacity-80">{item.secondary}</p>
              {item.meta ? (
                <p className="weather-data rounded-full border border-forecast/20 bg-forecast/15 px-2 py-0.5 text-xs uppercase tracking-[0.08em] text-forecast dark:border-alert/45 dark:bg-alert-wash dark:text-alert-foreground">
                  {item.meta}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {item.source ? <SourceFreshnessBadge source={item.source} compact /> : null}
      </div>
    </div>
  );
}

function SegmentedTabs({
  items,
  activeId,
  fullWidth = false,
}: {
  items: Array<{ id: string; label: string; href: string }>;
  activeId: string;
  fullWidth?: boolean;
}) {
  if (fullWidth) {
    return (
      <div className="flex w-full max-w-full overflow-x-auto border-b border-border dark:border-surface/12">
        {items.map((item, index) => (
          <Link
            key={item.id}
            href={item.href}
            prefetch={false}
            scroll={false}
            data-preserve-forecast-scroll
            className={`relative min-w-0 flex-1 px-2 py-3 text-center text-[0.68rem] font-semibold uppercase tracking-[0.12em] transition sm:text-xs sm:tracking-[0.16em] ${
              item.id === activeId
                ? "text-foreground dark:text-foreground"
                : "text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground"
            } ${index > 0 ? "before:absolute before:left-0 before:top-1/2 before:h-4 before:w-px before:-translate-y-1/2 before:bg-border before:content-[''] dark:before:bg-surface/12" : ""}`}
          >
            {item.label}
            {item.id === activeId ? (
              <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent dark:bg-accent" />
            ) : null}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="inline-flex w-fit max-w-full gap-0 overflow-x-auto rounded-2xl border border-border bg-card/78 p-0.5 shadow-card dark:border-surface/12 dark:bg-background">
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          prefetch={false}
          scroll={false}
          data-preserve-forecast-scroll
          className={`shrink-0 rounded-[0.9rem] px-2.5 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] transition sm:px-4 sm:text-xs sm:tracking-[0.14em] ${
            item.id === activeId
              ? "bg-selected text-selected-foreground"
              : "text-foreground hover:bg-surface/80 hover:text-foreground dark:text-foreground dark:hover:bg-surface/8 dark:hover:text-foreground"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

type RunWindPoint = {
  label: string;
  wind: WindDisplay;
  source: SourceLike;
};

function RunWindCard({ points }: { points: RunWindPoint[] }) {
  return (
    <section className="ocean-card mb-4 max-w-full rounded-[1.35rem] border p-3 shadow-card">
      <div className="px-1 py-2">
        <ObservationCardHeader icon={Navigation} label="Wind" tone="wind" />
      </div>
      <div className="flex flex-col gap-2.5">
        {points.map((point) => {
          const tone = getRunWindClasses(getWindToneFromText(point.wind.speed));
          const hasDirection = hasUsableWindDirection(point.wind.direction);
          return (
            <div
              key={point.label}
              className="ocean-panel grid min-w-0 items-center gap-3 border px-4 py-4"
              style={{ gridTemplateColumns: "minmax(0, 1fr) 2rem minmax(0, 1fr)" }}
            >
              <div className="min-w-0">
                <p className="text-[0.74rem] font-semibold uppercase leading-none tracking-[0.09em] text-muted-foreground dark:text-muted-foreground">{point.label}</p>
                <div className="mt-px">
                  <RunSourceAgeLink source={point.source} />
                </div>
              </div>
              <div className="grid place-items-center">
                {hasDirection ? <WindArrow degrees={point.wind.degrees} className="text-foreground" /> : <span className="size-8" aria-hidden />}
              </div>
              <div className="min-w-0 text-left">
                  <div className="flex flex-wrap items-baseline justify-start gap-x-2 gap-y-1">
                    <p className="weather-data whitespace-nowrap text-2xl leading-none text-foreground dark:text-foreground">{hasDirection ? point.wind.direction : "No dir"}</p>
                    <p className={`weather-data whitespace-nowrap text-xl leading-none tracking-[0.04em] ${tone.speedText}`}>{point.wind.speed}</p>
                  </div>
                  {point.wind.gust !== "-" ? <p className="weather-data mt-1.5 whitespace-nowrap text-xs leading-none text-muted-foreground dark:text-muted-foreground">gust {point.wind.gust}</p> : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function getRunWindClasses(tone: WindTone) {
  const classes = {
    light: { speedText: "text-wind-light" },
    clean: { speedText: "text-wind-clean" },
    medium: { speedText: "text-wind-medium" },
    strong: { speedText: "text-wind-strong" },
    wild: { speedText: "text-wind-wild" },
  } satisfies Record<WindTone, { speedText: string }>;
  return classes[tone];
}

function RunSourceAgeLink({ source }: { source: SourceLike }) {
  const ageMinutes = getSourceAgeMinutes(source);
  const label = ageMinutes !== null ? `${ageMinutes} min ago` : source.observedAt ? formatTime(source.observedAt) : "source";
  const className = "text-[0.56rem] font-medium leading-none text-primary underline decoration-primary/25 underline-offset-2 transition hover:decoration-current dark:text-accent";
  return source.sourceUrl ? (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className={className} title={`Open source: ${getSourceDisplayName(source)}`}>
      {label}
    </a>
  ) : (
    <span className="text-[0.56rem] font-medium leading-none text-muted-foreground dark:text-muted-foreground">{label}</span>
  );
}

function RunSourceDisclosure({ source }: { source: SourceLike }) {
  const ageMinutes = getSourceAgeMinutes(source);
  const updated = ageMinutes !== null ? `${ageMinutes} min ago` : source.observedAt ? formatTime(source.observedAt) : "update unavailable";
  return <RunSourcePopover sourceName={getSourceDisplayName(source)} updated={updated} sourceType={source.source} sourceUrl={source.sourceUrl} />;
}

function ChannelWindsSection({
  selectedChannel,
  snapshot,
}: {
  selectedChannel: InterIslandChannel;
  snapshot: OceanConditionSnapshot;
}) {
  const channel = getChannelConfig(selectedChannel);
  const forecast = snapshot.channelForecasts[selectedChannel];
  const current = snapshot.channelCurrents[selectedChannel];
  const wind = windObservationToDisplay(forecast.wind);

  return (
    <section className="space-y-5">
      <ChannelWindCard
        name={channel.name}
        detail={channel.detail}
        wind={wind}
        source={forecast.wind.source}
        seas={forecast.seas}
        waveComponents={forecast.waveComponents ?? []}
        waveSource={forecast.wind.source}
        rainSummary={forecast.rainSummary}
        current={current}
      />
      <ChannelForecastTimeline days={forecast.forecastDays} />
    </section>
  );
}

function OffshoreWatersSection({ snapshot }: { snapshot: OceanConditionSnapshot }) {
  const stations = [
    snapshot.offshoreObservations["northern-hawaii"],
    snapshot.offshoreObservations["open-ocean-nw"],
    snapshot.offshoreObservations["southeast-hawaii"],
    snapshot.offshoreObservations["southwest-hawaii"],
  ].filter(hasUsefulOffshoreData);
  return (
    <section className="space-y-3">
      <div>
        <p className="text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Offshore Waters</p>
        <h3 className="mt-1 text-xl font-semibold text-foreground">Open-ocean validation</h3>
      </div>
      <OffshoreWatersTable stations={stations} />
    </section>
  );
}

function OffshoreWatersTable({
  stations,
}: {
  stations: Array<OceanConditionSnapshot["offshoreObservations"][keyof OceanConditionSnapshot["offshoreObservations"]]>;
}) {
  return (
    <div className="overflow-hidden rounded-[1.5rem] bg-card px-3 pb-1.5 pt-4 shadow-card dark:bg-card">
      <table className="w-full table-fixed border-collapse text-center">
        <colgroup>
          <col className="w-1/3" />
          <col className="w-1/3" />
          <col className="w-1/3" />
        </colgroup>
        <thead>
          <tr className="border-b border-border">
            <th className="px-1 pb-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.07em] text-muted-foreground">Area</th>
            <th className="px-1 pb-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.07em] text-primary">Waves</th>
            <th className="px-1 pb-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.07em] text-muted-foreground">Wind</th>
          </tr>
        </thead>
        <tbody>
          {stations.map((buoy) => {
            const swell = getOffshoreSwellMetric(buoy, null, false);
            const swellDisplay = getOffshoreSwellDisplay(buoy, swell);
            const wind = windObservationToDisplay(buoy.wind);
            const windTone = getForecastPowerClasses(getWindToneFromText(wind.speed, wind.gust));
            const windDegrees = buoy.wind.directionDeg ?? (wind.direction !== "-" ? cardinalToDegrees(wind.direction) : null);
            const rowSource = getOlderOffshoreSource(swell?.source ?? buoy.swell.source, buoy.wind.source);
            return (
              <tr key={buoy.id} className="border-b border-border/70 last:border-b-0">
                <th className="px-1 py-3 align-middle font-normal">
                  <span className="weather-data block text-[1.45rem] leading-none text-foreground">{getOffshoreDisplayName(buoy.id)}</span>
                  <OffshoreObservationTimeLink source={rowSource} />
                </th>
                <td className="px-1 py-3 align-middle">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{swell?.label ?? "Waves"}</p>
                  <p className={`weather-data text-[1.85rem] leading-none ${getWaveHeightClass(swell?.value)}`}>{swell?.value ?? "—"}</p>
                  {swellDisplay?.direction ? (
                    <div className="mt-1.5 flex items-center justify-center gap-1 text-sm leading-5 text-foreground">
                      {swellDisplay.degrees !== null ? (
                        <SwellArrow degrees={swellDisplay.degrees} size={15} className="text-foreground" />
                      ) : null}
                      <span className="weather-data">{swellDisplay.direction}</span>
                    </div>
                  ) : null}
                  <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
                    {swellDisplay?.period !== null && swellDisplay?.period !== undefined ? (
                      <>
                        <span className="weather-data text-foreground">{swellDisplay.period}s</span> period
                      </>
                    ) : (
                      "No period data"
                    )}
                  </p>
                  {buoy.groundswell.heightFt !== null && buoy.bumpEnergy.heightFt !== null ? (
                    <p className="mt-1 text-[0.68rem] leading-4 text-muted-foreground">
                      Wind swell {formatSeaEnergy(buoy.bumpEnergy).height}
                      {buoy.bumpEnergy.directionCardinal ? ` · ${buoy.bumpEnergy.directionCardinal}` : ""}
                      {buoy.bumpEnergy.periodSec !== null ? ` · ${buoy.bumpEnergy.periodSec}s` : ""}
                    </p>
                  ) : null}
                </td>
                <td className="px-1 py-3 align-middle">
                  <p className={`weather-data text-[1.85rem] leading-none ${windTone.speedText}`}>{wind.speed}</p>
                  {wind.direction !== "-" ? (
                    <div className="mt-1.5 flex items-center justify-center gap-1 text-sm leading-5 text-foreground">
                      {windDegrees !== null ? <WindArrow degrees={windDegrees} mini className="text-foreground" /> : null}
                      <span className="weather-data">{wind.direction}</span>
                    </div>
                  ) : null}
                  <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
                    Gust {wind.gust === "-" ? "—" : wind.gust}
                  </p>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function getOlderOffshoreSource(swellSource: SourceLike, windSource: SourceLike) {
  const swellAge = swellSource.freshnessMinutes;
  const windAge = windSource.freshnessMinutes;
  if (swellAge === undefined) return windSource;
  if (windAge === undefined) return swellSource;
  return swellAge >= windAge ? swellSource : windSource;
}

function getOffshoreSwellDisplay(
  buoy: OceanConditionSnapshot["offshoreObservations"][keyof OceanConditionSnapshot["offshoreObservations"]],
  swell: ReturnType<typeof getOffshoreSwellMetric>,
) {
  if (!swell) return null;
  if (buoy.groundswell.heightFt !== null) {
    return {
      direction: buoy.groundswell.directionCardinal,
      degrees: buoy.groundswell.directionDeg,
      period: buoy.groundswell.periodSec,
    };
  }
  if (buoy.swell.heightFt !== null) {
    const mixed = buoy.swell.mixedDirectionCardinals?.join(" / ");
    return {
      direction: mixed ? `Mixed ${mixed}` : buoy.swell.directionCardinal,
      degrees: mixed ? null : buoy.swell.directionDeg,
      period: buoy.swell.dominantPeriodSec,
    };
  }
  return null;
}

function OffshoreObservationTimeLink({ source }: { source: SourceLike }) {
  const ageMinutes = source.freshnessMinutes;
  const observedAt = ageMinutes !== undefined ? `${ageMinutes} min ago` : "—";
  const className = "mt-1 block text-[0.66rem] leading-none text-muted-foreground";
  return source.sourceUrl ? (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className={className} title={`Open official source: ${getSourceDisplayName(source)}`}>
      {observedAt}
    </a>
  ) : (
    <span className={className}>{observedAt}</span>
  );
}

function getOffshoreSwellMetric(
  buoy: OceanConditionSnapshot["offshoreObservations"][keyof OceanConditionSnapshot["offshoreObservations"]],
  forecastToday: MarineForecastDay | null,
  useForecastFallback: boolean,
) {
  if (useForecastFallback && forecastToday?.groundswell.heightFt !== null && forecastToday?.groundswell.heightFt !== undefined) {
    const groundswell = formatMarineForecastEnergy(forecastToday.groundswell);
    return {
      label: "Ground swell",
      value: groundswell.height,
      detail: groundswell.meta,
      source: forecastToday.source,
    };
  }

  if (buoy.groundswell.heightFt !== null) {
    const groundswell = formatSeaEnergy(buoy.groundswell);
    return {
      label: "Ground swell",
      value: groundswell.height,
      detail: groundswell.meta,
      source: buoy.groundswell.source,
    };
  }

  if (buoy.swell.heightFt !== null) {
    const direction = buoy.swell.mixedDirectionCardinals
      ? `Mixed ${buoy.swell.mixedDirectionCardinals.join(" / ")}`
      : formatSwellDirection(buoy.swell.directionCardinal, buoy.swell.directionDeg);
    return {
      label: "Total seas",
      value: formatFeet(buoy.swell.heightFt),
      detail: `${buoy.swell.dominantPeriodSec !== null ? `${buoy.swell.dominantPeriodSec}s` : "period unavailable"} · ${direction}`,
      source: buoy.swell.source,
    };
  }

  return null;
}

function hasUsefulOffshoreData(buoy: OceanConditionSnapshot["offshoreObservations"][keyof OceanConditionSnapshot["offshoreObservations"]]) {
  return buoy.id === "lanai-offshore" || buoy.groundswell.heightFt !== null || buoy.swell.heightFt !== null || (buoy.wind.speedKt !== null && buoy.wind.source.status === "live");
}

function getTodayMarineForecast(days: MarineForecastDay[]) {
  return days.find((day, index) => {
    const weekday = getWeekdayToken(day.dayLabel.trim().replace(/\s+/g, " ").toUpperCase());
    return formatHawaiiDateKey(getMarineForecastDate(weekday, index)) === formatHawaiiDateKey(getHawaiiTodayDate());
  }) ?? days[0] ?? null;
}

function getOffshoreDisplayName(id: OceanConditionSnapshot["offshoreObservations"][keyof OceanConditionSnapshot["offshoreObservations"]]["id"]) {
  const names = {
    "open-ocean-nw": "NW",
    "northern-hawaii": "N",
    "southeast-hawaii": "SE",
    "southwest-hawaii": "SW",
    "lanai-offshore": "LA",
  };
  return names[id];
}

function ChannelWindCard({
  name,
  detail,
  wind,
  source,
  seas,
  waveComponents,
  waveSource,
  rainSummary,
  current,
}: {
  name: string;
  detail: string;
  wind: WindDisplay;
  source: SourceLike;
  seas: string | null;
  waveComponents: Array<MarineForecastDay["bumpEnergy"] & { heightFt: number; periodSec: number }>;
  waveSource: SourceLike;
  rainSummary: string | null;
  current: OceanConditionSnapshot["current"];
}) {
  const seasLabel = seas?.replace(/\bfeet?\b/gi, "ft") ?? null;
  const waves: ConditionWave[] = [
    ...(seasLabel ? [{ label: "Total seas", height: seasLabel, direction: null, degrees: null, period: null, source: waveSource }] : []),
    ...waveComponents.map((component) => ({
      label: forecastComponentLabel(component.periodSec),
      height: `${component.heightFt} ft`,
      direction: component.directionCardinal,
      degrees: swellArrowDegrees(component.directionCardinal),
      period: `${component.periodSec}s`,
      source: waveSource,
    })),
  ];
  const rainText = rainSummary?.trim() || null;

  return (
    <ConditionBoard
      title={getChannelShortName(name)}
      side={detail}
      wind={wind}
      windSource={source}
      waves={waves}
      summary={[
        {
          label: "Current",
          value: current.speedKt !== null ? `${current.speedKt} kt${current.directionCardinal ? ` · ${current.directionCardinal}` : ""}` : "No model",
          detail: current.speedKt !== null ? getChannelCurrentDetail(true, current.trend !== "unknown" ? current.trend : "model") : "No published current",
          source: current.source,
        },
        {
          label: "Rain",
          value: rainText ?? "Rain not available",
          detail: rainText ? null : "No published rain detail",
          source: waveSource,
        },
      ]}
    />
  );
}

function ChannelForecastTimeline({ days }: { days: MarineForecastDay[] }) {
  const slots = buildMarineForecastPeriodSlots(days);
  if (!slots.length) return null;
  const source = days.find((day) => day.source.sourceUrl)?.source ?? days[0]?.source ?? null;

  return (
    <section className="min-w-0 overflow-hidden">
      <div className="mb-3 flex flex-wrap items-end gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:text-muted-foreground">
            4 day outlook
          </span>
          <ForecastZoneSourceChip source={source} label="NOAA channel forecast" />
        </div>
      </div>
      <ForecastMatrix slots={slots} />
    </section>
  );
}

function HarborVesselActivity({ harborName, vessels = [] }: { harborName: string; vessels?: VesselActivity[] }) {
  const harborScheduleUrl = getHarborScheduleUrl(harborName);
  return (
    <div className="ocean-panel mt-3 border px-3 py-3 text-foreground dark:text-foreground">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground dark:text-muted-foreground">
          <Ship className="size-3.5" />
          Vessel activity
        </p>
        <span className="rounded-full border border-border px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground dark:border-surface/14 dark:text-muted-foreground">
          {harborName}
        </span>
      </div>
      {vessels.length ? (
        <ul className="mt-2 space-y-1.5">
          {vessels.map((vessel) => (
            <li key={`${vessel.vesselName}-${vessel.status}`} className="text-sm font-semibold">
              {vessel.vesselName} · {formatVesselTimes(vessel)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2">
          <p className="text-sm font-semibold">Live schedule available from Hawaii PortCall</p>
          <a
            href={harborScheduleUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary/14 bg-surface/70 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-surface dark:border-surface/14 dark:bg-card dark:text-primary dark:hover:bg-surface"
          >
            Open live vessel schedule
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

function formatFullSurfBriefing(value: string | null | undefined) {
  const text = value?.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text;
}

function HarborWindsSection({
  selectedHarbor,
  harbors,
  snapshot,
}: {
  selectedHarbor: Harbor;
  harbors: HarborWindObservation[];
  snapshot: OceanConditionSnapshot;
}) {
  const selected =
    harbors.find((harbor) => harbor.id === selectedHarbor) ??
    harbors.find((harbor) => harbor.id === "kahului-harbor") ??
    harbors[0];

  return (
    <section>
      {selected ? <HarborWindCard harbor={selected} snapshot={snapshot} /> : null}
    </section>
  );
}

function HarborWindCard({
  harbor,
  snapshot,
}: {
  harbor: HarborWindObservation;
  snapshot: OceanConditionSnapshot;
}) {
  const wind = windObservationToDisplay(harbor.observation);
  const vessels = getHarborVesselSchedule();
  const harborShore = getHarborShore(harbor);
  const tide = snapshot.shoreTides[harborShore];
  const forecastWindows = snapshot.shoreForecastWindows[harborShore];
  const harborWaves = getHarborWaves(snapshot, harborShore);
  const rainChance = forecastWindows[0]?.precipitationChancePercent;
  const rainDetail = forecastWindows[0]?.shortForecast?.trim() || null;
  const tideTrend = formatTideTrend(tide.trend);
  const nextTide = getNextTideEvent(tide);

  return (
    <div className="space-y-3">
      <ConditionBoard
        title={harbor.name}
        side={`${harbor.side} side`}
        wind={wind}
        windSource={harbor.observation.source}
        waves={harborWaves}
        summary={[
          {
            label: "Tide",
            value: tideTrend === "Unknown" ? "Tide unavailable" : `${tideTrend.charAt(0).toUpperCase()}${tideTrend.slice(1)} tide`,
            detail: nextTide ? `Next ${nextTide.type} ${formatTime(nextTide.time)}` : "Next tide unavailable",
            source: tide.source,
          },
          {
            label: "Rain",
            value: rainChance === null || rainChance === undefined ? "Rain not available" : `${rainChance}% chance of rain`,
            detail: rainDetail,
            source: forecastWindows[0]?.source,
          },
        ]}
      />
      <HarborVesselActivity harborName={harbor.name} vessels={vessels} />
    </div>
  );
}

type ConditionWave = {
  label: string;
  height: string;
  direction: string | null;
  degrees: number | null;
  period: string | null;
  source?: SourceLike;
};

type ConditionSummaryItem = {
  label: string;
  value: string;
  detail: string | null;
  source?: SourceLike;
};

function getHarborWaves(snapshot: OceanConditionSnapshot, shore: Shore): ConditionWave[] {
  const shoreOcean = getShoreOcean(snapshot, shore);
  const liveWaves: ConditionWave[] = [
    shoreOcean.groundswell.heightFt !== null && !isObservationSourceInactive(shoreOcean.groundswell.source)
      ? {
          label: "Ground swell",
          height: formatSeaEnergy(shoreOcean.groundswell).height,
          direction: shoreOcean.groundswell.directionCardinal,
          degrees: shoreOcean.groundswell.directionDeg,
          period: shoreOcean.groundswell.periodSec !== null ? `${shoreOcean.groundswell.periodSec}s` : null,
          source: shoreOcean.groundswell.source,
        }
      : null,
    shoreOcean.bumpEnergy.heightFt !== null && !isObservationSourceInactive(shoreOcean.bumpEnergy.source)
      ? {
          label: "Wind swell",
          height: formatSeaEnergy(shoreOcean.bumpEnergy).height,
          direction: shoreOcean.bumpEnergy.directionCardinal,
          degrees: shoreOcean.bumpEnergy.directionDeg,
          period: shoreOcean.bumpEnergy.periodSec !== null ? `${shoreOcean.bumpEnergy.periodSec}s` : null,
          source: shoreOcean.bumpEnergy.source,
        }
      : null,
  ].flatMap((wave) => (wave ? [wave] : []));

  if (liveWaves.length) return liveWaves;

  if (!isObservationSourceInactive(shoreOcean.swell.source) && shoreOcean.swell.heightFt !== null) {
    return [{
      label: "Total seas",
      height: formatFeet(shoreOcean.swell.heightFt),
      direction: shoreOcean.swell.directionCardinal,
      degrees: shoreOcean.swell.directionDeg,
      period: shoreOcean.swell.dominantPeriodSec !== null ? `${shoreOcean.swell.dominantPeriodSec}s` : null,
      source: shoreOcean.swell.source,
    }];
  }

  const zone = getShoreConfig(shore).zone;
  const forecastToday = getTodayMarineForecast(snapshot.marineForecastDays[zone]);
  const forecastWaves = (forecastToday?.waveComponents ?? []).map((component) => ({
    label: forecastComponentLabel(component.periodSec),
    height: `${component.heightFt} ft`,
    direction: component.directionCardinal,
    degrees: swellArrowDegrees(component.directionCardinal),
    period: `${component.periodSec}s`,
    source: forecastToday?.source,
  }));
  if (forecastWaves.length) return forecastWaves;
  if (forecastToday?.seas) {
    return [{
      label: "Forecast seas",
      height: forecastToday.seas.replace(/\bfeet?\b/gi, "ft"),
      direction: null,
      degrees: null,
      period: null,
      source: forecastToday.source,
    }];
  }
  return [];
}

function ConditionBoard({
  title,
  side,
  wind,
  windSource,
  waves,
  summary,
}: {
  title: string;
  side: string;
  wind: WindDisplay;
  windSource: SourceLike;
  waves: ConditionWave[];
  summary: ConditionSummaryItem[];
}) {
  const tone = getWindToneFromText(wind.speed, wind.gust);
  const classes = getWindToneClasses(tone);
  const speed = splitWindSpeed(wind.speed);

  return (
    <article>
      <header className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[1.15rem] font-semibold leading-6 text-foreground">{title}</h2>
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{side}</p>
      </header>

      <div className="mt-3 space-y-3 md:hidden">
        <div className="ocean-panel rounded-[1.35rem] border p-4">
          <ConditionCardHead label="Wind" source={windSource} />
          <div className="mt-3 flex items-center gap-2">
            <p className={`weather-data text-[2.6rem] leading-none ${classes.speedText}`}>
              {speed.value}
              {speed.unit ? <span className="ml-1 text-[0.55em]">{speed.unit}</span> : null}
            </p>
            {wind.direction !== "-" ? (
              <>
                <span className="text-muted-foreground" aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  <WindArrow degrees={wind.degrees} compact className="text-foreground" />
                  <span className="weather-data text-xl leading-none">{wind.direction}</span>
                </span>
              </>
            ) : null}
          </div>
          {wind.gust !== "-" ? <p className="mt-3 text-sm text-muted-foreground">Gust {wind.gust}</p> : null}
        </div>
        {waves.map((wave) => (
          <ConditionWaveTile key={`${wave.label}-${wave.height}-${wave.period ?? ""}`} wave={wave} />
        ))}
        <div className="ocean-panel space-y-4 rounded-[1.35rem] border p-4">
          {summary.map((item) => (
            <ConditionSummaryRow key={item.label} item={item} />
          ))}
        </div>
      </div>

      <div className="mt-3 hidden md:block">
        <div className="ocean-panel flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[1.35rem] border px-5 py-4">
          <div>
            <ConditionCardHead label="Wind" source={windSource} />
            <p className={`weather-data mt-2 text-[3.1rem] leading-none ${classes.speedText}`}>
              {speed.value}
              {speed.unit ? <span className="ml-1 text-[0.5em]">{speed.unit}</span> : null}
            </p>
          </div>
          {wind.direction !== "-" ? (
            <div className="inline-flex items-center gap-2 text-foreground">
              <WindArrow degrees={wind.degrees} large className="text-foreground" />
              <span className="weather-data text-3xl leading-none">{wind.direction}</span>
            </div>
          ) : null}
          {wind.gust !== "-" ? <p className="text-lg text-muted-foreground">Gust <span className="text-foreground">{wind.gust}</span></p> : null}
        </div>
        <div className={`mt-3 grid gap-3 ${waves.length + summary.length > 3 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3"}`}>
          {waves.map((wave) => (
            <ConditionWaveTile key={`${wave.label}-${wave.height}-${wave.period ?? ""}`} wave={wave} desktop />
          ))}
          {summary.map((item) => (
            <div key={item.label} className="ocean-panel rounded-[1.35rem] border p-4">
              <ConditionCardHead label={item.label} source={item.source} />
              <p className={`weather-data mt-4 leading-none ${item.label === "Rain" ? "text-[1.45rem]" : "text-[2rem]"} ${item.label === "Tide" ? "text-primary" : "text-foreground"}`}>{item.value}</p>
              {item.detail ? <p className="mt-3 text-sm text-muted-foreground">{item.detail}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function ConditionWaveTile({ wave, desktop = false }: { wave: ConditionWave; desktop?: boolean }) {
  return (
    <div className="ocean-panel rounded-[1.35rem] border p-4">
      <ConditionCardHead label={wave.label} source={wave.source} />
      <p className={`weather-data mt-3 leading-none ${desktop ? "text-[2.2rem]" : "text-[2.6rem]"} ${getWaveHeightClass(wave.height)}`}>
        {wave.height.replace(/\s*ft$/i, "")}
        {/\d/.test(wave.height) ? <span className="ml-1 text-[0.5em]">ft</span> : null}
      </p>
      {wave.direction || wave.period ? (
        <div className="mt-3 flex items-center gap-2 text-foreground">
          {wave.direction ? (
            <span className="inline-flex items-center gap-1.5">
              {wave.degrees !== null ? <SwellArrow degrees={wave.degrees} size={18} className="text-foreground" /> : null}
              <span className="weather-data text-lg leading-none">{wave.direction}</span>
            </span>
          ) : null}
          {wave.direction && wave.period ? <span className="text-muted-foreground" aria-hidden>·</span> : null}
          {wave.period ? <span className="weather-data text-lg leading-none">{wave.period}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function ConditionSummaryRow({ item }: { item: ConditionSummaryItem }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-muted-foreground">{item.label}</p>
        <QuietSourceMarker source={item.source} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <p className={`weather-data text-lg leading-none ${item.label === "Tide" ? "text-primary" : "text-foreground"}`}>{item.value}</p>
        {item.detail && item.label === "Tide" ? (
          <>
            <span className="text-muted-foreground" aria-hidden>·</span>
            <p className="text-sm text-muted-foreground">{item.detail}</p>
          </>
        ) : null}
      </div>
      {item.label !== "Tide" && item.detail ? <p className="mt-1 text-sm text-muted-foreground">{item.detail}</p> : null}
    </div>
  );
}

function ConditionCardHead({ label, source }: { label: string; source?: SourceLike }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <QuietSourceMarker source={source} />
    </div>
  );
}

function QuietSourceMarker({ source }: { source?: SourceLike }) {
  const marker = getQuietSourceMarker(source);
  if (!marker || !source) return null;
  const className = marker.tone === "stale"
    ? "text-[0.68rem] font-medium text-forecast"
    : "text-[0.68rem] font-normal text-muted-foreground";
  return source.sourceUrl ? (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className={className} title={`Open official source: ${getSourceDisplayName(source)}`}>
      {marker.label}
    </a>
  ) : (
    <span className={className}>{marker.label}</span>
  );
}

function getQuietSourceMarker(source?: SourceLike) {
  if (!source) return null;
  const ageMinutes = getSourceAgeMinutes(source);
  const model = /model|pacioos/i.test(source.source);
  const forecast = !model && (isForecastWindSource(source) || /forecast|coastal waters|nws|tide prediction/i.test(source.source));
  const unavailable = source.status === "missing" || source.status === "error" || source.status === "mock";
  const stale = unavailable || (ageMinutes !== null && ageMinutes > (forecast || model ? 12 * 60 : 180));
  if (stale) return { label: unavailable ? "Unavailable" : "Stale", tone: "stale" as const };
  if (model) return { label: "Model", tone: "forecast" as const };
  if (forecast) return { label: "Forecast", tone: "forecast" as const };
  return null;
}

function splitWindSpeed(speed: string) {
  const match = speed.match(/^(.*?)\s*kt$/i);
  return match ? { value: match[1], unit: "kt" } : { value: speed, unit: "" };
}

function getHarborShore(harbor: HarborWindObservation): Shore {
  if (harbor.id === "maalaea-harbor") return "south";
  if (harbor.id === "lahaina-harbor" || harbor.id === "mala-ramp") return "west";
  return "north";
}

function getHarborVesselSchedule(): VesselActivity[] {
  return [];
}

function getHarborScheduleUrl(harborName: string) {
  const portName = harborName.replace(" Harbor", "").replace("Mala Ramp", "Lahaina");
  return `${HAWAII_PORTCALL_URL}#!?port=${encodeURIComponent(portName)}`;
}

function formatVesselTimes(vessel: VesselActivity) {
  const arrival = vessel.arrivalTime ? `Arrives ${formatTime(vessel.arrivalTime)}` : null;
  const departure = vessel.departureTime ? `Departs ${formatTime(vessel.departureTime)}` : null;
  return [arrival, departure, vessel.status].filter(Boolean).join(" · ");
}

function windObservationToDisplay(wind: HarborWindObservation["observation"]): WindDisplay {
  const speed = wind.speedRangeKt
    ? formatWindRange(wind.speedRangeKt[0], wind.speedRangeKt[1])
    : wind.speedKt !== null
      ? formatWindValue(wind.speedKt)
      : "wind missing";
  return {
    direction: wind.directionCardinal ?? "-",
    speed,
    gust: wind.gustKt !== null ? formatWindValue(wind.gustKt) : "-",
    degrees: wind.directionDeg ?? 90,
    isSample: wind.source.status !== "live",
  };
}

function hasUsableWindDirection(direction: string) {
  return direction !== "-" && direction.toLowerCase() !== "no dir" && !direction.toLowerCase().includes("unavailable");
}

function LiveWindCard({ wind, source, forecast = false }: { wind: WindDisplay; source: SourceLike; forecast?: boolean }) {
  const tone = getWindToneFromText(wind.speed, wind.gust);
  const classes = getWindToneClasses(tone);
  return (
    <div className="ocean-card rounded-[1.5rem] border p-5 shadow-card">
      <ObservationCardHeader icon={Navigation} label="Wind" tone="wind" source={source} />
      {forecast ? (
        <p className="mt-3 w-fit rounded-full bg-forecast/15 px-2 py-0.5 text-[0.56rem] font-semibold uppercase tracking-[0.1em] text-forecast ring-1 ring-forecast/80 dark:bg-forecast/20 dark:text-forecast dark:ring-forecast/20">
          Forecast
        </p>
      ) : null}
      <div className={`ocean-panel mt-4 flex items-center gap-4 border p-5 ${classes.card}`}>
        {wind.speed === "No live wind" || wind.speed === "Wind unavailable" ? null : <WindArrow degrees={wind.degrees} large className={classes.text} />}
        <div>
          <p className={`weather-data text-5xl leading-none tracking-normal ${classes.text}`}>
            {wind.direction}
          </p>
          <p className={`weather-data mt-2 text-2xl ${classes.speedText}`}>
            {wind.speed}
          </p>
          {wind.gust !== "-" ? (
            <p className={`mt-2 ${classes.badge} weather-data`}>
              gust {wind.gust}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LiveSeaInlineCard({
  shoreOcean,
  snapshot,
}: {
  shoreOcean: ShoreOceanObservations;
  snapshot: OceanConditionSnapshot;
}) {
  const marineZone = shoreOcean.shoreId === "north" ? "windward" : "leeward";
  const forecastToday = getTodayMarineForecast(snapshot.marineForecastDays[marineZone]);
  const pauwelaInactive = isObservationSourceInactive(shoreOcean.swell.source);
  const waimeaSignal = shoreOcean.shoreId === "north" && pauwelaInactive ? getWaimeaMauiSignal(snapshot.waimeaProxy) : null;
  const useForecastFallback = pauwelaInactive && waimeaSignal === null && forecastToday !== null;

  if (waimeaSignal) {
    return (
      <section className="ocean-card rounded-[1.5rem] border border-border bg-card p-5 shadow-card dark:border-border dark:bg-card">
        <ObservationCardHeader icon={SurfWaveIcon} label="Ocean" tone="swell" source={waimeaSignal.source} />
        <p className="mt-3 w-fit rounded-full border border-primary/40 bg-transparent px-2 py-0.5 text-[0.56rem] font-semibold uppercase tracking-[0.1em] text-primary">
          {getPauwelaProxyNote()}
        </p>
        <WavePanelBody
          name="Ground swell"
          height={waimeaSignal.height}
          direction={waimeaSignal.direction}
          degrees={waimeaSignal.directionDeg}
          period={waimeaSignal.period}
          trend={getWaimeaTrend(snapshot.waimeaProxy, waimeaSignal.usesSpectralGroundswell)}
        />
        {waimeaSignal.windWave ? (
          <WavePanelBody
            name="Wind swell"
            height={waimeaSignal.windWave.height}
            direction={waimeaSignal.windWave.direction}
            degrees={waimeaSignal.windWave.directionDeg}
            period={waimeaSignal.windWave.period}
            trend={getWaimeaWindWaveTrend(snapshot.waimeaProxy)}
          />
        ) : null}
        <p className="mt-2 px-1 text-xs leading-5 text-muted-foreground dark:text-muted-foreground">
          Possible Maui arrival in about {waimeaSignal.arrivalHours}h · trend signal, not Maui wave height
        </p>
      </section>
    );
  }

  const forecastComponents = useForecastFallback ? forecastToday?.waveComponents ?? [] : [];
  const liveBumpEnergy = formatSeaEnergy(shoreOcean.bumpEnergy);
  const forecastBumpEnergy = forecastToday ? formatMarineForecastEnergy(forecastToday.bumpEnergy) : null;
  const bumpEnergy = useForecastFallback ? forecastBumpEnergy : liveBumpEnergy;
  const groundswell = useForecastFallback ? formatMarineForecastEnergy(forecastToday.groundswell) : formatSeaEnergy(shoreOcean.groundswell);
  const source = useForecastFallback ? forecastToday.source : shoreOcean.groundswell.heightFt !== null || shoreOcean.bumpEnergy.heightFt !== null ? shoreOcean.groundswell.source : shoreOcean.swell.source;
  const hasBumpEnergy = useForecastFallback ? forecastToday.bumpEnergy.heightFt !== null : shoreOcean.bumpEnergy.heightFt !== null;
  const hasGroundswell = useForecastFallback ? forecastToday.groundswell.heightFt !== null : shoreOcean.groundswell.heightFt !== null;
  const hasPublishedTotalSeas = !useForecastFallback && !hasBumpEnergy && !hasGroundswell && shoreOcean.swell.heightFt !== null && !isObservationSourceInactive(shoreOcean.swell.source);
  const hasForecastSeas = useForecastFallback && Boolean(forecastToday.seas);
  if (!hasBumpEnergy && !hasGroundswell && !hasForecastSeas && !hasPublishedTotalSeas && forecastComponents.length === 0) return null;

  return (
    <section className="ocean-card rounded-[1.5rem] border border-primary/18 bg-ocean p-5 shadow-card dark:border-border/18 dark:bg-ocean">
      <ObservationCardHeader icon={SurfWaveIcon} label="Ocean" tone="swell" source={source} />
      {useForecastFallback ? (
        <p className="mt-3 w-fit rounded-full bg-forecast/15 px-2 py-0.5 text-[0.56rem] font-semibold uppercase tracking-[0.1em] text-forecast ring-1 ring-forecast/80 dark:bg-forecast/20 dark:text-forecast dark:ring-forecast/20">
          {getForecastFallbackNote(getSourceDisplayName(shoreOcean.swell.source))}
        </p>
      ) : null}
      <div className={`mt-5 grid gap-3 ${(forecastComponents.length > 1 || (hasBumpEnergy && hasGroundswell)) ? "sm:grid-cols-2" : ""}`}>
        {forecastComponents.length ? forecastComponents.map((component, index) => (
          <WavePanelBody
            key={`${component.directionCardinal ?? "wave"}-${component.periodSec}-${index}`}
            name={forecastComponentLabel(component.periodSec)}
            height={`${component.heightFt} ft`}
            direction={component.directionCardinal}
            degrees={swellArrowDegrees(component.directionCardinal)}
            period={formatPeriod(component.periodSec)}
            trend={null}
          />
        )) : null}
        {!forecastComponents.length && hasBumpEnergy ? (
        <WavePanelBody
          name="Wind swell"
          height={bumpEnergy?.height ?? "—"}
          direction={useForecastFallback ? forecastToday?.bumpEnergy.directionCardinal ?? null : shoreOcean.bumpEnergy.directionCardinal}
          degrees={useForecastFallback ? swellArrowDegrees(forecastToday?.bumpEnergy.directionCardinal ?? null) : shoreOcean.bumpEnergy.directionDeg}
          period={useForecastFallback ? formatPeriod(forecastToday?.bumpEnergy.periodSec) : formatPeriod(shoreOcean.bumpEnergy.periodSec)}
          trend={useForecastFallback
            ? trendFromForecast(forecastToday?.bumpEnergy.heightFt ?? null, getNextMarineForecast(snapshot.marineForecastDays[marineZone], forecastToday)?.bumpEnergy.heightFt ?? null)
            : getObservedPartitionTrend(shoreOcean, "bump")}
        />
        ) : null}
        {!forecastComponents.length && hasGroundswell ? (
        <WavePanelBody
          name="Ground swell"
          height={groundswell.height}
          direction={useForecastFallback ? forecastToday?.groundswell.directionCardinal ?? null : shoreOcean.groundswell.directionCardinal}
          degrees={useForecastFallback ? swellArrowDegrees(forecastToday?.groundswell.directionCardinal ?? null) : shoreOcean.groundswell.directionDeg}
          period={useForecastFallback ? formatPeriod(forecastToday?.groundswell.periodSec) : formatPeriod(shoreOcean.groundswell.periodSec)}
          trend={useForecastFallback
            ? trendFromForecast(forecastToday?.groundswell.heightFt ?? null, getNextMarineForecast(snapshot.marineForecastDays[marineZone], forecastToday)?.groundswell.heightFt ?? null)
            : getObservedPartitionTrend(shoreOcean, "groundswell")}
        />
        ) : null}
        {hasPublishedTotalSeas ? (
          <WavePanelBody
            name="Total seas"
            height={formatFeet(shoreOcean.swell.heightFt ?? 0)}
            direction={shoreOcean.swell.directionCardinal}
            degrees={shoreOcean.swell.directionDeg}
            period={formatPeriod(shoreOcean.swell.dominantPeriodSec)}
            trend={trendFromHistory(shoreOcean.waveHistory.map((sample) => ({ observedAt: sample.observedAt, heightFt: sample.heightFt })))}
          />
        ) : null}
        {hasForecastSeas && !hasBumpEnergy && !hasGroundswell && forecastComponents.length === 0 ? (
          <WavePanelBody
            name="Forecast seas"
            height={forecastToday.seas ?? "—"}
            direction={null}
            degrees={null}
            period={null}
            trend={trendFromForecast(
              parseHeightFeet(forecastToday.seas),
              parseHeightFeet(getNextMarineForecast(snapshot.marineForecastDays[marineZone], forecastToday)?.seas),
            )}
          />
        ) : null}
        {hasForecastSeas && !hasBumpEnergy && !hasGroundswell && forecastToday.summary ? (
          <p className="mt-2 px-1 text-xs leading-5 text-muted-foreground dark:text-muted-foreground">
            {forecastToday.summary}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function getWaimeaMauiSignal(proxy: OceanConditionSnapshot["waimeaProxy"]) {
  const spectralGroundswell = proxy.groundswell;
  const useSpectralGroundswell = spectralGroundswell.heightFt !== null && !isObservationSourceInactive(spectralGroundswell.source);
  if (!useSpectralGroundswell) return null;

  const heightFt = spectralGroundswell.heightFt;
  const periodSec = spectralGroundswell.periodSec;
  const directionDeg = spectralGroundswell.directionDeg;
  const directionCardinal = spectralGroundswell.directionCardinal;
  const source = spectralGroundswell.source;

  if (heightFt === null || periodSec === null || directionDeg === null) return null;

  const normalizedDirection = ((directionDeg % 360) + 360) % 360;
  const canReachMaui = normalizedDirection >= 281.25 || normalizedDirection <= 11.25;
  if (!canReachMaui) return null;

  const waimeaToMauiMeters = 190_000;
  const deepWaterGroupSpeedMetersPerSecond = 0.78 * periodSec;
  const arrivalHours = Math.max(1, Math.round(waimeaToMauiMeters / deepWaterGroupSpeedMetersPerSecond / 3600));
  const windWave = proxy.bumpEnergy.heightFt !== null && !isObservationSourceInactive(proxy.bumpEnergy.source)
    ? {
        height: `${proxy.bumpEnergy.heightFt.toFixed(1)} ft`,
        period: proxy.bumpEnergy.periodSec !== null ? `${Math.round(proxy.bumpEnergy.periodSec)}s` : null,
        direction: proxy.bumpEnergy.directionCardinal,
        directionDeg: proxy.bumpEnergy.directionDeg,
      }
    : null;

  return {
    height: `${heightFt.toFixed(1)} ft`,
    period: `${Math.round(periodSec)}s`,
    direction: directionCardinal ?? `${Math.round(directionDeg)}°`,
    directionDeg,
    arrivalHours,
    source,
    usesSpectralGroundswell: true,
    windWave,
  };
}

function WavePanelBody({
  name,
  height,
  direction,
  degrees,
  period,
  trend,
}: {
  name: string;
  height: string;
  direction: string | null;
  degrees: number | null;
  period: string | null;
  trend: SwellTrend | null;
}) {
  return (
    <div className="ocean-panel mt-5 border p-4">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.13em] text-muted-foreground dark:text-muted-foreground">
        {name}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
        <p className={`weather-data text-4xl leading-none ${getWaveHeightClass(height)}`}>{height}</p>
        {direction ? (
          <>
            <span className="px-0.5 text-lg leading-none text-muted-foreground" aria-hidden>·</span>
            <div className="flex items-center gap-1.5 overflow-visible text-foreground">
              {degrees !== null ? <SwellArrow degrees={degrees} size={18} className="shrink-0 text-foreground" /> : null}
              <span className="weather-data text-xl leading-none">{direction}</span>
            </div>
          </>
        ) : null}
        {period ? (
          <>
            <span className="px-0.5 text-lg leading-none text-muted-foreground" aria-hidden>·</span>
            <span className="weather-data text-xl leading-none text-foreground">{period}</span>
          </>
        ) : null}
      </div>
      {trend ? <SwellTrendLabel trend={trend} /> : null}
    </div>
  );
}

function SwellTrendLabel({ trend }: { trend: SwellTrend }) {
  const Icon = trend.state === "rising" ? ArrowUpRight : trend.state === "dropping" ? ArrowDownRight : ArrowRight;
  return (
    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
      <Icon className="size-4" aria-hidden />
      {formatSwellTrend(trend)}
    </p>
  );
}

function formatPeriod(periodSec: number | null | undefined) {
  return periodSec !== null && periodSec !== undefined ? `${Math.round(periodSec)}s` : null;
}

function getNextMarineForecast(days: MarineForecastDay[], current: MarineForecastDay | null) {
  if (!current) return null;
  const index = days.findIndex((day) => day.dayLabel === current.dayLabel);
  return index >= 0 ? days[index + 1] ?? null : null;
}

function getWaimeaTrend(proxy: OceanConditionSnapshot["waimeaProxy"], usesSpectralGroundswell: boolean) {
  const spectralLive = usesSpectralGroundswell && proxy.groundswell.source.source.includes("spectral summary");
  const samples = spectralLive
    ? proxy.spectralHistory.flatMap((sample) => sample.groundswellHeightFt === null ? [] : [{ observedAt: sample.observedAt, heightFt: sample.groundswellHeightFt }])
    : proxy.waveHistory.map((sample) => ({ observedAt: sample.observedAt, heightFt: sample.heightFt }));
  return trendFromHistory(samples);
}

function getWaimeaWindWaveTrend(proxy: OceanConditionSnapshot["waimeaProxy"]) {
  const samples = proxy.spectralHistory.flatMap((sample) => sample.bumpHeightFt === null ? [] : [{ observedAt: sample.observedAt, heightFt: sample.bumpHeightFt }]);
  return trendFromHistory(samples);
}

function getObservedPartitionTrend(shoreOcean: ShoreOceanObservations, partition: "bump" | "groundswell") {
  const source = partition === "bump" ? shoreOcean.bumpEnergy.source.source : shoreOcean.groundswell.source.source;
  if (source.includes("spectral summary")) {
    const samples = shoreOcean.spectralHistory.flatMap((sample) => {
      const heightFt = partition === "bump" ? sample.bumpHeightFt : sample.groundswellHeightFt;
      return heightFt === null ? [] : [{ observedAt: sample.observedAt, heightFt }];
    });
    return trendFromHistory(samples);
  }

  const samples = shoreOcean.waveHistory.flatMap((sample) => {
    if (sample.periodSec === null) return [];
    const matches = partition === "bump" ? sample.periodSec >= 4 && sample.periodSec <= 9 : sample.periodSec >= 10;
    return matches ? [{ observedAt: sample.observedAt, heightFt: sample.heightFt }] : [];
  });
  return trendFromHistory(samples);
}

function isObservationSourceInactive(source: SourceLike) {
  const ageMinutes = getSourceAgeMinutes(source);
  return source.status !== "live" || (ageMinutes !== null && ageMinutes > 180);
}

function CurrentCard({ current }: { current: OceanConditionSnapshot["current"] }) {
  const label = getCurrentCardLabel(current.source);
  const currentValue = getCurrentDisplayParts(current);
  return (
    <section className="ocean-card rounded-[1.5rem] border border-primary/18 bg-ocean p-6 dark:border-border/18 dark:bg-ocean">
      <ObservationCardHeader icon={Compass} label={label} tone="tide" source={current.source} useDisclosure />
      <div className="ocean-panel mt-5 border p-4">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-primary">
          <span className="weather-data text-4xl leading-none">{currentValue.speed}</span>
          {currentValue.unit ? <span className="weather-data text-2xl leading-none">{currentValue.unit}</span> : null}
          {currentValue.direction ? <span className="weather-data text-3xl leading-none">{currentValue.direction}</span> : null}
        </div>
        <p className="mt-3 text-sm capitalize leading-6 text-muted-foreground">
          {current.trend === "unknown" ? getCurrentSourceLabel(current.source) : `${current.trend} · ${getCurrentSourceLabel(current.source)}`}
        </p>
      </div>
    </section>
  );
}

function TideCard({ tide }: { tide: OceanConditionSnapshot["tide"] }) {
  const tideEvents = getOrderedTideEvents(tide);
  const chart = Boolean(tide.nextHigh && tide.nextLow && ((tide.curve?.length ?? 0) > 1 || tide.predictions.length > 1));
  return (
    <section className="ocean-card rounded-[1.5rem] border border-primary/18 bg-tide p-5 dark:border-border/18 dark:bg-tide">
      <ObservationCardHeader icon={Waves} label="Tide" tone="tide" source={tide.source} />
      <div className="mt-4 flex items-center gap-2">
        <div>
          <TideTrendIcon trend={tide.trend} />
        </div>
        <p className="weather-data text-lg capitalize leading-none text-primary">
          {formatTideTrend(tide.trend)}
        </p>
      </div>
      <dl className="mt-3 flex flex-col gap-2.5">
        <div className="ocean-panel border px-4 py-3">
          <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Current
          </dt>
          <dd className="weather-data mt-1 text-4xl leading-none text-primary">
            {formatTideHeight(tide)}
          </dd>
        </div>
        {chart ? null : tideEvents.map((event) => (
          <TideEventRow key={event.label} label={event.label} event={event.value} />
        ))}
      </dl>
      {chart ? <TideChart tide={tide} formatTime={formatTime} /> : null}
    </section>
  );
}

function getOrderedTideEvents(tide: OceanConditionSnapshot["tide"]) {
  const low = { label: "Next low", value: tide.nextLow };
  const high = { label: "Next high", value: tide.nextHigh };

  if (tide.trend === "rising") return [high, low];
  if (tide.trend === "falling") return [low, high];

  return [low, high].sort((a, b) => {
    if (!a.value) return 1;
    if (!b.value) return -1;
    return new Date(a.value.time).getTime() - new Date(b.value.time).getTime();
  });
}

function TideEventRow({
  label,
  event,
}: {
  label: string;
  event: OceanConditionSnapshot["tide"]["nextLow"];
}) {
  return (
    <div className="ocean-panel flex items-baseline justify-between gap-4 border px-4 py-3">
      <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </dt>
      <dd className="text-right">
        {event ? (
          <>
            <span className="weather-data block text-base leading-none tracking-[0.01em] text-primary">
              {formatTime(event.time)}
            </span>
            <span className="weather-data mt-1 block text-sm leading-none text-muted-foreground">
              {formatFeet(event.heightFt)}
            </span>
          </>
        ) : (
          <span className="weather-data text-sm text-primary">not available</span>
        )}
      </dd>
    </div>
  );
}

function SourceFreshnessBadge({
  source,
  compact = false,
}: {
  source: SourceLike;
  compact?: boolean;
}) {
  const ageMinutes = getSourceAgeMinutes(source);
  const inactive = source.status === "live" && ageMinutes !== null && ageMinutes > 60 * 24 * 3;
  const freshness =
    inactive
      ? "inactive"
      : source.status === "mock"
      ? "model"
      : ageMinutes !== null
      ? `${ageMinutes} min`
      : source.observedAt
        ? formatTime(source.observedAt)
        : source.fetchedAt
          ? formatTime(source.fetchedAt)
          : "updated";
  const station = getSourceDisplayName(source);
  const isForecastSource =
    isForecastWindSource(source) ||
    source.source.includes("tide prediction");
  const statusLabel =
    inactive
      ? "source inactive"
      : isForecastSource
        ? `Forecast · ${freshness}`
      : source.status === "live"
      ? `Live · ${freshness}`
      : source.status === "mock"
        ? "Mock"
      : source.status === "missing" || source.status === "error"
        ? "Unavailable"
      : source.source.includes("current prediction")
          ? "Tide prediction"
          : "Model";
  const label = `${station} · ${statusLabel}`;
  const className = inactive
    ? `inline-flex w-fit max-w-full items-center gap-1 justify-self-start rounded-full border border-danger/45 bg-danger/15 ${compact ? "px-1.5 py-0.5 text-[0.52rem]" : "px-2 py-0.5 text-[0.58rem]"} font-semibold uppercase tracking-[0.07em] text-danger shadow-card dark:border-danger/45 dark:bg-danger/20 dark:text-danger`
    : `inline-flex w-fit max-w-full items-center gap-1 justify-self-start rounded-full border border-border/60 bg-surface/42 ${compact ? "px-1.5 py-0.5 text-[0.52rem]" : "px-2 py-0.5 text-[0.58rem]"} font-medium uppercase tracking-[0.07em] text-muted-foreground dark:border-surface/10 dark:bg-surface/54 dark:text-muted-foreground`;
  const content = (
    <>
      <span className={`${compact ? "size-1" : "size-1.5"} rounded-full ${inactive ? "bg-danger dark:bg-danger" : isForecastSource ? "bg-forecast" : source.status === "live" ? "live-pulse bg-live dark:bg-live" : source.status === "mock" || source.status === "stale" ? "bg-forecast" : "bg-danger dark:bg-danger"}`} />
      <span className="min-w-0 truncate">
        {label}
      </span>
    </>
  );
  return source.sourceUrl ? (
    <a className={`${className} transition hover:border-primary/35 hover:text-primary`} href={source.sourceUrl} target="_blank" rel="noreferrer" title={`Open official source: ${station}`}>
      {content}
    </a>
  ) : (
    <span className={className}>{content}</span>
  );
}

function getSourceAgeMinutes(source: SourceLike) {
  if (source.freshnessMinutes !== undefined) return source.freshnessMinutes;
  const timestamp = source.observedAt ?? source.fetchedAt;
  if (!timestamp) return null;
  const age = Math.round((Date.now() - new Date(timestamp).getTime()) / 60000);
  return Number.isFinite(age) ? Math.max(0, age) : null;
}


function getCurrentCardLabel(source: SourceLike) {
  if (source.source.includes("PacIOOS")) return "Surface Current";
  if (source.source.includes("current prediction")) return "Tide Flow Estimate";
  return "Current";
}

function CategoryPill({
  label,
  tone,
}: {
  label: string;
  tone: "wind" | "gust" | "swell" | "tide" | "rain" | "alert";
}) {
  const classes = {
    wind: "border-border bg-transparent text-foreground",
    gust: "border-forecast/40 bg-transparent text-forecast",
    swell: "border-border bg-transparent text-foreground",
    tide: "border-border bg-transparent text-foreground",
    rain: "border-rain/20 bg-rain-wash text-rain",
    alert: "border-alert/25 bg-alert-wash text-alert-foreground",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[0.725rem] font-semibold uppercase tracking-[0.12em] ${classes[tone]}`}
    >
      {label}
    </span>
  );
}

function ObservationCardHeader({
  icon: Icon,
  label,
  tone,
  source,
  useDisclosure = false,
}: {
  icon: ElementType;
  label: string;
  tone: "wind" | "swell" | "tide";
  source?: SourceLike;
  useDisclosure?: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
      <div className="flex items-center gap-2">
        <Icon className={`text-accent dark:text-accent ${label === "Ocean" ? "h-7 w-8" : "size-6"}`} />
        <CategoryPill label={label} tone={tone} />
        {useDisclosure && source ? <RunSourceDisclosure source={source} /> : null}
      </div>
      {!useDisclosure && source ? <SourceFreshnessBadge source={source} compact /> : null}
    </div>
  );
}

function LiveWindBlock({ label, wind, source }: { label: string; wind: WindDisplay; source: SourceLike }) {
  const tone = getWindToneFromText(wind.speed, wind.gust);
  const classes = getWindToneClasses(tone);
  return (
    <div className={`ocean-panel border p-5 ${classes.card}`}>
      <div className="mb-4 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryPill label="Wind" tone="wind" />
          <span className={`text-xs font-semibold uppercase tracking-[0.1em] ${classes.muted}`}>
            {label}
          </span>
        </div>
        <SourceFreshnessBadge source={source} compact />
      </div>
      <div className="flex items-center gap-4">
        <WindArrow degrees={wind.degrees} large className={classes.text} />
        <div>
          <div>
            <p className={`weather-data text-5xl leading-none ${classes.text}`}>
              {wind.direction}
            </p>
            <p className={`weather-data mt-2 text-2xl ${classes.speedText}`}>
              {wind.speed}
            </p>
          </div>
          <div className={`mt-3 ${classes.badge}`}>
            <span>GUST</span>
            <span className="weather-data">{wind.gust}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

type WindDisplay = {
  direction: string;
  speed: string;
  gust: string;
  degrees: number;
  isSample: boolean;
};

function WindArrow({
  degrees,
  large = false,
  medium = false,
  compact = false,
  mini = false,
  className = "text-primary",
}: {
  degrees: number;
  large?: boolean;
  medium?: boolean;
  compact?: boolean;
  mini?: boolean;
  className?: string;
}) {
  return (
    <span
      className={
        large
          ? "grid size-14 shrink-0 place-items-center"
          : medium
            ? "grid size-7 shrink-0 place-items-center"
          : mini
            ? "grid size-4 shrink-0 place-items-center"
            : compact
              ? "grid size-5 shrink-0 place-items-center"
              : "grid size-8 shrink-0 place-items-center"
      }
    >
      <ArrowUp
        className={`${large ? "size-12" : medium ? "size-6" : mini ? "size-3.5" : compact ? "size-[1.125rem]" : "size-7"} ${className}`}
        strokeWidth={large ? 3.2 : medium ? 3.05 : mini ? 2.6 : 2.9}
        style={{ transform: `rotate(${degrees + 180}deg)` }}
        aria-hidden
      />
    </span>
  );
}

function TideTrendIcon({ trend }: { trend: OceanConditionSnapshot["tide"]["trend"] }) {
  const rotation = trend === "rising" ? 0 : trend === "falling" ? 180 : 90;
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/15 bg-surface/70 dark:border-surface/12 dark:bg-surface">
      <ArrowUp
        className="size-5 text-foreground dark:text-foreground"
        strokeWidth={2.8}
        style={{ transform: `rotate(${rotation}deg)` }}
        aria-hidden
      />
    </span>
  );
}

function formatTideTrend(trend: OceanConditionSnapshot["tide"]["trend"]) {
  if (trend === "slack") return "Holding";
  if (trend === "unknown") return "Unknown";
  return trend;
}

function windObservationToDisplayWithFallback(
  wind: ShoreOceanObservations["wind"],
  fallback: Omit<WindDisplay, "isSample">,
): WindDisplay {
  if (
    wind.speedKt === null ||
    wind.source.status === "mock" ||
    wind.source.status === "missing" ||
    wind.source.status === "error" ||
    (wind.source.status !== "live" && !isForecastWindSource(wind.source))
  ) {
    return {
      direction: "-",
      speed: "Wind unavailable",
      gust: "-",
      degrees: fallback.degrees,
      isSample: true,
    };
  }

  return {
    direction: wind.directionCardinal ?? fallback.direction,
    speed: wind.speedRangeKt ? formatWindRange(wind.speedRangeKt[0], wind.speedRangeKt[1]) : formatWindValue(wind.speedKt),
    gust: wind.gustKt !== null ? formatWindValue(wind.gustKt) : "-",
    degrees: wind.directionDeg ?? fallback.degrees,
    isSample: wind.source.status !== "live",
  };
}

function getZoneWindFallback(zone: Zone): Omit<WindDisplay, "isSample"> {
  if (zone === "windward") return { direction: "ENE", speed: "18-24 kt", gust: "30 kt", degrees: 68 };
  if (zone === "maalaea") return { direction: "ENE", speed: "15-25 kt", gust: "30 kt", degrees: 68 };
  return { direction: "ESE", speed: "10-16 kt", gust: "22 kt", degrees: 113 };
}

function getChannelShortName(name: string) {
  return name.replace(" Channel", "");
}

function getChannelConfig(channel: Channel): ChannelConfig {
  return channelConfigs.find((config) => config.id === channel) ?? channelConfigs[0];
}

function buildMalikoRunPoints(snapshot: OceanConditionSnapshot): RunWindPoint[] {
  const shoreOcean = snapshot.shoreObservations.north;
  const kanahaWind = snapshot.coastalWinds.find((coastal) => coastal.id === "kanaha")?.observation;
  const harborWind = snapshot.harborWinds.find((harbor) => harbor.id === "kahului-harbor")?.observation;
  return [
    {
      label: "Kanaha",
      wind: kanahaWind ? windObservationToDisplay(kanahaWind) : estimateCorridorWind(shoreOcean.wind, 0.82, "ENE", 68),
      source: kanahaWind?.source ?? estimateSource("Kanaha coastal estimate", shoreOcean.wind.source),
    },
    {
      label: "Harbor",
      wind: harborWind ? windObservationToDisplay(harborWind) : { direction: "Harbor data unavailable", speed: "-", gust: "-", degrees: 68, isSample: true },
      source: harborWind?.source ?? estimateSource("Inside harbor unavailable", shoreOcean.wind.source),
    },
  ];
}

function buildRunWindPoints(shore: Shore, shoreOcean: ShoreOceanObservations, snapshot: OceanConditionSnapshot): RunWindPoint[] {
  if (shore === "north") {
    return buildMalikoRunPoints(snapshot);
  }

  const maalaeaWind = snapshot.harborWinds.find((harbor) => harbor.id === "maalaea-harbor")?.observation;
  const kiheiWind = snapshot.coastalWinds.find((coastal) => coastal.id === "kihei")?.observation;
  return [
    {
      label: "Maalaea",
      wind: maalaeaWind ? windObservationToVerifiedRunDisplay(maalaeaWind, 113) : missingLiveRunWind(113),
      source: maalaeaWind?.source ?? estimateSource("Maalaea estimate", shoreOcean.wind.source),
    },
    {
      label: "Kihei",
      wind: kiheiWind ? windObservationToVerifiedRunDisplay(kiheiWind, 113) : missingLiveRunWind(113),
      source: kiheiWind?.source ?? estimateSource("Kihei coastal estimate", shoreOcean.wind.source),
    },
  ];
}

function windObservationToVerifiedRunDisplay(wind: SourceWindLike, fallbackDegrees: number): WindDisplay {
  if (wind.source.status !== "live") return missingLiveRunWind(fallbackDegrees);
  return windObservationToDisplay(wind);
}

function missingLiveRunWind(degrees: number): WindDisplay {
  return {
    direction: "-",
    speed: "No live",
    gust: "-",
    degrees,
    isSample: true,
  };
}

function estimateCorridorWind(wind: SourceWindLike, multiplier: number, fallbackDirection: string, fallbackDegrees: number): WindDisplay {
  const speed = wind.speedKt !== null ? `${Math.max(1, Math.round(wind.speedKt * multiplier))} kt` : "model estimate";
  const gust = wind.gustKt !== null ? `${Math.max(1, Math.round(wind.gustKt * multiplier))} kt` : "-";
  return {
    direction: wind.directionCardinal ?? fallbackDirection,
    speed,
    gust,
    degrees: wind.directionDeg ?? fallbackDegrees,
    isSample: true,
  };
}

type SourceWindLike = ShoreOceanObservations["wind"];

function estimateSource(label: string, source: SourceLike): SourceLike {
  return {
    ...source,
    source: label,
    status: source.status === "live" ? "stale" : source.status,
  };
}

function formatSeaEnergy(energy: OceanConditionSnapshot["bumpEnergy"]) {
  const emptyLabel =
    energy.label === "groundswell"
      ? "No groundswell"
      : "No live buoy data";
  const meta =
    energy.heightFt === null && energy.label === "groundswell"
      ? "wind sea dominant"
      : `${energy.periodSec !== null ? `${energy.periodSec}s` : "period unavailable"} · ${formatSwellDirection(energy.directionCardinal, energy.directionDeg)}`;
  return {
    height: energy.heightFt !== null ? `${energy.heightFt} ft` : emptyLabel,
    period: energy.periodSec !== null ? `${energy.periodSec}s` : "period unavailable",
    direction: formatSwellDirection(energy.directionCardinal, energy.directionDeg),
    meta,
  };
}

function formatSwellDirection(cardinal: string | null, degrees: number | null) {
  const direction = cardinal ?? "direction unavailable";
  return degrees !== null ? `${direction} · ${Math.round(degrees)}°` : direction;
}

function formatCurrent(snapshot: OceanConditionSnapshot) {
  return formatCurrentObservation(snapshot.current);
}

function formatCurrentObservation(current: OceanConditionSnapshot["current"]) {
  if (current.speedKt === null) return "No NOAA current";
  const direction = current.directionCardinal ? ` ${current.directionCardinal}` : "";
  return `${current.speedKt} kt${direction}`;
}

function getCurrentDisplayParts(current: OceanConditionSnapshot["current"]) {
  if (current.speedKt === null) {
    return { speed: "No current", unit: "", direction: "" };
  }

  return {
    speed: String(current.speedKt),
    unit: "kt",
    direction: current.directionCardinal ?? "",
  };
}

function formatTideHeight(tide: OceanConditionSnapshot["tide"]) {
  return tide.currentWaterLevelFt !== null
    ? formatFeet(tide.currentWaterLevelFt)
    : "Prediction only";
}

function formatFeet(value: number) {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value)} ft`;
}

function getNextTideEvent(tide: OceanConditionSnapshot["tide"]) {
  if (tide.trend === "rising") return tide.nextHigh;
  if (tide.trend === "falling") return tide.nextLow;
  return [tide.nextHigh, tide.nextLow]
    .filter((event): event is NonNullable<typeof event> => Boolean(event))
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())[0] ?? null;
}

function getSwellAlignment(wind: WindDisplay, swellDirection: string) {
  const diff = directionDifference(
    wind.degrees,
    cardinalToDegrees(swellDirection),
  );
  if (diff <= 30) return "Lined up";
  if (diff <= 60) return "Slight cross";
  return "Crossing";
}

function getWaveHeightClass(value: string | null | undefined) {
  const matches = value?.match(/\d+(?:\.\d+)?/g) ?? [];
  const heightFt = matches.length ? Math.max(...matches.map(Number)) : null;
  if (heightFt === null || !Number.isFinite(heightFt)) return "text-foreground";
  if (heightFt >= 15) return "text-wave-huge";
  if (heightFt >= 10) return "text-wave-large";
  if (heightFt >= 6) return "text-wave-solid";
  if (heightFt >= 3) return "text-wave-moderate";
  return "text-wave-small";
}

function getWindToneFromText(speed: string, gust?: string): WindTone {
  const peak = Math.max(
    extractMaxNumber(speed) ?? 0,
    extractMaxNumber(gust ?? "") ?? 0,
  );
  if (peak >= 38) return "wild";
  if (peak >= 22) return "strong";
  if (peak >= 16) return "medium";
  if (peak >= 12) return "clean";
  return "light";
}

function getWindToneClasses(tone: WindTone) {
  const classes = {
    light: {
      card: "border-border bg-panel text-foreground",
      text: "text-foreground",
      speedText: "text-wind-light",
      muted: "text-muted-foreground",
      badge:
        "inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-warning dark:border-warning/55 dark:bg-warning/20 dark:text-warning",
    },
    clean: {
      card: "border-border bg-panel text-foreground",
      text: "text-foreground",
      speedText: "text-wind-clean",
      muted: "text-muted-foreground",
      badge:
        "inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-warning dark:border-warning/55 dark:bg-warning/20 dark:text-warning",
    },
    medium: {
      card: "border-border bg-panel text-foreground",
      text: "text-foreground",
      speedText: "text-wind-medium",
      muted: "text-muted-foreground",
      badge:
        "inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-warning dark:border-warning/55 dark:bg-warning/20 dark:text-warning",
    },
    strong: {
      card: "border-border bg-panel text-foreground",
      text: "text-foreground",
      speedText: "text-wind-strong",
      muted: "text-muted-foreground",
      badge:
        "inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-warning dark:border-warning/55 dark:bg-warning/20 dark:text-warning",
    },
    wild: {
      card: "border-border bg-panel text-foreground",
      text: "text-foreground",
      speedText: "text-wind-wild",
      muted: "text-muted-foreground",
      badge:
        "inline-flex items-center gap-2 rounded-full border border-wind-wild/40 bg-wind-wild-wash px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-wind-wild",
    },
  };
  return classes[tone];
}

function extractMaxNumber(value: string) {
  const values = [...value.matchAll(/\d+(?:\.\d+)?/g)].map((match) =>
    Number.parseFloat(match[0]),
  );
  const finiteValues = values.filter(Number.isFinite);
  return finiteValues.length ? Math.max(...finiteValues) : null;
}

function directionDifference(a: number, b: number) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function buildFiveDayForecast(
  windows: ForecastWindow[],
  zone: Zone,
  marineForecastDays: MarineForecastDay[],
) {
  const fallback = buildFallbackForecast(zone);
  if (windows.length < 6) {
    return fallback.map((day) => ({
      ...day,
      ...getMarineForecastEnergy(day.day, marineForecastDays),
    }));
  }

  const grouped = new Map<string, ForecastWindow[]>();
  for (const window of windows) {
    const label = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Pacific/Honolulu",
    }).format(new Date(window.startTime)).replace(",", "");
    grouped.set(label, [...(grouped.get(label) ?? []), window]);
  }

  const days = Array.from(grouped.entries())
    .slice(0, 5)
    .map(([day, dayWindows]) => {
      const windValues = dayWindows
        .map((window) => window.windSpeedKt)
        .filter((value): value is number => value !== null);
      const gustValues = dayWindows
        .map((window) => window.windGustKt)
        .filter((value): value is number => value !== null);
      const rainSummary = dayWindows
        .map((window) => formatLocalRainCell(window.shortForecast))
        .find((value) => value !== "-") ?? "-";
      const direction =
        dayWindows.find((window) => window.windDirectionCardinal)
          ?.windDirectionCardinal ?? "-";
      return {
        day: day.toUpperCase(),
        wind: `${direction} ${range(windValues)}${gustValues.length ? ` G${Math.max(...gustValues)}` : ""}`,
        rain: rainSummary,
        read: dayWindows[0]?.shortForecast ?? "Forecast available.",
        ...getMarineForecastEnergy(day, marineForecastDays),
      };
    });

  while (days.length < 5) {
    const fallbackDay = fallback[days.length];
    days.push({
      ...fallbackDay,
      ...getMarineForecastEnergy(fallbackDay.day, marineForecastDays),
    });
  }

  return days.length
    ? days
    : fallback.map((day) => ({
        ...day,
        ...getMarineForecastEnergy(day.day, marineForecastDays),
      }));
}

function getMarineForecastEnergy(day: string, marineForecastDays: MarineForecastDay[]) {
  const weekday = day.split(/\s+/)[0]?.toUpperCase();
  const marineDay = marineForecastDays.find((candidate) => {
    const candidateLabel = candidate.dayLabel === "TODAY"
      ? new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          timeZone: "Pacific/Honolulu",
        }).format(new Date()).toUpperCase()
      : candidate.dayLabel;
    return candidateLabel === weekday;
  });
  return {
    bumpEnergy: formatMarineForecastEnergy(marineDay?.bumpEnergy),
    groundswell: formatMarineForecastEnergy(marineDay?.groundswell),
    waveComponents: marineDay?.waveComponents ?? [],
  };
}

function formatMarineForecastEnergy(energy?: MarineForecastDay["bumpEnergy"]) {
  return {
    height: energy?.heightFt !== null && energy?.heightFt !== undefined ? `${energy.heightFt} ft` : "No data",
    meta:
      energy?.periodSec !== null && energy?.periodSec !== undefined
        ? `${energy.periodSec}s · ${energy.directionCardinal ?? "direction unavailable"}`
        : "not published",
  };
}

function formatForecastDayLabel(label: string, index = 0) {
  const normalized = label.trim().replace(/\s+/g, " ").toUpperCase();
  const weekday = getWeekdayToken(normalized);
  const date = getMarineForecastDate(weekday, index);
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    day: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(date);
  const dayLabel = weekday === "TODAY"
    ? new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Pacific/Honolulu" }).format(date).toUpperCase()
    : weekday.slice(0, 3);
  return `${dayLabel} ${dateLabel}`;
}

function getForecastCardLabel(label: string, index = 0) {
  return formatForecastDayLabel(label, index);
}

function getForecastDateLabel(label: string, index = 0) {
  const weekday = getWeekdayToken(label.trim().replace(/\s+/g, " ").toUpperCase());
  const date = getMarineForecastDate(weekday, index);
  return new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    day: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(date);
}

function getWeekdayToken(label: string) {
  return label.split(/\s+/)[0] ?? label;
}

function getMarineForecastDate(label: string, index: number, baseDate = getHawaiiTodayDate()) {
  const hawaiiToday = baseDate;
  if (label === "TODAY") return hawaiiToday;
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const target = weekdays.indexOf(label);
  if (target < 0) {
    const fallback = new Date(hawaiiToday);
    fallback.setUTCDate(fallback.getUTCDate() + index);
    return fallback;
  }
  const delta = (target - hawaiiToday.getUTCDay() + 7) % 7;
  const date = new Date(hawaiiToday);
  date.setUTCDate(date.getUTCDate() + delta);
  return date;
}

function getHawaiiDateFromInstant(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date(value))
    .reduce<Record<string, string>>((acc, part) => {
      if (part.type !== "literal") acc[part.type] = part.value;
      return acc;
    }, {});

  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12));
}

function getHawaiiTodayDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((acc, part) => {
      if (part.type !== "literal") acc[part.type] = part.value;
      return acc;
    }, {});

  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12));
}

function range(values: number[]) {
  if (!values.length) return "-";
  return formatWindRange(Math.min(...values), Math.max(...values));
}

function formatWindRange(min: number, max: number) {
  const roundedMin = Math.round(min);
  const roundedMax = Math.round(max);
  return roundedMin === roundedMax
    ? `${roundedMin} kt`
    : `${roundedMin}-${roundedMax} kt`;
}

function formatWindValue(value: number | null) {
  return value === null ? "-" : `${Math.round(value)} kt`;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(new Date(value));
}

function parseWind(value: string) {
  const direction = value.match(/^[A-Z]+/)?.[0] ?? "E";
  const speed =
    value.match(/[A-Z]+\s+([^G]+?kt)/)?.[1]?.trim() ??
    value.replace(direction, "").trim();
  const gust = value.match(/G(\d+)/)?.[1];
  return {
    direction,
    speed,
    gust: gust ? `${gust} kt` : "-",
  };
}

function cardinalToDegrees(direction: string) {
  const map: Record<string, number> = {
    N: 0,
    NNE: 23,
    NE: 45,
    ENE: 68,
    E: 90,
    ESE: 113,
    SE: 135,
    SSE: 158,
    S: 180,
    SSW: 203,
    SW: 225,
    WSW: 248,
    W: 270,
    WNW: 293,
    NW: 315,
    NNW: 338,
  };
  return map[direction] ?? 90;
}

function isKnownCardinalDirection(direction: string) {
  return /^(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)$/.test(direction);
}

function swellArrowDegrees(direction: string | null) {
  return direction && isKnownCardinalDirection(direction) ? cardinalToDegrees(direction) : null;
}

function getCardinalDirectionFromMeta(value: string) {
  return value
    .split("·")
    .map((part) => part.trim())
    .find(isKnownCardinalDirection)
    ?? null;
}

type ShoreConfig = {
  id: Shore;
  label: string;
  shortLabel: string;
  secondary: string;
  zone: Zone;
};

type ForecastRegionConfig = {
  id: ForecastRegion;
  label: string;
  zone: Zone;
};

function ShoreChip({
  shore,
  active,
  href,
}: {
  shore: Shore;
  active: boolean;
  href: string;
}) {
  const config = getShoreConfig(shore);
  return (
    <Link
      href={href}
      prefetch={false}
      className={
        active
          ? "shrink-0 whitespace-nowrap rounded-xl border border-selected bg-selected px-3 pb-2.5 pt-3 text-[0.68rem] font-semibold uppercase leading-none tracking-[0.12em] text-selected-foreground"
          : "shrink-0 whitespace-nowrap rounded-xl border border-border bg-card px-3 pb-2.5 pt-3 text-[0.68rem] font-semibold uppercase leading-none tracking-[0.12em] text-foreground transition hover:border-foreground/35 hover:text-foreground dark:border-border dark:bg-card dark:text-foreground dark:hover:border-foreground/35 dark:hover:text-foreground"
      }
    >
      {config.shortLabel}
    </Link>
  );
}

function getShoreConfig(shore: Shore): ShoreConfig {
  const configs: Record<Shore, ShoreConfig> = {
    north: { id: "north", label: "North Shore", shortLabel: "North Shore", secondary: "Windward", zone: "windward" },
    south: { id: "south", label: "South Side", shortLabel: "South Side", secondary: "Leeward", zone: "leeward" },
    west: { id: "west", label: "West Side", shortLabel: "West Side", secondary: "Leeward", zone: "leeward" },
  };
  return configs[shore];
}

function getForecastRegionConfig(region: ForecastRegion): ForecastRegionConfig {
  const configs: Record<ForecastRegion, ForecastRegionConfig> = {
    north: { id: "north", label: "North", zone: "windward" },
    south: { id: "south", label: "South", zone: "leeward" },
    east: { id: "east", label: "East", zone: "windward" },
    west: { id: "west", label: "West", zone: "leeward" },
  };
  return configs[region];
}

function getShoreOcean(snapshot: OceanConditionSnapshot, shore: Shore): ShoreOceanObservations {
  return snapshot.shoreObservations?.[shore] ?? snapshot.shoreObservations?.north ?? {
    shoreId: "north",
    label: "North Shore",
    buoyId: snapshot.route.stations.primaryBuoyId,
    wind: snapshot.wind,
    swell: snapshot.swell,
    groundswell: snapshot.groundswell,
    bumpEnergy: snapshot.bumpEnergy,
  };
}

function normalizeMode(activity: Activity): ObservationMode {
  if (activity === "downwind") return "shores";
  if (activity === "fishing") return "channels";
  return activity;
}

function getModeKicker(mode: ObservationMode, shore: ShoreConfig) {
  if (mode === "shores") return shore.secondary;
  if (mode === "channels") return "Inter-island";
  return "Launch / entry";
}

function getModeTitle(mode: ObservationMode, shore: ShoreConfig) {
  if (mode === "shores") return shore.label;
  if (mode === "channels") return "Channels";
  return "Harbors";
}

function getModeSubtitle(mode: ObservationMode, shore: ShoreConfig) {
  if (mode === "shores") {
    return `Live wind, bump energy, current, rain bands, and cameras for ${shore.label}.`;
  }
  if (mode === "channels") {
    return "Inter-island channels and offshore waters with wind, bump energy, current, and rain risk.";
  }
  return "Harbor wind, tide, current, visibility, vessel activity, and entry conditions.";
}

function normalizeZone(value: string | string[] | undefined): Zone {
  return value === "leeward" ? "leeward" : "windward";
}

function normalizeShore(value: string | string[] | undefined): Shore {
  if (Array.isArray(value)) return normalizeShore(value[0]);
  if (value === "south" || value === "west") return value;
  return "north";
}

function normalizeForecastRegion(value: string | string[] | undefined): ForecastRegion {
  if (Array.isArray(value)) return normalizeForecastRegion(value[0]);
  if (value === "south" || value === "east" || value === "west") return value;
  return "north";
}

function normalizeChannel(value: string | string[] | undefined): Channel {
  if (value === "kaiwi" || value === "alenuihaha" || value === "offshore-waters") return value;
  return "pailolo";
}

function normalizeHarbor(value: string | string[] | undefined): Harbor {
  if (value === "maalaea-harbor" || value === "lahaina-harbor") return value;
  return "kahului-harbor";
}

export { normalizeChannel, normalizeForecastRegion, normalizeHarbor, normalizeShore, normalizeZone };

function buildFallbackForecast(zone: Zone) {
  const windward = [
    {
      wind: "ENE 20-25 kt",
      swell: "5-6 ft @ 10s ENE",
      rain: "25%",
      read: "Trades active. Watch passing windward showers.",
    },
    {
      wind: "E 18-24 kt",
      swell: "4-6 ft @ 9s E",
      rain: "30%",
      read: "Similar trades with moderate wind texture.",
    },
    {
      wind: "ESE 14-20 kt",
      swell: "3-5 ft @ 10s E",
      rain: "20%",
      read: "Slightly lighter wind, cleaner water possible.",
    },
    {
      wind: "E 16-22 kt",
      swell: "4-5 ft @ 9s E",
      rain: "28%",
      read: "Trades rebuild with active wind-sea texture.",
    },
    {
      wind: "ENE 18-24 kt",
      swell: "5-6 ft @ 10s ENE",
      rain: "32%",
      read: "Windward showers possible with stronger trade flow.",
    },
  ];
  const leeward = [
    {
      wind: "ESE 10-16 kt",
      swell: "2-4 ft @ 12s SSW",
      rain: "15%",
      read: "Lighter leeward wind with afternoon texture.",
    },
    {
      wind: "E 12-18 kt",
      swell: "2-3 ft @ 11s S",
      rain: "20%",
      read: "Moderate trades wrapping leeward.",
    },
    {
      wind: "SE 8-14 kt",
      swell: "2-3 ft @ 13s SSW",
      rain: "15%",
      read: "Lighter wind, cleaner morning window possible.",
    },
    {
      wind: "ESE 12-18 kt",
      swell: "2-4 ft @ 12s S",
      rain: "18%",
      read: "Leeward texture increases as trades wrap around.",
    },
    {
      wind: "E 14-20 kt",
      swell: "2-3 ft @ 11s SSW",
      rain: "22%",
      read: "Moderate trades with passing cloud bands.",
    },
  ];
  const maalaea = leeward.map((day) => ({
    ...day,
    wind: day.wind.replace(/^ESE|^SE/, "ENE"),
    read: day.read.replace(/leeward/gi, "Maalaea").replace(/Leeward/g, "Maalaea"),
  }));
  const source = zone === "windward" ? windward : zone === "maalaea" ? maalaea : leeward;
  const hawaiiToday = getHawaiiTodayDate();

  return source.map((day, index) => ({
    ...day,
    day: new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Pacific/Honolulu",
    }).format(
      addHawaiiDays(hawaiiToday, index),
    ).replace(",", "").toUpperCase(),
  }));
}

function addHawaiiDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
