import { describe, expect, it } from "vitest";

import { parseTodayWaveDetails } from "../../src/lib/ocean/marine";
import { parseMauiTodayAmSurfRanges } from "../../src/lib/ocean/surf";
import {
  buildShoreForecastNote,
  periodForShore,
  swellForShore,
  summarizeDaytimeWind,
  type ShoreForecastInput,
  type WaveComponent,
} from "../../src/lib/push/summary";

const now = new Date("2026-12-11T17:00:00Z");

const srf = `
HIZ023-112200-
Maui-
North Facing  5-7  4-6  3-5
South Facing  1 to 3  1-2  1-2
West Facing   1-3  1-2  1-2
East Facing   7-10  6-8  5-7
$$
`;

const cwf = `
PHZ117-120000-
.TODAY...
Wave Detail: north 6 feet at 12 seconds. east 8 feet at 10 seconds.
.TONIGHT...
Wave Detail: north 4 feet at 9 seconds.
$$
PHZ118-120000-
.TODAY...
Wave Detail: south 1 foot at 14 seconds.
$$
`;

const windward: WaveComponent[] = [
  { directionCardinal: "N", heightFt: 6, periodSec: 12 },
  { directionCardinal: "E", heightFt: 8, periodSec: 10 },
];

describe("NOAA text helpers", () => {
  it("reads the Maui SRF Today AM column only", () => {
    expect(parseMauiTodayAmSurfRanges(srf)).toEqual({
      north: "5-7",
      south: "1-3",
      west: "1-3",
      east: "7-10",
    });
  });

  it("reads today's CWF wave detail for the windward and leeward zones", () => {
    expect(parseTodayWaveDetails(cwf, "PHZ117")).toEqual(windward);
    expect(parseTodayWaveDetails(cwf, "PHZ118")).toEqual([
      { directionCardinal: "S", heightFt: 1, periodSec: 14 },
    ]);
    expect(parseTodayWaveDetails(cwf, "PHZ119")).toEqual([]);
  });

  it("reads a component joined with 'and' in the coastal waters bulletin", () => {
    const bulletin = `
PHZ117-140000-
.TODAY...
Wave Detail: East 7 feet at 10 seconds and northwest 3 feet at 13 seconds.
$$
PHZ118-140000-
.TODAY...
Wave Detail: East 5 feet at 6 seconds.
$$
`;
    expect(parseTodayWaveDetails(bulletin, "PHZ117")).toEqual([
      { directionCardinal: "E", heightFt: 7, periodSec: 10 },
      { directionCardinal: "NW", heightFt: 3, periodSec: 13 },
    ]);
    expect(parseTodayWaveDetails(bulletin, "PHZ118")).toEqual([
      { directionCardinal: "E", heightFt: 5, periodSec: 6 },
    ]);
  });
});

describe("shore forecast formatting", () => {
  it("prefers a swell facing the shore over a taller one that only wraps", () => {
    expect(swellForShore(windward, "north")).toEqual({ directionCardinal: "N", periodSec: 12 });
    expect(swellForShore(windward, "east")).toEqual({ directionCardinal: "E", periodSec: 10 });
    expect(swellForShore([{ directionCardinal: "NNW", heightFt: 5, periodSec: 12 }], "north")).toEqual({
      directionCardinal: "NNW",
      periodSec: 12,
    });
    expect(swellForShore(windward, "south")).toEqual({ directionCardinal: "E", periodSec: 10 });
    expect(swellForShore(windward, "west")).toEqual({ directionCardinal: "N", periodSec: 12 });
    expect(swellForShore([{ directionCardinal: "E", heightFt: 5, periodSec: 6 }], "west")).toBeNull();
    expect(periodForShore([{ directionCardinal: "SSW", heightFt: 1, periodSec: 14 }], "south")).toBe(14);
  });

  it("uses the 13 Dec windward northwest swell for north and the leeward east swell only for south", () => {
    const windwardToday: WaveComponent[] = [
      { directionCardinal: "E", heightFt: 7, periodSec: 10 },
      { directionCardinal: "NW", heightFt: 3, periodSec: 13 },
    ];
    const leewardToday: WaveComponent[] = [{ directionCardinal: "E", heightFt: 5, periodSec: 6 }];
    expect(swellForShore(windwardToday, "north")).toEqual({ directionCardinal: "NW", periodSec: 13 });
    expect(swellForShore(windwardToday, "east")).toEqual({ directionCardinal: "E", periodSec: 10 });
    expect(swellForShore(leewardToday, "south")).toEqual({ directionCardinal: "E", periodSec: 6 });
    expect(swellForShore(leewardToday, "west")).toBeNull();
    expect(swellForShore([{ directionCardinal: "NW", heightFt: 4, periodSec: 14 }], "west")).toEqual({
      directionCardinal: "NW",
      periodSec: 14,
    });
  });

  it("uses today's daytime HST hours for the primary wind and knot range", () => {
    const summary = summarizeDaytimeWind(
      [
        { startTime: "2026-12-11T16:00:00Z", windSpeedKt: 20, windDirectionCardinal: "E" },
        { startTime: "2026-12-11T22:00:00Z", windSpeedKt: 21, windDirectionCardinal: "E" },
        { startTime: "2026-12-12T03:00:00Z", windSpeedKt: 20, windDirectionCardinal: "NE" },
        { startTime: "2026-12-12T04:00:00Z", windSpeedKt: 30, windDirectionCardinal: "S" },
        { startTime: "2026-12-10T22:00:00Z", windSpeedKt: 5, windDirectionCardinal: "W" },
      ],
      now,
    );
    expect(summary).toEqual({ windCardinal: "E", windMinKt: 20, windMaxKt: 21 });
  });

  it("prints four English shore lines and omits a period when none applies", () => {
    const shores: ShoreForecastInput[] = [
      { shore: "north", surfRangeFt: "5-7", swellCardinal: "NNW", swellPeriodS: 12, windCardinal: "E", windMinKt: 20, windMaxKt: 21 },
      { shore: "south", surfRangeFt: "1-3", swellCardinal: null, swellPeriodS: null, windCardinal: "NE", windMinKt: 7, windMaxKt: 10 },
      { shore: "west", surfRangeFt: "1-3", swellCardinal: "W", swellPeriodS: null, windCardinal: "ENE", windMinKt: 14, windMaxKt: 17 },
      { shore: "east", surfRangeFt: "7-10", swellCardinal: "E", swellPeriodS: 10, windCardinal: "E", windMinKt: 12, windMaxKt: 12 },
    ];
    const note = buildShoreForecastNote(shores);
    expect(note.send).toBe(true);
    expect(note.title).toBe("Maui Forecast");
    expect(note.body).toBe(
      [
        "North: Surf 5-7 ft  |  Wind E 20-21 kt",
        "South: Surf 1-3 ft  |  Wind NE 7-10 kt",
        "West: Surf 1-3 ft  |  Wind ENE 14-17 kt",
        "East: Surf 7-10 ft  |  Wind E 12 kt",
      ].join("\n"),
    );
    expect(note.body).not.toMatch(/Maliko/i);
  });

  it("lists every published wave component that can reach the shore", () => {
    const note = buildShoreForecastNote([
      {
        shore: "north",
        surfRangeFt: "8-10",
        swellCardinal: "NNW",
        swellPeriodS: 14,
        waves: [
          { directionCardinal: "NNW", heightFt: 8, periodSec: 14 },
          { directionCardinal: "ESE", heightFt: 6, periodSec: 6 },
        ],
        windCardinal: "E",
        windMinKt: 18,
        windMaxKt: 22,
      },
    ]);
    expect(note.body.split("\n")[0]).toBe(
      "North: Surf 8-10 ft · Ground swell 8 ft NNW · 14s · Wind swell 6 ft ESE · 6s  |  Wind E 18-22 kt",
    );
  });

  it("omits the wind clause when a shore has no wind", () => {
    const note = buildShoreForecastNote([
      { shore: "west", surfRangeFt: "1-3", swellCardinal: null, swellPeriodS: null, windCardinal: null, windMinKt: null, windMaxKt: null },
    ]);
    expect(note.body.split("\n").find((line) => line.startsWith("West"))).toBe("West: Surf 1-3 ft");
  });

  it("does not send when every shore is empty", () => {
    const note = buildShoreForecastNote([
      { shore: "north", surfRangeFt: null, swellCardinal: "N", swellPeriodS: 12, windCardinal: null, windMinKt: null, windMaxKt: null },
    ]);
    expect(note.send).toBe(false);
    expect(note.body).toBe("");
    expect(note.shores.find((shore) => shore.shore === "south")?.surfRangeFt).toBeNull();
  });
});
