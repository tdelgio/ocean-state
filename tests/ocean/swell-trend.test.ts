import { describe, expect, it } from "vitest";

import {
  classifyHeightChange,
  formatSwellTrend,
  trendFromForecast,
  trendFromHistory,
} from "../../src/lib/ocean/swell-trend";

function sample(observedAt: string, heightFt: number) {
  return { observedAt, heightFt };
}

describe("swell trend", () => {
  it("uses the larger of 0.5 ft and 10 percent", () => {
    expect(classifyHeightChange(5.4, 5)).toBe("holding");
    expect(classifyHeightChange(5.5, 5)).toBe("rising");
    expect(classifyHeightChange(10.9, 10)).toBe("holding");
    expect(classifyHeightChange(11, 10)).toBe("rising");
    expect(classifyHeightChange(4.5, 5)).toBe("dropping");
  });

  it("compares the latest hour with the same window three hours earlier", () => {
    const trend = trendFromHistory([
      sample("2026-12-29T16:30:00Z", 8),
      sample("2026-12-29T17:00:00Z", 8.2),
      sample("2026-12-29T19:30:00Z", 9.4),
      sample("2026-12-29T20:00:00Z", 9.6),
    ]);

    expect(trend).toEqual({ state: "rising", basis: "observed" });
  });

  it("hides the trend when the earlier window is missing", () => {
    expect(
      trendFromHistory([
        sample("2026-12-29T19:30:00Z", 9.4),
        sample("2026-12-29T20:00:00Z", 9.6),
      ]),
    ).toBeNull();
  });

  it("labels forecast trends in plain words", () => {
    expect(trendFromForecast(4, 6)).toEqual({ state: "rising", basis: "forecast" });
    expect(formatSwellTrend({ state: "rising", basis: "forecast" })).toBe("Rising in forecast");
    expect(formatSwellTrend({ state: "holding", basis: "observed" })).toBe("Holding");
    expect(trendFromForecast(4, null)).toBeNull();
  });
});
