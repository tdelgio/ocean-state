import { describe, expect, it } from "vitest";

import {
  getAlertBarItems,
  getAlertEndLabel,
  getAlertSummaryLine,
  getNwsAlertDetailsUrl,
} from "../../src/lib/ocean/alerts";
import type { WeatherAlert } from "../../src/lib/ocean/types";

const scaDescription = `* WHAT...Northeast to east winds 25 knots or greater with seas 10
feet or higher.

* WHERE...Maalaea Bay, Pailolo and Alenuihaha Channels, Big
Island Leeward Waters and Big Island Southeast Waters.

* WHEN...Until 6 PM HST Wednesday.

* IMPACTS...Conditions will be hazardous to small craft.`;

const statementDescription = `The large northwest swell that may have potentially adversely
impacted Kahului Harbor yesterday into the early morning hours has
subsided and no longer poses a threat for harbor surges.`;

function alert(partial: Partial<WeatherAlert> & Pick<WeatherAlert, "id" | "event" | "severity">): WeatherAlert {
  return {
    headline: partial.event,
    effectiveAt: null,
    expiresAt: null,
    endsAt: null,
    description: "",
    detailsUrl: "https://www.weather.gov/hfo/",
    source: { source: "NWS alerts", status: "live", fetchedAt: "2026-12-29T13:00:00.000Z" },
    ...partial,
  };
}

describe("alert bar copy", () => {
  it("takes the NWS WHAT line without rewriting it", () => {
    expect(getAlertSummaryLine(scaDescription)).toBe(
      "Northeast to east winds 25 knots or greater with seas 10 feet or higher.",
    );
  });

  it("uses the statement paragraph when there is no WHAT block", () => {
    expect(getAlertSummaryLine(statementDescription)).toBe(
      "The large northwest swell that may have potentially adversely impacted Kahului Harbor yesterday into the early morning hours has subsided and no longer poses a threat for harbor surges.",
    );
  });

  it("shows the known end time and falls back to the NWS WHEN line", () => {
    expect(getAlertEndLabel({ endsAt: "2026-12-30T18:00:00-10:00", description: scaDescription })).toBe(
      "Until 6:00 PM Wednesday",
    );
    expect(getAlertEndLabel({ endsAt: null, description: scaDescription })).toBe("Until 6 PM HST Wednesday.");
    expect(getAlertEndLabel({ endsAt: null, description: statementDescription })).toBeNull();
  });

  it("links to the official NWS product page for the alert", () => {
    expect(getNwsAlertDetailsUrl("MWWHFO")).toBe(
      "https://forecast.weather.gov/product.php?site=HFO&product=MWW&issuedby=HFO",
    );
  });
});

describe("alert bar order", () => {
  it("puts the more severe alert first and drops local statements", () => {
    const items = getAlertBarItems([
      alert({ id: "statement", event: "Marine Weather Statement", severity: "Minor" }),
      alert({ id: "local", event: "Local Statement", severity: "Minor" }),
      alert({ id: "sca", event: "Small Craft Advisory", severity: "Minor" }),
    ]);
    expect(items.map((item) => item.id)).toEqual(["sca", "statement"]);
  });
});
