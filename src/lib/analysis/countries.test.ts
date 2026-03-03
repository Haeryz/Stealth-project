import { describe, expect, it } from "vitest";
import { inferCountryHints, toCanonicalCountryName } from "@/lib/analysis/countries";

describe("country matcher", () => {
  it("maps canonical country names and common aliases", () => {
    const hints = inferCountryHints(
      "US and UK officials discussed logistics with drc units near South Sudan and Czech Republic borders."
    );

    expect(hints).toEqual(
      expect.arrayContaining(["United States of America", "United Kingdom", "Dem. Rep. Congo", "S. Sudan", "Czechia"])
    );
  });

  it("skips ambiguous terms by default", () => {
    const hints = inferCountryHints("An analyst in georgia discussed domestic politics.");
    expect(hints).toHaveLength(0);
  });

  it("canonicalizes aliases consistently", () => {
    expect(toCanonicalCountryName("czech republic")).toBe("Czechia");
    expect(toCanonicalCountryName("cote d'ivoire")).toBe("Côte d'Ivoire");
    expect(toCanonicalCountryName("unknown place")).toBeNull();
  });
});
