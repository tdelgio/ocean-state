import { describe, expect, it } from "vitest";

import { buildDataHealthReport } from "../../src/lib/ocean/data-health";
import type { SourceMeta } from "../../src/lib/ocean/types";

const generatedAt = "2026-12-22T12:00:00.000Z";

function source(overrides: Partial<SourceMeta> = {}): SourceMeta {
  return {
    source: "NOAA NDBC realtime",
    status: "live",
    stationId: "51205",
    fetchedAt: generatedAt,
    observedAt: generatedAt,
    ...overrides,
  };
}

describe("buildDataHealthReport", () => {
  it("marks a recent observation healthy and names the station", () => {
    const report = buildDataHealthReport([source({ freshnessMinutes: 20 })], generatedAt);

    expect(report.overall).toBe("healthy");
    expect(report.counts).toEqual({ healthy: 1, delayed: 0, unavailable: 0, sample: 0 });
    expect(report.sources[0]).toMatchObject({
      name: "Pauwela Buoy wind",
      category: "observation",
      state: "healthy",
      ageMinutes: 20,
      detail: "Recent observation",
    });
  });

  it("uses category windows for delayed and expired sources", () => {
    const report = buildDataHealthReport(
      [
        source({ stationId: "51205", freshnessMinutes: 61 }),
        source({ source: "NWS active alert", stationId: undefined, freshnessMinutes: 16 }),
        source({ source: "PacIOOS ROMS", stationId: undefined, freshnessMinutes: 361 }),
        source({ source: "NWS hourly forecast", stationId: undefined, freshnessMinutes: 12 * 60 + 1 }),
        source({ source: "Harbor note", stationId: undefined, freshnessMinutes: 91 }),
      ],
      generatedAt,
    );

    expect(report.sources.map((entry) => [entry.category, entry.state, entry.ageMinutes])).toEqual([
      ["forecast", "unavailable", 721],
      ["other", "delayed", 91],
      ["other", "delayed", 16],
      ["model", "delayed", 361],
      ["observation", "delayed", 61],
    ]);
    expect(report.overall).toBe("unavailable");
  });

  it("treats mock, missing, error, and stale live sources without timestamps as expected", () => {
    const report = buildDataHealthReport(
      [
        source({ status: "mock", freshnessMinutes: 5 }),
        source({ status: "missing", stationId: "51213", freshnessMinutes: undefined, observedAt: undefined }),
        source({ status: "error", stationId: "51001" }),
        source({ status: "live", stationId: "51000", freshnessMinutes: undefined, observedAt: "not-a-date", fetchedAt: "not-a-date" }),
      ],
      generatedAt,
    );

    expect(report.counts).toEqual({ healthy: 0, delayed: 1, unavailable: 2, sample: 1 });
    expect(report.overall).toBe("unavailable");
    expect(report.sources.find((entry) => entry.state === "sample")?.detail).toBe("Fallback sample — not live data");
    expect(report.sources.find((entry) => entry.stationId === "51000")?.state).toBe("delayed");
  });

  it("dedupes matching sources and keeps the newest timestamp", () => {
    const report = buildDataHealthReport(
      [
        source({
          sourceUrl: "https://www.ndbc.noaa.gov/station_page.php?station=51205",
          observedAt: "2026-12-22T10:00:00.000Z",
          freshnessMinutes: 120,
        }),
        source({
          sourceUrl: "https://www.ndbc.noaa.gov/station_page.php?station=51205",
          observedAt: "2026-12-22T11:40:00.000Z",
          freshnessMinutes: 20,
        }),
      ],
      generatedAt,
    );

    expect(report.sources).toHaveLength(1);
    expect(report.sources[0]?.ageMinutes).toBe(20);
    expect(report.overall).toBe("healthy");
  });

  it("computes age from observedAt when freshnessMinutes is absent", () => {
    const report = buildDataHealthReport(
      [source({ freshnessMinutes: undefined, observedAt: "2026-12-22T10:30:00.000Z" })],
      generatedAt,
    );

    expect(report.sources[0]?.ageMinutes).toBe(90);
    expect(report.sources[0]?.state).toBe("delayed");
    expect(report.overall).toBe("delayed");
  });

  it("treats sample-only snapshots as delayed overall", () => {
    const report = buildDataHealthReport([source({ status: "mock" })], generatedAt);
    expect(report.overall).toBe("delayed");
    expect(report.counts.sample).toBe(1);
  });
});
