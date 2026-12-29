import type { ChannelForecastObservation, MarineForecastDay, MarineForecastEnergy, SourceMeta, WindObservation } from "./types";

const CWF_URL =
  "https://forecast.weather.gov/product.php?site=HFO&issuedby=HFO&product=CWF&format=txt&version=1&glossary=0";
const CWF_FETCH_TIMEOUT_MS = 4500;

const ZONES = {
  windward: "PHZ117",
  leeward: "PHZ118",
  maalaea: "PHZ119",
} as const;
const CHANNEL_ZONES = {
  pailolo: { zoneId: "PHZ120", displayName: "Pailolo" },
  kaiwi: { zoneId: "PHZ116", displayName: "Kaiwi" },
  alenuihaha: { zoneId: "PHZ121", displayName: "Alenuihaha" },
} as const;

type MarineZone = keyof typeof ZONES;

export type CoastalWaveDetail = {
  directionCardinal: string | null;
  heightFt: number;
  periodSec: number;
};

export function parseTodayWaveDetails(text: string, zoneId: string): CoastalWaveDetail[] {
  const section = text.match(new RegExp(`${zoneId}-[\\s\\S]*?\\n\\s*\\$\\$`))?.[0];
  if (!section) return [];
  const today = section
    .split(/\n\s*\.(?=[A-Z][A-Z ]+\.\.\.)/)
    .map((entry) => entry.match(/^(TODAY)\.\.\.([\s\S]*)/i)?.[2] ?? null)
    .find((body): body is string => Boolean(body));
  if (!today) return [];
  const detail = today.match(/Wave\s+Detail:\s*([\s\S]*)/i)?.[1] ?? "";
  return [...detail.matchAll(/([a-z]+(?:\s+[a-z]+)?)\s+(\d+(?:\.\d+)?)\s+(?:feet|foot)\s+at\s+(\d+)\s+seconds?/gi)]
    .map((match) => ({
      directionCardinal: normalizeDirection(match[1]),
      heightFt: Number.parseFloat(match[2]),
      periodSec: Number.parseInt(match[3], 10),
    }))
    .filter((wave) => Number.isFinite(wave.heightFt) && Number.isFinite(wave.periodSec));
}

export async function getMauiTodayWaveDetails(): Promise<{ PHZ117: CoastalWaveDetail[]; PHZ118: CoastalWaveDetail[] }> {
  const empty = { PHZ117: [], PHZ118: [] };
  try {
    const response = await fetch(CWF_URL, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(CWF_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return empty;
    const text = htmlToText(await response.text());
    return {
      PHZ117: parseTodayWaveDetails(text, "PHZ117"),
      PHZ118: parseTodayWaveDetails(text, "PHZ118"),
    };
  } catch {
    return empty;
  }
}

export async function getMauiMarineForecastDays(): Promise<
  Record<MarineZone, MarineForecastDay[]>
> {
  try {
    const response = await fetch(CWF_URL, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(CWF_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`NWS CWF failed with ${response.status}`);

    const fetchedAt = new Date().toISOString();
    return parseMauiMarineForecastProduct(await response.text(), fetchedAt);
  } catch {
    return { windward: [], leeward: [], maalaea: [] };
  }
}

export function parseMauiMarineForecastProduct(html: string, fetchedAt: string) {
  const text = htmlToText(html);
  const issuedAt = parseIssuedAt(text);
  return {
    windward: parseZone(text, ZONES.windward, createZoneSource("Maui County Windward Waters", ZONES.windward, fetchedAt, issuedAt)),
    leeward: parseZone(text, ZONES.leeward, createZoneSource("Maui County Leeward Waters", ZONES.leeward, fetchedAt, issuedAt)),
    maalaea: parseZone(text, ZONES.maalaea, createZoneSource("Maalaea Bay", ZONES.maalaea, fetchedAt, issuedAt)),
  };
}

function createZoneSource(displayName: string, zoneId: string, fetchedAt: string, issuedAt: string | null): SourceMeta {
  return {
    source: `NWS Honolulu Coastal Waters Forecast · ${displayName}`,
    status: "live",
    stationId: zoneId,
    sourceUrl: `https://forecast.weather.gov/MapClick.php?TextType=1&zoneid=${zoneId}`,
    fetchedAt,
    observedAt: issuedAt ?? undefined,
  };
}

export async function getChannelForecastObservations(): Promise<Record<keyof typeof CHANNEL_ZONES, ChannelForecastObservation>> {
  const fetchedAt = new Date().toISOString();
  try {
    const response = await fetch(CWF_URL, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(CWF_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`NWS CWF failed with ${response.status}`);

    const text = htmlToText(await response.text());
    const issuedAt = parseIssuedAt(text);
    return Object.fromEntries(
      Object.entries(CHANNEL_ZONES).map(([channelId, config]) => [
        channelId,
        parseChannelForecast(text, channelId as keyof typeof CHANNEL_ZONES, config, fetchedAt, issuedAt),
      ]),
    ) as Record<keyof typeof CHANNEL_ZONES, ChannelForecastObservation>;
  } catch (error) {
    return Object.fromEntries(
      Object.entries(CHANNEL_ZONES).map(([channelId, config]) => [
        channelId,
        createUnavailableChannelForecast(channelId as keyof typeof CHANNEL_ZONES, config, fetchedAt, error),
      ]),
    ) as Record<keyof typeof CHANNEL_ZONES, ChannelForecastObservation>;
  }
}

function parseZone(text: string, zoneId: string, source: SourceMeta): MarineForecastDay[] {
  const section = text.match(new RegExp(`${zoneId}-[\\s\\S]*?\\n\\s*\\$\\$`))?.[0];
  if (!section) return [];

  const periods = section
    .split(/\n\s*\.(?=[A-Z][A-Z ]+\.\.\.)/)
    .map((entry) => entry.match(/^([A-Z ]+)\.\.\.([\s\S]*)/)?.slice(1))
    .filter((entry): entry is [string, string] => Boolean(entry))
    .slice(0, 8)
    .map(([dayLabel, body]) => {
      const waveComponents = parseWaveComponents(body);
      const period = {
        dayLabel: dayLabel.trim(),
        seas: parseSeasSummary(body),
        summary: parseMarinePeriodSummary(body),
        wind: parseForecastWind(body, source),
        bumpEnergy: strongestEnergy(waveComponents.filter((wave) => wave.periodSec >= 1 && wave.periodSec <= 9)),
        groundswell: strongestEnergy(waveComponents.filter((wave) => wave.periodSec >= 10)),
        waveComponents,
        rainSummary: parseRainSummary(body),
        source,
      };
      assertMarinePeriodIntegrity(body, period);
      return period;
    });

  assertMarineZoneIntegrity(zoneId, periods);
  return periods;
}

function parseChannelForecast(
  text: string,
  channelId: keyof typeof CHANNEL_ZONES,
  config: (typeof CHANNEL_ZONES)[keyof typeof CHANNEL_ZONES],
  fetchedAt: string,
  issuedAt: string | null,
): ChannelForecastObservation {
  const section = text.match(new RegExp(`${config.zoneId}-[\\s\\S]*?\\n\\s*\\$\\$`))?.[0];
  const body = section?.match(/(?:^|\n)\s*\.(?!\.)[A-Z][A-Z ]*\.\.\.([\s\S]*?)(?=\n\s*\.(?!\.)[A-Z][A-Z ]*\.\.\.|\n\s*\$\$)/i)?.[1] ?? null;
  if (!body) return createUnavailableChannelForecast(channelId, config, fetchedAt, new Error(`${config.zoneId} forecast unavailable`));

  const source: SourceMeta = {
    source: `NWS Honolulu Coastal Waters Forecast · ${config.displayName}`,
    status: "stale",
    stationId: config.zoneId,
    sourceUrl: CWF_URL,
    fetchedAt,
    observedAt: issuedAt ?? undefined,
  };
  const wind = parseForecastWind(body, source);
  const waveComponents = parseWaveComponents(body);
  const bumpEnergy = strongestEnergy(waveComponents.filter((wave) => wave.periodSec >= 1 && wave.periodSec <= 9));

  return {
    channelId,
    displayName: config.displayName,
    wind,
    seas: parseSeasSummary(body),
    bumpEnergy,
    waveComponents,
    rainSummary: parseRainSummary(body),
    forecastDays: parseZone(text, config.zoneId, source),
  };
}

function parseForecastWind(body: string, source: SourceMeta): WindObservation {
  const windSentence = body.match(/[^.]*\bwinds?\b[^.]*\./i)?.[0]
    ?? body.match(/[^.]*\bwinds?\b[^.]*/i)?.[0]
    ?? "";
  const initialDirection = windSentence.match(/([a-z]+(?:\s+[a-z]+)?)\s+winds?\b/i)?.[1] ?? null;
  const transitionDirection = windSentence.match(
    /(?:becoming|backing\s+to|veering\s+to)\s+([a-z]+(?:\s+[a-z]+)?)(?=\s+(?:\d|to\b|around\b))/i,
  )?.[1] ?? null;
  const normalizedTransition = transitionDirection ? normalizeDirection(transitionDirection) : null;
  const normalizedInitial = initialDirection && initialDirection.toLowerCase() !== "variable"
    ? normalizeDirection(initialDirection)
    : null;
  const directionCardinal = normalizedTransition && isCardinalDirection(normalizedTransition)
    ? normalizedTransition
    : normalizedInitial;
  const speeds = [...windSentence.matchAll(/\d+(?:\.\d+)?/g)]
    .map((value) => Number.parseFloat(value[0]));
  const speedKt = speeds.length ? Math.max(...speeds) : null;
  const speedRangeKt = speeds.length >= 2 ? ([Math.min(...speeds), Math.max(...speeds)] as [number, number]) : null;
  const gustKt = body.match(/gusts?\s+(?:up\s+)?to\s+(\d+(?:\.\d+)?)\s+knots?/i)?.[1];
  return {
    speedKt,
    gustKt: gustKt ? Number.parseFloat(gustKt) : null,
    speedRangeKt,
    directionDeg: directionCardinal ? cardinalToDegrees(directionCardinal) : null,
    directionCardinal,
    source,
  };
}

function assertMarinePeriodIntegrity(body: string, period: MarineForecastDay) {
  const normalized = body.replace(/\s+/g, " ");
  const hasStormPlaceholder = /(?:tropical storm|hurricane) conditions possible/i.test(normalized);
  if (/\bwinds?\b/i.test(normalized) && !hasStormPlaceholder && period.wind.speedKt === null) {
    throw new Error(`Marine wind parse failed for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  if (/\bseas?\b/i.test(normalized) && !period.seas) {
    throw new Error(`Marine seas parse failed for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  if (/Wave\s+Detail:/i.test(normalized)
    && period.bumpEnergy.heightFt === null
    && period.groundswell.heightFt === null) {
    throw new Error(`Marine wave detail parse failed for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  if (/\b(?:rain|showers?|thunderstorms?)\b/i.test(normalized) && !period.rainSummary) {
    throw new Error(`Marine weather parse failed for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }

  const numericValues = [
    period.wind.speedKt,
    period.wind.gustKt,
    period.bumpEnergy.heightFt,
    period.bumpEnergy.periodSec,
    period.groundswell.heightFt,
    period.groundswell.periodSec,
  ].filter((value): value is number => value !== null);
  if (numericValues.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error(`Invalid marine value for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  if ((period.wind.speedKt ?? 0) > 100 || (period.wind.gustKt ?? 0) > 150) {
    throw new Error(`Implausible marine wind for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  const seaValues = period.seas
    ? [...period.seas.matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number.parseFloat(match[0]))
    : [];
  if (seaValues.some((value) => value > 60)) {
    throw new Error(`Implausible sea height for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  const cardinalValues = [
    period.wind.directionCardinal,
    period.bumpEnergy.directionCardinal,
    period.groundswell.directionCardinal,
  ].filter((value): value is string => Boolean(value));
  if (cardinalValues.some((value) => !isCardinalDirection(value))) {
    throw new Error(`Invalid marine direction for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
  }
  for (const energy of [period.bumpEnergy, period.groundswell]) {
    if ((energy.heightFt ?? 0) > 60 || (energy.periodSec ?? 0) > 30) {
      throw new Error(`Implausible wave component for ${period.source.stationId ?? "unknown zone"} ${period.dayLabel}`);
    }
  }
}

function assertMarineZoneIntegrity(zoneId: string, periods: MarineForecastDay[]) {
  if (periods.length < 4) throw new Error(`Insufficient marine periods parsed for ${zoneId}`);
  const labels = periods.map((period) => period.dayLabel);
  if (new Set(labels).size !== labels.length) {
    throw new Error(`Duplicate marine periods parsed for ${zoneId}`);
  }
  if (periods.some((period) => period.source.stationId !== zoneId)) {
    throw new Error(`Marine source mismatch for ${zoneId}`);
  }

  const issuedAt = periods[0]?.source.observedAt;
  let previousWeekday = issuedAt ? getHawaiiWeekdayIndex(issuedAt) : null;
  for (const period of periods) {
    const token = period.dayLabel.trim().split(/\s+/)[0]?.toUpperCase();
    const weekday = token === "TODAY" || token === "TONIGHT"
      ? issuedAt ? getHawaiiWeekdayIndex(issuedAt) : previousWeekday
      : getWeekdayIndex(token);
    if (weekday === null || previousWeekday === null) {
      previousWeekday = weekday;
      continue;
    }
    const delta = (weekday - previousWeekday + 7) % 7;
    if (delta > 1) {
      throw new Error(`Marine calendar gap for ${zoneId}: ${period.dayLabel}`);
    }
    previousWeekday = weekday;
  }
}

function getWeekdayIndex(value: string | undefined) {
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const index = value ? weekdays.indexOf(value) : -1;
  return index >= 0 ? index : null;
}

function getHawaiiWeekdayIndex(value: string) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Pacific/Honolulu",
  }).format(new Date(value)).toUpperCase();
  return getWeekdayIndex(weekday);
}

function parseSeasSummary(body: string) {
  return body.match(/Seas\s+([^.]*)\./i)?.[1]?.trim().replace(/\s+/g, " ") ?? null;
}

function isCardinalDirection(value: string) {
  return /^(?:N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)$/.test(value);
}

function parseMarinePeriodSummary(body: string) {
  const cleaned = body.replace(/\s+/g, " ").trim();
  return cleaned.match(/Tropical storm conditions possible\./i)?.[0]
    ?? cleaned.match(/Hurricane conditions possible\./i)?.[0]
    ?? cleaned.match(/[^.?!]+[.?!]/)?.[0]?.trim()
    ?? null;
}

function createUnavailableChannelForecast(
  channelId: keyof typeof CHANNEL_ZONES,
  config: (typeof CHANNEL_ZONES)[keyof typeof CHANNEL_ZONES],
  fetchedAt: string,
  error: unknown,
): ChannelForecastObservation {
  const source: SourceMeta = {
    source: `NWS Honolulu Coastal Waters Forecast · ${config.displayName}`,
    status: "missing",
    stationId: config.zoneId,
    sourceUrl: CWF_URL,
    fetchedAt,
    error: error instanceof Error ? error.message : "Unknown channel forecast error",
  };
  return {
    channelId,
    displayName: config.displayName,
    wind: { speedKt: null, gustKt: null, directionDeg: null, directionCardinal: null, source },
    seas: null,
    bumpEnergy: { heightFt: null, periodSec: null, directionCardinal: null },
    waveComponents: [],
    rainSummary: null,
    forecastDays: [],
  };
}

function parseWaveComponents(body: string): Array<MarineForecastEnergy & { heightFt: number; periodSec: number }> {
  const detail = body.match(/Wave\s+Detail:\s*([\s\S]*)/i)?.[1] ?? "";
  return [...detail.matchAll(/([a-z]+(?:\s+[a-z]+)?)\s+(\d+(?:\.\d+)?)\s+feet?\s+at\s+(\d+)\s+seconds?/gi)]
    .map((match) => ({
      directionCardinal: normalizeDirection(match[1]),
      heightFt: Number.parseFloat(match[2]),
      periodSec: Number.parseInt(match[3], 10),
    }))
    .filter((wave) => Number.isFinite(wave.heightFt) && Number.isFinite(wave.periodSec));
}

function strongestEnergy(components: Array<MarineForecastEnergy & { heightFt: number; periodSec: number }>): MarineForecastEnergy {
  return (
    [...components].sort((a, b) => b.heightFt - a.heightFt || b.periodSec - a.periodSec)[0] ?? {
      heightFt: null,
      periodSec: null,
      directionCardinal: null,
    }
  );
}

function parseRainSummary(body: string) {
  const weatherSentence = body
    .split(/\.(?:\s+|$)/)
    .map((sentence) => sentence.trim().replace(/\s+/g, " "))
    .find((sentence) => /\b(?:rain|showers?|thunderstorms?)\b/i.test(sentence));

  return weatherSentence || null;
}

function normalizeDirection(value: string) {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ").replace(/^and\s+/, "");
  const directions: Record<string, string> = {
    north: "N",
    "north northeast": "NNE",
    northeast: "NE",
    "east northeast": "ENE",
    east: "E",
    "east southeast": "ESE",
    southeast: "SE",
    "south southeast": "SSE",
    south: "S",
    "south southwest": "SSW",
    southwest: "SW",
    "west southwest": "WSW",
    west: "W",
    "west northwest": "WNW",
    northwest: "NW",
    "north northwest": "NNW",
  };
  return directions[normalized] ?? value.trim().toUpperCase();
}

function cardinalToDegrees(cardinal: string) {
  const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = directions.indexOf(cardinal.toUpperCase());
  return index >= 0 ? index * 22.5 : null;
}

function parseIssuedAt(text: string) {
  const match = text.match(/(\d{1,2}:\d{2}|\d{3,4})\s+(AM|PM)\s+HST\s+\w+\s+([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{4})/i);
  if (!match) return null;
  const rawTime = match[1].includes(":")
    ? match[1]
    : `${match[1].slice(0, -2) || "0"}:${match[1].slice(-2)}`;
  return new Date(`${match[3]} ${match[4]}, ${match[5]} ${rawTime} ${match[2]} GMT-1000`).toISOString();
}

function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:pre|p|div|tr|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}
