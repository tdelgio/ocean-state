/**
 * 7:00 HST daily note.
 *
 * Observed values come only from live buoy readings passed in by the caller.
 * The projected part is a persistence estimate, not a weather-model forecast:
 * swell height decays slightly through the day, period and direction stay put,
 * and wind follows a documented Maui trade-wind diurnal bump (lighter in the
 * early morning, stronger by mid-afternoon) applied to the current reading.
 *
 * Limitations: this ignores fronts, a trade-wind collapse, showers, and the
 * difference between an offshore buoy and the shore. Direction is held constant.
 * If Pauwela (51205) or Lanai (51213) has no live row, the note uses the next
 * buoy that does (51001 is open ocean and can differ from Maui nearshore).
 *
 * Maliko Downwind Run, aligned with the app route ideal of about 75° ± 35°
 * (east-northeast trades) and the product bands below:
 * - favorable: direction in that window and 18-30 kn
 * - regular: same direction and 14 kn up to but not including 18 kn
 * - difícil: anything else, including a usable speed from the wrong direction
 */

export type BuoyId = "51205" | "51213" | "51001";

export type BuoyReading = {
  id: BuoyId;
  windKt: number | null;
  gustKt: number | null;
  windDeg: number | null;
  windCardinal: string | null;
  swellM: number | null;
  swellPeriodS: number | null;
  swellDeg: number | null;
  swellCardinal: string | null;
};

export type MalikoLevel = "good" | "fair" | "poor" | "unknown";
export type ShoreState = "activo" | "tranquilo" | "sin dato";

export type DaySlotId = "manana" | "mediodia" | "tarde";

export type DaySlot = {
  id: DaySlotId;
  label: string;
  hours: string;
  estimate: true;
  windKt: [number, number] | null;
  gustKt: [number, number] | null;
  windCardinal: string | null;
  swellM: number | null;
  swellPeriodS: number | null;
  swellCardinal: string | null;
  maliko: MalikoLevel;
  shores: { north: ShoreState; south: ShoreState; west: ShoreState };
};

export type DailyNote = {
  send: boolean;
  title: string;
  body: string;
  url: string;
  observedFrom: BuoyId | null;
  slots: DaySlot[];
};

const PREFERRED: BuoyId[] = ["51205", "51213", "51001"];

const SLOT_DEFS: Array<{ id: DaySlotId; label: string; hours: string; wind: [number, number]; swell: number }> = [
  { id: "manana", label: "Mañana", hours: "7-11", wind: [0.95, 1.05], swell: 1 },
  { id: "mediodia", label: "Mediodía", hours: "11-14", wind: [1.08, 1.22], swell: 0.97 },
  { id: "tarde", label: "Tarde", hours: "14-18", wind: [1.18, 1.38], swell: 0.93 },
];

const MALIKO_DIRECTION_MIN = 40;
const MALIKO_DIRECTION_MAX = 110;

export function selectObservedBuoy(readings: BuoyReading[]): BuoyReading | null {
  for (const id of PREFERRED) {
    const reading = readings.find((item) => item.id === id);
    if (reading && hasObservedData(reading)) return reading;
  }
  return null;
}

export function malikoLevel(windKt: number | null, windDeg: number | null): MalikoLevel {
  if (windKt === null || windDeg === null) return "unknown";
  if (!inRange(windDeg, MALIKO_DIRECTION_MIN, MALIKO_DIRECTION_MAX)) return "poor";
  if (windKt >= 18 && windKt <= 30) return "good";
  if (windKt >= 14 && windKt < 18) return "fair";
  return "poor";
}

export function buildDailyNote(readings: BuoyReading[]): DailyNote {
  const observed = selectObservedBuoy(readings);
  const title = "Ocean State · Maui 7:00";
  const url = "/home?shore=north";
  if (!observed) {
    return { send: false, title, body: "", url, observedFrom: null, slots: [] };
  }

  const slots = SLOT_DEFS.map((slot) => buildSlot(observed, slot));
  const body = composeBody(observed, slots);
  return {
    send: true,
    title,
    body,
    url,
    observedFrom: observed.id,
    slots,
  };
}

function buildSlot(
  observed: BuoyReading,
  slot: (typeof SLOT_DEFS)[number],
): DaySlot {
  const windKt = observed.windKt === null ? null : scaleRange(observed.windKt, slot.wind);
  const gustKt =
    windKt && observed.windKt
      ? scaleRange(observed.windKt, slot.wind, observed.gustKt && observed.gustKt > 0 ? observed.gustKt / observed.windKt : 1.25)
      : null;
  const swellM = observed.swellM === null ? null : round1(observed.swellM * slot.swell);
  const windMid = windKt ? (windKt[0] + windKt[1]) / 2 : null;
  return {
    id: slot.id,
    label: slot.label,
    hours: slot.hours,
    estimate: true,
    windKt,
    gustKt,
    windCardinal: observed.windCardinal,
    swellM,
    swellPeriodS: observed.swellPeriodS,
    swellCardinal: observed.swellCardinal,
    maliko: malikoLevel(windMid, observed.windDeg),
    shores: shoreStates(observed.swellM === null ? null : swellM, observed.swellDeg, windMid, observed.windDeg),
  };
}

function composeBody(observed: BuoyReading, slots: DaySlot[]) {
  const measured = measuredSentence(observed);
  const afternoon = slots[2];
  const morning = slots[0];
  const estimate = estimateSentence(observed, morning, afternoon);
  let body = `${measured} ${estimate}`;
  const north = afternoon?.shores.north;
  if (north === "activo" && body.length + 22 <= 200) {
    body = `${body}; North Shore activo`;
  }
  return body;
}

function measuredSentence(observed: BuoyReading) {
  const parts: string[] = [];
  if (observed.windKt !== null && observed.windCardinal) {
    const gust = observed.gustKt !== null ? ` (ráfagas ${Math.round(observed.gustKt)})` : "";
    parts.push(`viento ${observed.windCardinal} ${Math.round(observed.windKt)} kn${gust}`);
  }
  if (observed.swellM !== null && observed.swellCardinal && observed.swellPeriodS !== null) {
    parts.push(`oleaje ${observed.swellCardinal} ${meters(observed.swellM)} m a ${Math.round(observed.swellPeriodS)} s`);
  }
  return `Medido ahora: ${parts.join(", ")}.`;
}

function estimateSentence(observed: BuoyReading, morning: DaySlot, afternoon: DaySlot) {
  const bits: string[] = [];
  if (afternoon.windKt && afternoon.windCardinal) {
    const [min, max] = afternoon.windKt;
    const rising = observed.windKt !== null && min > Math.round(observed.windKt);
    bits.push(`viento ${afternoon.windCardinal} ${rising ? "subiendo a " : ""}${min}-${max} kn a la tarde`);
  }
  bits.push(malikoPhrase(morning.maliko, afternoon.maliko));
  return `Estimado: ${bits.join("; ")}.`;
}

function malikoPhrase(morning: MalikoLevel, afternoon: MalikoLevel) {
  const improves =
    (morning === "poor" || morning === "fair" || morning === "unknown") &&
    (afternoon === "fair" || afternoon === "good") &&
    afternoon !== morning;
  if (improves) return "Maliko mejor después del mediodía";
  if (afternoon === "good") return "Maliko favorable";
  if (afternoon === "fair") return "Maliko regular";
  if (afternoon === "poor") return "Maliko difícil";
  return "Maliko sin dato";
}

function shoreStates(swellM: number | null, swellDeg: number | null, windKt: number | null, windDeg: number | null): DaySlot["shores"] {
  return {
    north: swellState(swellM, swellDeg, 320, 70, 0.8),
    south: swellState(swellM, swellDeg, 140, 220, 0.8),
    west:
      swellState(swellM, swellDeg, 220, 320, 0.6) === "activo" ||
      (windKt !== null && windKt >= 12 && windDeg !== null && inRange(windDeg, MALIKO_DIRECTION_MIN, MALIKO_DIRECTION_MAX))
        ? "activo"
        : swellM === null && windKt === null
          ? "sin dato"
          : "tranquilo",
  };
}

function swellState(height: number | null, direction: number | null, start: number, end: number, minimum: number): ShoreState {
  if (height === null || direction === null) return "sin dato";
  if (height >= minimum && inRange(direction, start, end)) return "activo";
  return "tranquilo";
}

function hasObservedData(reading: BuoyReading) {
  return (reading.windKt !== null && reading.windCardinal !== null) || (reading.swellM !== null && reading.swellCardinal !== null && reading.swellPeriodS !== null);
}

function scaleRange(base: number, factors: [number, number], extra = 1): [number, number] {
  const min = Math.max(1, Math.round(base * factors[0] * extra));
  const max = Math.max(min + 1, Math.round(base * factors[1] * extra));
  return [min, max];
}

function inRange(degrees: number, start: number, end: number) {
  const value = ((degrees % 360) + 360) % 360;
  const from = ((start % 360) + 360) % 360;
  const to = ((end % 360) + 360) % 360;
  if (from <= to) return value >= from && value <= to;
  return value >= from || value <= to;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function meters(value: number) {
  return value.toFixed(1).replace(".", ",");
}

/**
 * English 4-shore daily forecast for the 7:00 HST push.
 * Surf height is the NOAA SRF Honolulu "Today AM" face height.
 * Swell direction and period come from the NOAA CWF "Today" Wave Detail
 * components in that shore's zone: PHZ117 for North and East, PHZ118 for
 * South and West. A component can reach a shore when it is within 90° of
 * the direction that shore faces. A component within 45° is facing the
 * shore and is used ahead of a taller component that only wraps in. When
 * nothing in the zone can reach the shore, direction and period are omitted.
 * Wind is the NWS hourly forecast for today's daytime hours in HST (06:00
 * through the hour starting before 18:00). No Maliko line.
 */

export type ShoreId = "north" | "south" | "west" | "east";

export type WaveComponent = {
  directionCardinal: string | null;
  heightFt: number;
  periodSec: number;
};

export type DaytimeWindSample = {
  startTime: string;
  windSpeedKt: number | null;
  windDirectionCardinal: string | null;
};

export type ShoreForecastInput = {
  shore: ShoreId;
  surfRangeFt: string | null;
  swellCardinal: string | null;
  swellPeriodS: number | null;
  waves?: WaveComponent[];
  windCardinal: string | null;
  windMinKt: number | null;
  windMaxKt: number | null;
};

export type ShoreForecastNote = {
  send: boolean;
  title: string;
  body: string;
  url: string;
  shores: ShoreForecastInput[];
};

const SHORE_ORDER: ShoreId[] = ["north", "south", "west", "east"];
const SHORE_LABEL: Record<ShoreId, string> = {
  north: "North",
  south: "South",
  west: "West",
  east: "East",
};
const SHORE_FACING_DEG: Record<ShoreId, number> = {
  north: 0,
  east: 90,
  south: 180,
  west: 270,
};
const CARDINAL_DEG: Record<string, number> = {
  N: 0,
  NNE: 22.5,
  NE: 45,
  ENE: 67.5,
  E: 90,
  ESE: 112.5,
  SE: 135,
  SSE: 157.5,
  S: 180,
  SSW: 202.5,
  SW: 225,
  WSW: 247.5,
  W: 270,
  WNW: 292.5,
  NW: 315,
  NNW: 337.5,
};
const FACING_LIMIT_DEG = 45;
const WRAP_LIMIT_DEG = 90;

function directionDistance(bearingDeg: number, facingDeg: number) {
  const delta = Math.abs(bearingDeg - facingDeg) % 360;
  return Math.min(delta, 360 - delta);
}

export function reachableWaveComponents(components: WaveComponent[], shore: ShoreId): WaveComponent[] {
  const facing = SHORE_FACING_DEG[shore];
  return components.flatMap((wave) => {
    if (!wave.directionCardinal) return [];
    const bearing = CARDINAL_DEG[wave.directionCardinal];
    if (bearing === undefined) return [];
    const distance = directionDistance(bearing, facing);
    if (distance > WRAP_LIMIT_DEG) return [];
    return [wave];
  });
}

export function swellForShore(components: WaveComponent[], shore: ShoreId): { directionCardinal: string; periodSec: number | null } | null {
  const facing = SHORE_FACING_DEG[shore];
  const reachable = reachableWaveComponents(components, shore).flatMap((wave) => {
    if (!wave.directionCardinal) return [];
    const bearing = CARDINAL_DEG[wave.directionCardinal];
    if (bearing === undefined) return [];
    const distance = directionDistance(bearing, facing);
    return [{
      directionCardinal: wave.directionCardinal,
      heightFt: wave.heightFt,
      periodSec: wave.periodSec,
      distance,
      facingShore: distance <= FACING_LIMIT_DEG,
    }];
  });
  const facingMatches = reachable.filter((match) => match.facingShore);
  const pool = facingMatches.length ? facingMatches : reachable;
  if (!pool.length) return null;
  pool.sort(
    (a, b) => b.heightFt - a.heightFt || (b.periodSec ?? 0) - (a.periodSec ?? 0) || a.distance - b.distance,
  );
  const best = pool[0];
  return {
    directionCardinal: best.directionCardinal,
    periodSec: Number.isFinite(best.periodSec) ? best.periodSec : null,
  };
}

export function periodForShore(components: WaveComponent[], shore: ShoreId): number | null {
  return swellForShore(components, shore)?.periodSec ?? null;
}

export function summarizeDaytimeWind(samples: DaytimeWindSample[], now = new Date()) {
  const hours = samples.filter((sample) => sample.windSpeedKt !== null && isDaytimeToday(sample.startTime, now));
  if (!hours.length) return { windCardinal: null, windMinKt: null, windMaxKt: null };
  const speeds = hours.map((sample) => Math.round(sample.windSpeedKt as number));
  const counts = new Map<string, { count: number; maxKt: number }>();
  for (const sample of hours) {
    if (!sample.windDirectionCardinal) continue;
    const current = counts.get(sample.windDirectionCardinal) ?? { count: 0, maxKt: 0 };
    current.count += 1;
    current.maxKt = Math.max(current.maxKt, Math.round(sample.windSpeedKt as number));
    counts.set(sample.windDirectionCardinal, current);
  }
  const windCardinal = [...counts.entries()].sort((a, b) => b[1].count - a[1].count || b[1].maxKt - a[1].maxKt || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  return {
    windCardinal,
    windMinKt: Math.min(...speeds),
    windMaxKt: Math.max(...speeds),
  };
}

export function buildShoreForecastNote(shores: ShoreForecastInput[]): ShoreForecastNote {
  const byId = new Map(shores.map((shore) => [shore.shore, shore]));
  const ordered = SHORE_ORDER.map((shore) => byId.get(shore) ?? emptyShore(shore));
  const send = ordered.some(shoreHasData);
  const lines = ordered.map(formatShoreLine);
  return {
    send,
    title: "Maui Forecast",
    body: send ? lines.join("\n") : "",
    url: "/forecast",
    shores: ordered,
  };
}

export function formatWindKnots(cardinal: string, minKt: number, maxKt: number) {
  const speed = minKt === maxKt ? `${minKt}` : `${minKt}-${maxKt}`;
  return `Wind ${cardinal} ${speed} kt`;
}

function formatShoreLine(shore: ShoreForecastInput) {
  const label = SHORE_LABEL[shore.shore];
  const surf = formatSurf(shore);
  const wind =
    shore.windCardinal && shore.windMinKt !== null && shore.windMaxKt !== null
      ? formatWindKnots(shore.windCardinal, shore.windMinKt, shore.windMaxKt)
      : null;
  if (surf && wind) return `${label}: ${surf}  |  ${wind}`;
  if (surf) return `${label}: ${surf}`;
  if (wind) return `${label}: ${wind}`;
  return `${label}: no data`;
}

function formatSurf(shore: ShoreForecastInput) {
  const parts: string[] = [];
  if (shore.surfRangeFt) parts.push(`Surf ${shore.surfRangeFt} ft`);
  for (const wave of shore.waves ?? []) {
    if (!wave.directionCardinal) continue;
    const label = wave.periodSec >= 10 ? "Ground swell" : "Wind swell";
    parts.push(`${label} ${wave.heightFt} ft ${wave.directionCardinal} · ${wave.periodSec}s`);
  }
  if (!parts.length && shore.swellCardinal) {
    const height = `${shore.swellCardinal}`;
    return shore.swellPeriodS !== null ? `${height} · ${shore.swellPeriodS}s` : height;
  }
  return parts.length ? parts.join(" · ") : null;
}

function shoreHasData(shore: ShoreForecastInput) {
  return Boolean(shore.surfRangeFt) || (shore.windCardinal !== null && shore.windMinKt !== null && shore.windMaxKt !== null);
}

function emptyShore(shore: ShoreId): ShoreForecastInput {
  return {
    shore,
    surfRangeFt: null,
    swellCardinal: null,
    swellPeriodS: null,
    windCardinal: null,
    windMinKt: null,
    windMaxKt: null,
  };
}

function isDaytimeToday(startTime: string, now: Date) {
  const start = hstParts(new Date(startTime));
  const today = hstParts(now);
  if (!start || !today) return false;
  return start.date === today.date && start.hour >= 6 && start.hour < 18;
}

function hstParts(date: Date) {
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hour = Number(values.hour);
  if (!Number.isFinite(hour)) return null;
  return { date: `${values.year}-${values.month}-${values.day}`, hour };
}
