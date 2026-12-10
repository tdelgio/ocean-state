import { describe, expect, it } from "vitest";

import { buildDailyNote, malikoLevel, type BuoyReading } from "../../src/lib/push/summary";

const pauwela: BuoyReading = {
  id: "51205",
  windKt: 17,
  gustKt: 22,
  windDeg: 45,
  windCardinal: "NE",
  swellM: 1.5,
  swellPeriodS: 8,
  swellDeg: 0,
  swellCardinal: "N",
};

describe("malikoLevel", () => {
  it("uses east-northeast trades and the 14 and 18 knot bands", () => {
    expect(malikoLevel(22, 70)).toBe("good");
    expect(malikoLevel(16, 80)).toBe("fair");
    expect(malikoLevel(16, 200)).toBe("poor");
    expect(malikoLevel(10, 70)).toBe("poor");
    expect(malikoLevel(32, 70)).toBe("poor");
    expect(malikoLevel(null, 70)).toBe("unknown");
  });
});

describe("buildDailyNote", () => {
  it("skips buoys with no data and does not send when nothing is observed", () => {
    const empty: BuoyReading = { ...pauwela, id: "51205", windKt: null, windCardinal: null, swellM: null, swellCardinal: null, swellPeriodS: null };
    expect(buildDailyNote([empty, { ...empty, id: "51213" }, { ...empty, id: "51001" }]).send).toBe(false);
  });

  it("prefers Pauwela, then Lanai, then the open-ocean buoy", () => {
    const offshore: BuoyReading = { ...pauwela, id: "51001", windKt: 9, windCardinal: "E" };
    const lanai: BuoyReading = { ...pauwela, id: "51213", windKt: 12 };
    expect(buildDailyNote([{ ...pauwela, windKt: null, windCardinal: null, swellM: null, swellCardinal: null, swellPeriodS: null }, lanai, offshore]).observedFrom).toBe("51213");
    expect(buildDailyNote([{ ...pauwela, windKt: null, windCardinal: null, swellM: null, swellCardinal: null, swellPeriodS: null }, { ...lanai, windKt: null, windCardinal: null, swellM: null, swellCardinal: null, swellPeriodS: null }, offshore]).observedFrom).toBe("51001");
  });

  it("splits a short measured line from an afternoon estimate and keeps three estimated slots", () => {
    const note = buildDailyNote([pauwela]);
    expect(note.send).toBe(true);
    expect(note.title).toBe("Ocean State · Maui 7:00");
    expect(note.body.startsWith("Medido ahora:")).toBe(true);
    expect(note.body).toContain("viento NE 17 kn (ráfagas 22)");
    expect(note.body).toContain("oleaje N 1,5 m a 8 s");
    expect(note.body).toContain("Estimado:");
    expect(note.body).not.toMatch(/pronóstico|va a estar/i);
    expect(note.body.length).toBeLessThanOrEqual(200);
    expect(note.slots.map((slot) => slot.id)).toEqual(["manana", "mediodia", "tarde"]);
    expect(note.slots.every((slot) => slot.estimate)).toBe(true);
    const afternoon = note.slots[2];
    expect(afternoon.windKt?.[0]).toBeGreaterThan(17);
    expect(afternoon.swellM).toBeLessThan(1.5);
    expect(afternoon.swellPeriodS).toBe(8);
    expect(afternoon.swellCardinal).toBe("N");
    expect(afternoon.maliko).toBe("good");
    expect(note.body).toContain("Maliko mejor después del mediodía");
  });
});
