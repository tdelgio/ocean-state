import { describe, expect, it } from "vitest";

import { buildTideChartModel, getTideChartWindow } from "../../src/lib/ocean/tide-chart";
import type { TideCurvePoint, TideEvent } from "../../src/lib/ocean/types";

const events: TideEvent[] = [
  { time: "2026-12-29T18:34:00-10:00", heightFt: 1.8, type: "high" },
  { time: "2026-12-30T01:10:00-10:00", heightFt: 0.2, type: "low" },
  { time: "2026-12-30T07:40:00-10:00", heightFt: 1.6, type: "high" },
];

function curveBetween(start: string, end: string): TideCurvePoint[] {
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  const points: TideCurvePoint[] = [];
  for (let ms = startMs; ms <= endMs; ms += 30 * 60 * 1000) {
    points.push({ time: new Date(ms).toISOString(), heightFt: 1 });
  }
  return points;
}

describe("tide chart window", () => {
  it("includes the next high and next low late at night", () => {
    const nowMs = Date.parse("2026-12-29T23:15:00-10:00");
    const window = getTideChartWindow(nowMs, events);
    expect(window).not.toBeNull();
    expect(window!.startMs).toBeLessThanOrEqual(nowMs);
    expect(window!.endMs).toBeGreaterThanOrEqual(Date.parse("2026-12-30T07:40:00-10:00"));
    expect(window!.endMs).toBeGreaterThanOrEqual(Date.parse("2026-12-30T01:10:00-10:00"));
  });
});

describe("tide chart model", () => {
  it("builds a curve with high and low labels and a now marker", () => {
    const model = buildTideChartModel({
      nowMs: Date.parse("2026-12-29T23:15:00-10:00"),
      events,
      curve: curveBetween("2026-12-29T16:00:00-10:00", "2026-12-30T10:00:00-10:00"),
      formatTime: (value) => value.slice(11, 16),
    });
    expect(model).not.toBeNull();
    expect(model!.path.startsWith("M ")).toBe(true);
    expect(model!.labels.some((label) => label.type === "low")).toBe(true);
    expect(model!.labels.some((label) => label.type === "high")).toBe(true);
    expect(model!.now).not.toBeNull();
    expect(model!.summary).toContain("Next low");
    expect(model!.summary).toContain("Next high");
  });

  it("draws through real high and low points when interval predictions are missing", () => {
    const model = buildTideChartModel({
      nowMs: Date.parse("2026-12-29T23:15:00-10:00"),
      events,
      curve: [],
      formatTime: (value) => value.slice(11, 16),
    });
    expect(model).not.toBeNull();
    expect(model!.labels.map((label) => label.type)).toEqual(["high", "low", "high"]);
    expect(model!.now).not.toBeNull();
  });
});
