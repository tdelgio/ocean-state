import { describe, expect, it } from "vitest";

import { parseMauiMarineForecastProduct } from "../../src/lib/ocean/marine";

const bulletin = `
FZHW50 PHFO 291200
Coastal Waters Forecast
National Weather Service Honolulu HI

PHZ117-291200-
Maui County Windward Waters-
.TODAY...East winds 15 to 20 knots. Seas 8 to 9 feet.
Wave Detail: North northwest 8 feet at 14 seconds and east
southeast 6 feet at 6 seconds.
.TONIGHT...East winds 15 knots. Seas 7 feet.
Wave Detail: North northwest 7 feet at 13 seconds.
.WED...East winds 15 knots. Seas 6 feet.
Wave Detail: North 6 feet at 12 seconds.
.WED NIGHT...East winds 10 to 15 knots. Seas 5 feet.
Wave Detail: North 5 feet at 11 seconds.
$$
PHZ118-291200-
Maui County Leeward Waters-
.TODAY...East winds 10 knots. Seas 4 to 6 feet.
Wave Detail: East 5 feet at 5 seconds and north northwest 4 feet
at 13 seconds.
.TONIGHT...East winds 10 knots. Seas 3 to 5 feet.
Wave Detail: East 4 feet at 5 seconds.
.WED...East winds 10 knots. Seas 3 to 4 feet.
Wave Detail: East 3 feet at 5 seconds.
.WED NIGHT...East winds 5 to 10 knots. Seas 3 feet.
Wave Detail: East 3 feet at 5 seconds.
$$
`;

describe("parseMauiMarineForecastProduct", () => {
  it("keeps every published wave-detail component on the same forecast period", () => {
    const parsed = parseMauiMarineForecastProduct(bulletin, "2026-12-29T12:00:00Z");
    expect(parsed.windward[0]?.waveComponents).toEqual([
      { directionCardinal: "NNW", heightFt: 8, periodSec: 14 },
      { directionCardinal: "ESE", heightFt: 6, periodSec: 6 },
    ]);
    expect(parsed.leeward[0]?.waveComponents).toEqual([
      { directionCardinal: "E", heightFt: 5, periodSec: 5 },
      { directionCardinal: "NNW", heightFt: 4, periodSec: 13 },
    ]);
    expect(parsed.windward[0]?.groundswell).toMatchObject({ heightFt: 8, periodSec: 14, directionCardinal: "NNW" });
    expect(parsed.windward[0]?.bumpEnergy).toMatchObject({ heightFt: 6, periodSec: 6, directionCardinal: "ESE" });
  });
});
