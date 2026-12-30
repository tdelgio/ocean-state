import type { MarineForecastDay } from "./types";

export type OutlookWave = {
  heightFt: number;
  periodSec: number;
  period: string;
  direction: string;
  trend: string | null;
};

export type OutlookPeriodKind = "day" | "night" | "all-day";

export type OutlookSlot = {
  key: string;
  dayKey: string;
  dayIndex: number;
  dayStart: boolean;
  daySpan: number;
  label: string;
  kind: OutlookPeriodKind;
  windSpeed: string;
  windDirection: string;
  windKt: number | null;
  groundSwell: OutlookWave | null;
  windSwell: OutlookWave | null;
  rain: string | null;
};

export type OutlookRainCell = {
  primary: string;
  secondary: string | null;
};

const SHOWER_COVERAGE = /^(isolated|scattered|numerous|occasional)\s+showers(?:\s+(.+))?$/i;

export function buildOutlookSlots(
  periods: MarineForecastDay[],
  options?: { maxDays?: number; now?: Date },
): OutlookSlot[] {
  const now = options?.now ?? new Date();
  const dated = periods.map((period) => ({
    period,
    date: marinePeriodDate(period.dayLabel, period.source.observedAt, now),
  }));
  const dayKeys = [...new Set(dated.map((item) => hawaiiDateKey(item.date)))];
  const shownKeys = options?.maxDays ? dayKeys.slice(0, options.maxDays) : dayKeys;
  const shown = dated.filter((item) => shownKeys.includes(hawaiiDateKey(item.date)));
  const counts = new Map<string, number>();
  for (const item of shown) {
    const key = hawaiiDateKey(item.date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const ground = shown.map(({ period }) => pickOutlookWave(period.waveComponents ?? [], "ground"));
  const wind = shown.map(({ period }) => pickOutlookWave(period.waveComponents ?? [], "wind"));
  const todayKey = hawaiiDateKey(hawaiiToday(now));
  const tomorrowKey = hawaiiDateKey(addHawaiiDays(hawaiiToday(now), 1));

  return shown.map(({ period, date }, index) => {
    const dayKey = hawaiiDateKey(date);
    const daySpan = counts.get(dayKey) ?? 1;
    const kind = outlookPeriodKind(period.dayLabel, daySpan);
    const previousGround = ground.slice(0, index).reverse().find((candidate) => candidate !== null) ?? null;
    const previousWind = wind.slice(0, index).reverse().find((candidate) => candidate !== null) ?? null;
    const windSpeed = formatOutlookWindSpeed(period.wind, period.summary);
    const dayIndex = shownKeys.indexOf(dayKey);
    return {
      key: `${period.dayLabel}-${index}`,
      dayKey,
      dayIndex,
      dayStart: index === 0 || hawaiiDateKey(shown[index - 1].date) !== dayKey,
      daySpan,
      label: formatOutlookPeriodLabel(kind, date, todayKey, tomorrowKey),
      kind,
      windSpeed: windSpeed.label,
      windDirection: period.wind.directionCardinal ?? "—",
      windKt: windSpeed.kt,
      groundSwell: ground[index]
        ? { ...ground[index], trend: previousGround ? classifyOutlookTrend(ground[index].heightFt, previousGround.heightFt) : null }
        : null,
      windSwell: wind[index]
        ? { ...wind[index], trend: previousWind ? classifyOutlookTrend(wind[index].heightFt, previousWind.heightFt) : null }
        : null,
      rain: period.rainSummary ? capitalize(period.rainSummary) : null,
    };
  });
}

export function outlookDayGroups(slots: OutlookSlot[]) {
  return slots.reduce<Array<{ key: string; span: number; index: number; start: number }>>((groups, slot, index) => {
    if (slot.dayStart) groups.push({ key: slot.dayKey, span: slot.daySpan, index: slot.dayIndex, start: index });
    return groups;
  }, []);
}

export function presentOutlookRain(cells: Array<string | null>): { title: "Showers" | "Rain"; cells: OutlookRainCell[] } {
  const filled = cells.filter((cell): cell is string => Boolean(cell));
  const showersOnly = filled.length > 0 && filled.every((cell) => SHOWER_COVERAGE.test(cell.trim()));
  return {
    title: showersOnly ? "Showers" : "Rain",
    cells: cells.map((cell) => {
      if (!cell) return { primary: "", secondary: null };
      if (!showersOnly) return { primary: cell, secondary: null };
      const match = cell.trim().match(SHOWER_COVERAGE);
      return {
        primary: capitalize(match?.[1] ?? cell),
        secondary: match?.[2]?.trim() || null,
      };
    }),
  };
}

export function classifyOutlookTrend(currentFt: number, previousFt: number) {
  const delta = currentFt - previousFt;
  const threshold = Math.max(0.5, Math.abs(previousFt) * 0.1);
  if (delta >= threshold) return "Rising";
  if (delta <= -threshold) return "Dropping";
  return "Holding";
}

function pickOutlookWave(
  components: NonNullable<MarineForecastDay["waveComponents"]>,
  kind: "ground" | "wind",
): Omit<OutlookWave, "trend"> | null {
  const matches = components.filter((component) => (kind === "ground" ? component.periodSec >= 10 : component.periodSec < 10));
  if (!matches.length) return null;
  const chosen = [...matches].sort((a, b) => b.heightFt - a.heightFt || b.periodSec - a.periodSec)[0];
  return {
    heightFt: chosen.heightFt,
    periodSec: chosen.periodSec,
    period: `${chosen.periodSec}s`,
    direction: chosen.directionCardinal ?? "—",
  };
}

function outlookPeriodKind(label: string, daySpan: number): OutlookPeriodKind {
  const normalized = label.trim().replace(/\s+/g, " ").toUpperCase();
  if (normalized === "TONIGHT" || normalized.includes("NIGHT")) return "night";
  if (daySpan === 1 && normalized !== "TODAY") return "all-day";
  return "day";
}

function formatOutlookPeriodLabel(kind: OutlookPeriodKind, date: Date, todayKey: string, tomorrowKey: string) {
  const dateKey = hawaiiDateKey(date);
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Pacific/Honolulu" }).format(date);
  if (kind === "night") {
    if (dateKey === todayKey) return "Tonight";
    if (dateKey === tomorrowKey) return "Tomorrow night";
    return `${weekday} night`;
  }
  if (kind === "all-day") {
    if (dateKey === todayKey) return "Today all day";
    if (dateKey === tomorrowKey) return "Tomorrow all day";
    return `${weekday} all day`;
  }
  if (dateKey === todayKey) return "Today";
  if (dateKey === tomorrowKey) return "Tomorrow";
  return weekday;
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
  return { label: "No wind value", kt: null };
}

function marinePeriodDate(label: string, issuedAt: string | undefined, now: Date) {
  const normalized = label.trim().replace(/\s+/g, " ").toUpperCase();
  const issuedDate = issuedAt ? hawaiiDateFromInstant(issuedAt) : hawaiiToday(now);
  if (normalized === "TODAY" || normalized === "TONIGHT") return issuedDate;
  return marineWeekdayDate(normalized.split(/\s+/)[0] ?? normalized, issuedDate);
}

function marineWeekdayDate(label: string, baseDate: Date) {
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const target = weekdays.indexOf(label);
  if (target < 0) return baseDate;
  const delta = (target - baseDate.getUTCDay() + 7) % 7;
  return addHawaiiDays(baseDate, delta);
}

function hawaiiToday(now: Date) {
  return hawaiiDateFromInstant(now.toISOString());
}

function hawaiiDateFromInstant(value: string) {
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

function hawaiiDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addHawaiiDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function capitalize(value: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized ? `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}` : normalized;
}
