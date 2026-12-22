import { afterEach, describe, expect, it, vi } from "vitest";

import type { OceanConditionSnapshot, SourceMeta } from "../../src/lib/ocean/types";

const getOceanConditionSnapshot = vi.fn();

vi.mock("@/lib/ocean", () => ({
  getOceanConditionSnapshot: (...args: unknown[]) => getOceanConditionSnapshot(...args),
}));

import { GET } from "../../src/app/api/health/route";
import { appStatusFromDataHealth, buildAppHealthReport } from "../../src/lib/ocean/app-health";

const generatedAt = "2026-12-22T08:00:00.000Z";

function source(overrides: Partial<SourceMeta> = {}): SourceMeta {
  return {
    source: "NOAA NDBC realtime",
    status: "live",
    stationId: "51205",
    fetchedAt: generatedAt,
    observedAt: generatedAt,
    freshnessMinutes: 12,
    ...overrides,
  };
}

function snapshot(sources: SourceMeta[]): OceanConditionSnapshot {
  return {
    generatedAt,
    sources,
  } as OceanConditionSnapshot;
}

describe("GET /api/health", () => {
  afterEach(() => {
    getOceanConditionSnapshot.mockReset();
    vi.useRealTimers();
  });

  it("returns structured data-source health with no-store caching", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T08:24:00.000Z"));
    getOceanConditionSnapshot.mockResolvedValue(snapshot([source()]));

    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(json).toMatchObject({
      status: "ok",
      timestamp: "2026-12-22T08:24:00.000Z",
      generatedAt,
      dataHealth: {
        overall: "healthy",
        counts: { healthy: 1, delayed: 0, unavailable: 0, sample: 0 },
      },
    });
    expect(json.dataHealth.sources[0]).toMatchObject({
      stationId: "51205",
      state: "healthy",
      ageMinutes: 12,
    });
  });

  it("marks delayed or sample sources as degraded", async () => {
    getOceanConditionSnapshot.mockResolvedValue(
      snapshot([source({ freshnessMinutes: 90 }), source({ source: "NOAA NDBC spectrum", status: "mock", stationId: "51205" })]),
    );

    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.status).toBe("degraded");
    expect(json.dataHealth.overall).toBe("delayed");
    expect(json.dataHealth.counts.delayed).toBe(1);
    expect(json.dataHealth.counts.sample).toBe(1);
  });

  it("returns 503 when the snapshot cannot be loaded", async () => {
    getOceanConditionSnapshot.mockRejectedValue(new Error("upstream down"));

    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(json.status).toBe("unavailable");
    expect(json.error).toBe("health check failed");
    expect(typeof json.timestamp).toBe("string");
  });
});

describe("buildAppHealthReport", () => {
  it("maps data-health overall states onto app status", () => {
    expect(appStatusFromDataHealth("healthy")).toBe("ok");
    expect(appStatusFromDataHealth("delayed")).toBe("degraded");
    expect(appStatusFromDataHealth("unavailable")).toBe("unavailable");

    const report = buildAppHealthReport(snapshot([source({ status: "missing", freshnessMinutes: undefined })]), "2026-12-22T08:24:00.000Z");
    expect(report.status).toBe("unavailable");
    expect(report.dataHealth.overall).toBe("unavailable");
  });
});
