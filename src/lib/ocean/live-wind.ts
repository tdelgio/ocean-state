import type { DisplaySourceLike } from "./display-labels";

export type HomeWindKind = "live" | "forecast" | "unavailable";

export function isLiveWindSource(source: DisplaySourceLike) {
  return source.status === "live" && !source.source.includes("NWS") && !source.source.includes("forecast");
}

export function isDisplayableForecastWind(wind: { speedKt: number | null; source: DisplaySourceLike }) {
  if (wind.speedKt === null) return false;
  if (wind.source.status === "mock" || wind.source.status === "missing" || wind.source.status === "error") {
    return false;
  }

  return isForecastWindSource(wind.source);
}

export function isForecastWindSource(source: DisplaySourceLike) {
  const text = source.source.toLowerCase();
  return (
    text.includes("forecast") ||
    text.includes("nws") ||
    text.includes("mfm") ||
    text.includes("coastal waters") ||
    text.includes("coastal grid")
  );
}

export function getHomeWindKind(wind: { speedKt: number | null; source: DisplaySourceLike }): HomeWindKind {
  if (isLiveWindSource(wind.source) && wind.speedKt !== null) return "live";
  if (isDisplayableForecastWind(wind)) return "forecast";
  return "unavailable";
}
