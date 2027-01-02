import { describe, expect, it } from "vitest";

import { formatObservationAge, observationAgeMinutes } from "../../src/lib/ocean/source-age";

describe("observation age", () => {
  it("uses the observation timestamp instead of a frozen freshness value", () => {
    const now = Date.parse("2027-01-02T08:00:00.000Z");
    expect(observationAgeMinutes({
      observedAt: "2027-01-02T06:30:00.000Z",
      freshnessMinutes: 12,
    }, now)).toBe(90);
  });

  it("formats longer ages without calling them live minutes", () => {
    expect(formatObservationAge(12)).toBe("12 min");
    expect(formatObservationAge(90)).toBe("2 hr");
  });
});
