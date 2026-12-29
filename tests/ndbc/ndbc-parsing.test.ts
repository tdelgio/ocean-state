import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  degreesToCardinal,
  parseLatestNdbcRow,
  parseLatestNdbcSpectralRow,
  parseNdbcSpecRows,
  parseNdbcLatestObservationWind,
  parseNdbcStationPageWind,
} from "../../src/lib/ocean/ndbc";
import { parseNdbcRealtimeText } from "../../src/lib/sources/ndbc";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function fixture(name: string) {
  return readFileSync(join(fixturesDir, name), "utf8");
}

describe("parseLatestNdbcRow", () => {
  it("parses the newest realtime row and converts units", () => {
    const row = parseLatestNdbcRow(fixture("realtime-51205.txt"));

    expect(row).toEqual({
      observedAt: "2026-11-27T14:30:00Z",
      waveObservedAt: "2026-11-27T14:30:00Z",
      windDirectionDeg: 70,
      windSpeedKt: 9.7,
      gustKt: 11.7,
      waveHeightFt: 4.9,
      dominantPeriodSec: 12,
      meanWaveDirectionDeg: 80,
      mixedDirectionCardinals: undefined,
      // The parser reads water temperature from column index 15.
      waterTempF: 75.2,
    });
  });

  it("keeps wind from the newest row and wave height from the first row that has it", () => {
    const row = parseLatestNdbcRow(fixture("realtime-missing-wind.txt"));

    expect(row).toMatchObject({
      observedAt: "2026-11-27T15:00:00Z",
      waveObservedAt: "2026-11-27T14:00:00Z",
      windDirectionDeg: null,
      windSpeedKt: null,
      gustKt: null,
      waveHeightFt: 6.6,
      dominantPeriodSec: 10,
      meanWaveDirectionDeg: 100,
      waterTempF: 75.2,
    });
  });

  it("flags two long-period directions when a recent row disagrees by at least 90 degrees", () => {
    const row = parseLatestNdbcRow(fixture("realtime-mixed-directions.txt"));

    expect(row?.mixedDirectionCardinals).toEqual(["WSW", "E"]);
  });

  it("returns null when the file has no data row or the row is too short", () => {
    expect(parseLatestNdbcRow(fixture("realtime-header-only.txt"))).toBeNull();
    expect(parseLatestNdbcRow(fixture("realtime-too-short.txt"))).toBeNull();
    expect(parseLatestNdbcRow("")).toBeNull();
  });
});

describe("parseLatestNdbcSpectralRow", () => {
  it("reads a spectral row that includes a minute column", () => {
    expect(parseLatestNdbcSpectralRow(fixture("spectral-with-minute.txt"))).toEqual({
      observedAt: "2026-11-27T14:30:00Z",
      samples: [
        { frequencyHz: 0.0333, density: 0.1 },
        { frequencyHz: 0.05, density: 0.2 },
        { frequencyHz: 0.1, density: 1.5 },
      ],
    });
  });

  it("treats the row as hour-only when the fifth value is not a minute", () => {
    expect(parseLatestNdbcSpectralRow(fixture("spectral-without-minute.txt"))).toEqual({
      observedAt: "2026-11-27T14:00:00Z",
      samples: [
        { frequencyHz: 0.1, density: 1.25 },
        { frequencyHz: 0.2, density: 0.4 },
      ],
    });
  });

  it("returns null when there is no spectral row", () => {
    expect(parseLatestNdbcSpectralRow(fixture("spectral-empty.txt"))).toBeNull();
    expect(parseLatestNdbcSpectralRow("")).toBeNull();
  });
});

describe("parseNdbcLatestObservationWind", () => {
  it("parses the latest-observation wind line", () => {
    const wind = parseNdbcLatestObservationWind(fixture("latest-obs-51205.txt"), "51205");

    expect(wind).toMatchObject({
      speedKt: 18,
      gustKt: null,
      directionDeg: 68,
      directionCardinal: "ENE",
      source: {
        source: "NDBC latest observation",
        status: "live",
        stationId: "51205",
        observedAt: "2026-11-27T1430:00:00Z",
        sourceUrl: "https://www.ndbc.noaa.gov/station_page.php?station=51205",
      },
    });
    expect(wind?.source.fetchedAt).toEqual(expect.any(String));
  });

  it("returns null when the text has no wind group", () => {
    expect(parseNdbcLatestObservationWind(fixture("latest-obs-no-wind.txt"), "51205")).toBeNull();
  });
});

describe("parseNdbcStationPageWind", () => {
  it("parses wind direction, speed, and gust from station-page text", () => {
    const wind = parseNdbcStationPageWind(fixture("station-page-51205.html"), "51205");

    expect(wind).toMatchObject({
      speedKt: 18,
      gustKt: 24,
      directionDeg: 68,
      directionCardinal: "ENE",
      source: {
        source: "NDBC station recent data",
        status: "live",
        stationId: "51205",
        observedAt: "2026-11-27T1430:00:00Z",
      },
    });
  });

  it("returns null when direction or speed is missing", () => {
    expect(parseNdbcStationPageWind(fixture("station-page-no-wind.html"), "51205")).toBeNull();
  });
});

describe("parseNdbcRealtimeText", () => {
  it("parses the first data row for a known Hawaii station", () => {
    const observation = parseNdbcRealtimeText("51205", fixture("realtime-51205.txt"));

    expect(observation).toMatchObject({
      stationId: "51205",
      name: "Pauwela, Maui North Shore",
      latitude: 21.018,
      longitude: -156.426,
      observedAt: "2026-11-27T14:30:00Z",
      windDirectionDeg: 70,
      windSpeedKt: 9.7,
      gustKt: 11.7,
      waveHeightFt: 4.9,
      dominantPeriodSec: 12,
      source: "NDBC",
    });
  });

  it("leaves missing measurements undefined", () => {
    const observation = parseNdbcRealtimeText("51205", fixture("realtime-missing-wind.txt"));

    expect(observation).toMatchObject({
      observedAt: "2026-11-27T15:00:00Z",
      windDirectionDeg: undefined,
      windSpeedKt: undefined,
      gustKt: undefined,
      waveHeightFt: undefined,
      dominantPeriodSec: undefined,
    });
  });

  it("returns null when the file has no data row", () => {
    expect(parseNdbcRealtimeText("51205", fixture("realtime-header-only.txt"))).toBeNull();
  });
});

describe("parseNdbcSpecRows", () => {
  it("reads published swell and wind-wave fields without deriving partitions", () => {
    const rows = parseNdbcSpecRows(`#YY MM DD hh mm WVHT SwH SwP WWH WWP SwD WWD STEEPNESS APD MWD
2026 12 29 20 56  2.6  2.0 15.4  1.6  9.9  NW   N      SWELL  8.6 314
`);
    expect(rows[0]).toMatchObject({
      swellHeightFt: 6.6,
      swellPeriodSec: 15.4,
      swellDirectionCardinal: "NW",
      windWaveHeightFt: 5.2,
      windWavePeriodSec: 9.9,
      windWaveDirectionCardinal: "N",
    });
  });
});

describe("degreesToCardinal", () => {
  it("maps buoy degrees onto 16-point compass labels", () => {
    expect(degreesToCardinal(null)).toBeNull();
    expect(degreesToCardinal(0)).toBe("N");
    expect(degreesToCardinal(70)).toBe("ENE");
    expect(degreesToCardinal(80)).toBe("E");
    expect(degreesToCardinal(250)).toBe("WSW");
    expect(degreesToCardinal(360)).toBe("N");
  });
});
