import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getCoopsTideObservation, getCoopsTidePredictionObservation } from "../../src/lib/ocean/coops";
import { kahuluiTideStationId, parseKahuluiTidePredictions } from "../../src/lib/sources/noaaTides";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const NOW = new Date("2026-12-01T12:00:00-10:00");

const kahuluiPredictions = [
  { time: "2026-12-01T06:00:00-10:00", heightFt: 0.4, type: "low" },
  { time: "2026-12-01T12:30:00-10:00", heightFt: 2.1, type: "high" },
  { time: "2026-12-01T18:45:00-10:00", heightFt: 0.2, type: "low" },
  { time: "2026-12-02T00:50:00-10:00", heightFt: 1.8, type: "high" },
] as const;

function fixture(name: string) {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8")) as unknown;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function installTideFetch(predictions: unknown) {
  const metadata = fixture("kahului-1615680-metadata.json");
  const waterLevel = fixture("kahului-1615680-water-level.json");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("TPT2797") || url.includes("TPT2799")) {
        return jsonResponse({ error: { message: "no subordinate predictions" } }, 404);
      }
      if (url.includes("/stations/1615680.json")) return jsonResponse(metadata);
      if (url.includes("product=water_level") && url.includes("station=1615680")) return jsonResponse(waterLevel);
      if (url.includes("product=predictions") && url.includes("station=1615680")) return jsonResponse(predictions);
      return jsonResponse({ error: { message: `unexpected ${url}` } }, 500);
    }),
  );
}

describe("NOAA CO-OPS tide parsing", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("parses Kahului 1615680 predictions, water level, and the rising trend", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    installTideFetch(fixture("kahului-1615680-predictions.json"));

    const tide = await getCoopsTideObservation("1615680");

    expect(tide.stationId).toBe("1615680");
    expect(tide.stationName).toBe("Kahului, Kahului Harbor, HI");
    expect(tide.currentWaterLevelFt).toBe(1.9);
    expect(tide.trend).toBe("rising");
    expect(tide.predictions).toEqual(kahuluiPredictions);
    expect(tide.nextHigh).toEqual(kahuluiPredictions[1]);
    expect(tide.nextLow).toEqual(kahuluiPredictions[2]);
    expect(tide.source).toMatchObject({
      source: "NOAA CO-OPS",
      status: "live",
      stationId: "1615680",
      sourceUrl: "https://tidesandcurrents.noaa.gov/stationhome.html?id=1615680",
      observedAt: "2026-12-01T11:54:00-10:00",
      freshnessMinutes: 6,
    });
  });

  it("normalizes HIGH and LOW labels on the Kahului prediction feed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    installTideFetch(fixture("kahului-1615680-word-types.json"));

    const tide = await getCoopsTidePredictionObservation("1615680", "Kahului");

    expect(tide.predictions).toEqual(kahuluiPredictions);
    expect(tide.currentWaterLevelFt).toBe(2.08);
    expect(tide.trend).toBe("rising");
    expect(tide.source).toMatchObject({
      source: "NOAA tide prediction",
      status: "stale",
      stationId: "1615680",
      sourceUrl: "https://tidesandcurrents.noaa.gov/stationhome.html?id=1615680",
    });
  });

  it("infers high and low when the Kahului rows omit a type", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    installTideFetch(fixture("kahului-1615680-inferred-types.json"));

    const tide = await getCoopsTidePredictionObservation(kahuluiTideStationId, "Kahului");

    expect(kahuluiTideStationId).toBe("1615680");
    expect(tide.predictions).toEqual(kahuluiPredictions.slice(0, 3));
    expect(tide.nextHigh).toEqual(kahuluiPredictions[1]);
    expect(tide.nextLow).toEqual(kahuluiPredictions[2]);
  });

  it("shifts Kahului predictions onto Kihei TPT2797 when that station has no feed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    installTideFetch(fixture("kahului-1615680-predictions.json"));

    const tide = await getCoopsTidePredictionObservation("TPT2797", "Kihei, Maalaea Bay");

    expect(tide).toMatchObject({
      stationId: "TPT2797",
      stationName: "Kihei, Maalaea Bay",
      currentWaterLevelFt: 1.53,
      trend: "rising",
      predictions: [
        { time: "2026-12-01T07:19:00-10:00", heightFt: 0.216, type: "low" },
        { time: "2026-12-01T14:22:00-10:00", heightFt: 1.974, type: "high" },
        { time: "2026-12-01T20:04:00-10:00", heightFt: 0.108, type: "low" },
        { time: "2026-12-02T02:42:00-10:00", heightFt: 1.692, type: "high" },
      ],
      source: {
        source: "NOAA tide prediction",
        status: "stale",
        stationId: "TPT2797",
        sourceUrl: "https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=TPT2797",
      },
    });
    expect(tide.nextHigh?.time).toBe("2026-12-01T14:22:00-10:00");
    expect(tide.nextLow?.time).toBe("2026-12-01T20:04:00-10:00");
  });

  it("shifts Kahului predictions onto Lahaina TPT2799 when that station has no feed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    installTideFetch(fixture("kahului-1615680-predictions.json"));

    const tide = await getCoopsTidePredictionObservation("TPT2799", "Lahaina");

    expect(tide.stationId).toBe("TPT2799");
    expect(tide.stationName).toBe("Lahaina");
    expect(tide.currentWaterLevelFt).toBe(1.62);
    expect(tide.trend).toBe("rising");
    expect(tide.predictions).toEqual([
      { time: "2026-12-01T07:01:00-10:00", heightFt: 0.324, type: "low" },
      { time: "2026-12-01T13:48:00-10:00", heightFt: 1.869, type: "high" },
      { time: "2026-12-01T19:46:00-10:00", heightFt: 0.162, type: "low" },
      { time: "2026-12-02T02:08:00-10:00", heightFt: 1.602, type: "high" },
    ]);
    expect(tide.source.sourceUrl).toBe("https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=TPT2799");
  });

  it("keeps the exported Kahului parser as an empty stub", () => {
    expect(parseKahuluiTidePredictions()).toEqual([]);
  });
});
