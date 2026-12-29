export type DisplaySourceLike = {
  source: string;
  status: string;
  stationId?: string;
  sourceUrl?: string;
  freshnessMinutes?: number;
  observedAt?: string;
  fetchedAt?: string;
};

const STATION_DISPLAY_NAMES: Record<string, string> = {
  "51205": "Pauwela",
  "51201": "Waimea Bay",
  "51213": "Lanai Offshore",
  "51001": "Open Ocean NW",
  "51000": "Northern Hawaii",
  "51002": "Southwest Hawaii",
  "51004": "Southeast Hawaii",
  "51wh0": "Offshore North",
  "DD-FAD": "Opana Point",
  KLIH1: "Kahului Harbor",
  "1615680": "Kahului tide",
  TPT2797: "Kihei tide",
  TPT2799: "Lahaina tide",
  PHOG: "Kahului Airport",
  PHZ117: "Maui windward waters",
  PHZ118: "Maui leeward waters",
  PHZ119: "Maalaea Bay",
  PHZ116: "Kaiwi Channel",
  PHZ120: "Pailolo Channel",
  PHZ121: "Alenuihaha Channel",
  "nws-grid-kihei-coastal-grid": "Kihei",
  "nws-grid-lahaina-coastal-grid": "Lahaina",
  "nws-grid-kanaha-coastal-grid": "Kanaha",
  "nws-grid-maalaea-harbor": "Maalaea Harbor",
  "nws-grid-lahaina-harbor": "Lahaina Harbor",
  "nws-grid-mala-ramp": "Mala Ramp",
  HAI1121_28: "Alalakeiki Channel",
  HAI1119_29: "Auau Channel",
  "pacioos-roms-maliko": "North Shore current",
  "pacioos-roms-maliko-north-shore": "North Shore current",
  "pacioos-roms-pailolo": "Pailolo current",
  "pacioos-roms-kaiwi": "Kaiwi current",
  "pacioos-roms-alenuihaha": "Alenuihaha current",
  "no-live-current-station": "Current",
};

export function getSourceDisplayName(source: DisplaySourceLike) {
  const stationId = source.stationId?.trim();
  if (stationId) {
    const mapped = STATION_DISPLAY_NAMES[stationId] ?? STATION_DISPLAY_NAMES[stationId.toLowerCase()];
    if (mapped) return mapped;
    if (stationId.startsWith("nws-grid-")) return humanizeNwsGridStation(stationId);
    if (stationId.startsWith("pacioos-roms-")) return humanizeCurrentModelStation(stationId);
    if (/^PHZ\d+$/i.test(stationId)) return "Marine forecast waters";
    if (/^HAI\d+/i.test(stationId)) return "Channel current";
    if (/^TPT\d+/i.test(stationId)) return "Tide station";
    if (/^\d{5}$/.test(stationId)) return "Offshore buoy";
  }

  return getCompactSourceName(source.source);
}

export function getForecastMarineZoneLabel(zone: "windward" | "leeward" | "maalaea") {
  if (zone === "maalaea") return "Maalaea Bay";
  if (zone === "leeward") return "Maui leeward waters";
  return "Maui windward waters";
}

export function getForecastSwellZoneLabel(zone: "windward" | "leeward" | "maalaea") {
  return `Swell · ${getForecastMarineZoneLabel(zone)}`;
}

export function getCurrentSourceLabel(source: DisplaySourceLike) {
  if (source.status === "live") return getSourceDisplayName(source);
  if (source.source.includes("PacIOOS")) return "Ocean current model";
  if (source.source.includes("current prediction") && source.status === "stale") {
    return `${getSourceDisplayName(source)} · tide-based estimate`;
  }
  if (source.status === "missing" || source.status === "error") return "No live current data";
  return "Current estimate";
}

export function getPauwelaProxyNote() {
  return "Pauwela buoy offline · Waimea Bay reading";
}

export function getForecastFallbackNote(inactiveSourceName: string) {
  return `${inactiveSourceName} buoy offline · forecast`;
}

export function getChannelCurrentDetail(hasCurrent: boolean, trend: string) {
  if (!hasCurrent) return "Current model unavailable";
  return `${trend} · ocean current model`;
}

function getCompactSourceName(source: string) {
  const normalized = source.toLowerCase();
  if (normalized.includes("pacioos")) return "Ocean current model";
  if (normalized.includes("coastal waters") || normalized.includes("cwf")) return "Coastal waters forecast";
  if (normalized.includes("nws hourly") || normalized.includes("nws coastal")) return "Weather Service";
  if (normalized.includes("nws")) return "Weather Service";
  if (normalized.includes("ndbc")) return "Buoy";
  if (normalized.includes("co-ops")) return "Tide station";
  if (normalized.includes("metar") || normalized.includes("aviation")) return "Airport observation";
  return "Source";
}

function humanizeNwsGridStation(stationId: string) {
  const slug = stationId
    .replace(/^nws-grid-/, "")
    .replace(/-coastal-grid$/, "")
    .replace(/-harbor$/, " harbor")
    .replace(/-/g, " ")
    .trim();
  return titleCase(slug) || "Local forecast";
}

function humanizeCurrentModelStation(stationId: string) {
  const slug = stationId.replace(/^pacioos-roms-/, "").replace(/-/g, " ").trim();
  return slug ? `${titleCase(slug)} current` : "Ocean current model";
}

function titleCase(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
