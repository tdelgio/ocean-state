import { describe, expect, it } from "vitest";

import { getHomeWindKind, isDisplayableForecastWind, isLiveWindSource } from "../../src/lib/ocean/live-wind";

describe("home wind presentation", () => {
  it("treats airport and harbor observations as live wind", () => {
    expect(isLiveWindSource({ source: "PHOG METAR · Kanaha", status: "live" })).toBe(true);
    expect(getHomeWindKind({ speedKt: 9, source: { source: "NDBC real-time · Kahului Harbor", status: "live" } })).toBe("live");
  });

  it("labels South and West coastal grid wind as forecast, never live", () => {
    const kihei = { source: "NWS coastal grid · Kihei", status: "stale" };
    const lahaina = { source: "NWS coastal grid · Lahaina", status: "stale" };

    expect(isLiveWindSource(kihei)).toBe(false);
    expect(isDisplayableForecastWind({ speedKt: 12, source: kihei })).toBe(true);
    expect(getHomeWindKind({ speedKt: 12, source: kihei })).toBe("forecast");
    expect(getHomeWindKind({ speedKt: 8, source: lahaina })).toBe("forecast");
  });

  it("does not present mock or missing wind as live or forecast", () => {
    expect(getHomeWindKind({ speedKt: 18, source: { source: "Mock NWS proxy · Kihei", status: "mock" } })).toBe("unavailable");
    expect(getHomeWindKind({ speedKt: null, source: { source: "NWS hourly forecast proxy · Kihei coastal grid", status: "missing" } })).toBe("unavailable");
  });
});
