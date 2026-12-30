import { describe, expect, it } from "vitest";

import { buildOutlookSlots, presentOutlookRain } from "../../src/lib/ocean/forecast-outlook";
import type { MarineForecastDay } from "../../src/lib/ocean/types";

const source = {
  source: "test",
  status: "live" as const,
  fetchedAt: "2026-12-30T00:00:00.000Z",
  observedAt: "2026-12-30T20:00:00.000Z",
};

function period(dayLabel: string, rainSummary: string | null = null): MarineForecastDay {
  return {
    dayLabel,
    seas: "6 feet",
    summary: "East winds 15 to 20 knots.",
    wind: {
      speedKt: 20,
      gustKt: null,
      speedRangeKt: [15, 20],
      directionDeg: 68,
      directionCardinal: "ENE",
      source,
    },
    bumpEnergy: { heightFt: 6, periodSec: 6, directionCardinal: "ESE" },
    groundswell: { heightFt: 8, periodSec: 14, directionCardinal: "NNW" },
    waveComponents: [
      { directionCardinal: "NNW", heightFt: 8, periodSec: 14 },
      { directionCardinal: "ESE", heightFt: 6, periodSec: 6 },
    ],
    rainSummary,
    source,
  };
}

describe("forecast outlook labels", () => {
  it("labels day, night, and full-day periods, including a forecast that starts tonight", () => {
    const daytime = buildOutlookSlots(
      ["TODAY", "TONIGHT", "THURSDAY", "THURSDAY NIGHT", "FRIDAY"].map((label) => period(label)),
      { now: new Date("2026-12-30T22:00:00.000Z") },
    );
    expect(daytime.map((slot) => slot.label)).toEqual(["Today", "Tonight", "Tomorrow", "Tomorrow night", "Fri all day"]);
    expect(daytime.map((slot) => slot.kind)).toEqual(["day", "night", "day", "night", "all-day"]);

    const tonight = buildOutlookSlots(
      ["TONIGHT", "THURSDAY", "THURSDAY NIGHT", "FRIDAY"].map((label) => period(label)),
      { now: new Date("2026-12-31T06:00:00.000Z") },
    );
    expect(tonight.map((slot) => slot.label)).toEqual(["Tonight", "Tomorrow", "Tomorrow night", "Fri all day"]);
  });

  it("keeps ground swell and wind swell in their own partitions", () => {
    const slots = buildOutlookSlots([period("TODAY")], { now: new Date("2026-12-30T22:00:00.000Z") });
    expect(slots[0]?.groundSwell).toMatchObject({ heightFt: 8, period: "14s", direction: "NNW" });
    expect(slots[0]?.windSwell).toMatchObject({ heightFt: 6, period: "6s", direction: "ESE" });
  });
});

describe("forecast outlook rain", () => {
  it("titles a showers-only outlook Showers and splits coverage from timing", () => {
    expect(presentOutlookRain(["Isolated showers this morning", null, "Scattered showers"])).toEqual({
      title: "Showers",
      cells: [
        { primary: "Isolated", secondary: "this morning" },
        { primary: "", secondary: null },
        { primary: "Scattered", secondary: null },
      ],
    });
  });

  it("keeps the Rain title and full text when any cell is not a simple showers phrase", () => {
    expect(presentOutlookRain(["Isolated showers", "Thunderstorms"])).toEqual({
      title: "Rain",
      cells: [
        { primary: "Isolated showers", secondary: null },
        { primary: "Thunderstorms", secondary: null },
      ],
    });
  });
});
