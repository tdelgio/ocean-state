export type SwellTrendState = "rising" | "dropping" | "holding";
export type SwellTrendBasis = "observed" | "forecast";

export interface SwellTrend {
  state: SwellTrendState;
  basis: SwellTrendBasis;
}

export interface HeightSample {
  observedAt: string;
  heightFt: number;
}

const HOUR_MS = 60 * 60 * 1000;

export function classifyHeightChange(recentFt: number, earlierFt: number): SwellTrendState {
  const delta = recentFt - earlierFt;
  const threshold = Math.max(0.5, Math.abs(earlierFt) * 0.1);
  if (delta >= threshold) return "rising";
  if (delta <= -threshold) return "dropping";
  return "holding";
}

export function trendFromHistory(samples: HeightSample[]): SwellTrend | null {
  const usable = samples
    .filter((sample) => Number.isFinite(sample.heightFt) && Number.isFinite(Date.parse(sample.observedAt)))
    .sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt));
  const latest = usable.at(-1);
  if (!latest) return null;

  const anchor = Date.parse(latest.observedAt);
  const recent = averageHeight(usable, anchor - HOUR_MS, anchor);
  const earlier = averageHeight(usable, anchor - 4 * HOUR_MS, anchor - 3 * HOUR_MS);
  if (recent === null || earlier === null) return null;

  return { state: classifyHeightChange(recent, earlier), basis: "observed" };
}

export function trendFromForecast(currentFt: number | null, nextFt: number | null): SwellTrend | null {
  if (currentFt === null || nextFt === null || !Number.isFinite(currentFt) || !Number.isFinite(nextFt)) return null;
  return { state: classifyHeightChange(nextFt, currentFt), basis: "forecast" };
}

export function formatSwellTrend(trend: SwellTrend): string {
  const label = trend.state === "rising" ? "Rising" : trend.state === "dropping" ? "Dropping" : "Holding";
  return trend.basis === "forecast" ? `${label} in forecast` : label;
}

export function parseHeightFeet(value: string | null | undefined): number | null {
  const matches = value?.match(/\d+(?:\.\d+)?/g) ?? [];
  if (!matches.length) return null;
  const height = Math.max(...matches.map(Number));
  return Number.isFinite(height) ? height : null;
}

function averageHeight(samples: HeightSample[], startMs: number, endMs: number): number | null {
  const window = samples.filter((sample) => {
    const time = Date.parse(sample.observedAt);
    return time > startMs && time <= endMs;
  });
  if (!window.length) return null;
  return window.reduce((sum, sample) => sum + sample.heightFt, 0) / window.length;
}
