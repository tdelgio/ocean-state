import { describe, expect, it } from "vitest";

import {
  getChannelCurrentDetail,
  getCurrentSourceLabel,
  getForecastFallbackNote,
  getForecastMarineZoneLabel,
  getForecastSwellZoneLabel,
  getPauwelaProxyNote,
  getSourceDisplayName,
} from "../../src/lib/ocean/display-labels";

describe("getSourceDisplayName", () => {
  it("replaces harbor grid ids, marine zone codes, and current model ids with place names", () => {
    expect(getSourceDisplayName({ source: "NWS hourly forecast proxy · Maalaea Harbor", status: "stale", stationId: "nws-grid-maalaea-harbor" })).toBe("Maalaea Harbor");
    expect(getSourceDisplayName({ source: "NWS hourly forecast proxy · Lahaina Harbor", status: "stale", stationId: "nws-grid-lahaina-harbor" })).toBe("Lahaina Harbor");
    expect(getSourceDisplayName({ source: "NOAA Coastal Waters Forecast", status: "stale", stationId: "PHZ118" })).toBe("Maui leeward waters");
    expect(getSourceDisplayName({ source: "NOAA Coastal Waters Forecast", status: "stale", stationId: "PHZ119" })).toBe("Maalaea Bay");
    expect(getSourceDisplayName({ source: "PacIOOS ROMS surface current forecast", status: "stale", stationId: "pacioos-roms-maliko-north-shore" })).toBe("North Shore current");
  });

  it("humanizes unknown grid and model ids instead of showing the raw code", () => {
    expect(getSourceDisplayName({ source: "NWS hourly forecast proxy", status: "stale", stationId: "nws-grid-spreckelsville-coastal-grid" })).toBe("Spreckelsville");
    expect(getSourceDisplayName({ source: "PacIOOS ROMS surface current forecast", status: "stale", stationId: "pacioos-roms-maalaea" })).toBe("Maalaea current");
    expect(getSourceDisplayName({ source: "NWS hourly forecast", status: "stale" })).toBe("Weather Service");
  });
});

describe("plain-English view labels", () => {
  it("drops zone codes and model jargon from forecast and current labels", () => {
    expect(getForecastMarineZoneLabel("leeward")).toBe("Maui leeward waters");
    expect(getForecastSwellZoneLabel("leeward")).toBe("Swell · Maui leeward waters");
    expect(getCurrentSourceLabel({ source: "PacIOOS ROMS surface current forecast", status: "stale", stationId: "pacioos-roms-maliko-north-shore" })).toBe("Ocean current model");
    expect(getChannelCurrentDetail(true, "model")).toBe("model · ocean current model");
    expect(getPauwelaProxyNote()).toBe("Pauwela buoy offline · Waimea Bay reading");
    expect(getForecastFallbackNote("Lanai Offshore")).toBe("Lanai Offshore buoy offline · forecast");
  });
});
