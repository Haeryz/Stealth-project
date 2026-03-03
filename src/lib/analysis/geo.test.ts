import { describe, expect, it } from "vitest";
import { buildCountrySignals, hydratePostCountryHints } from "@/lib/analysis/geo";
import type { XPost } from "@/types/intel";

const NOW = "2026-03-03T12:00:00.000Z";

function makePost(partial: Partial<XPost>): XPost {
  return {
    tweetId: partial.tweetId ?? "1",
    authorHandle: partial.authorHandle ?? "alpha",
    authorName: partial.authorName ?? "Alpha",
    text: partial.text ?? "",
    createdAtIso: partial.createdAtIso ?? NOW,
    canonicalUrl: partial.canonicalUrl ?? "https://x.com/alpha/status/1",
    topicHints: partial.topicHints ?? [],
    countryHints: partial.countryHints ?? [],
    fetchedAtIso: partial.fetchedAtIso ?? NOW,
  };
}

describe("country geo analysis", () => {
  it("builds country signals from hydrated hints", () => {
    const posts: XPost[] = [
      makePost({
        tweetId: "1",
        text: "Ceasefire talks continue around Kyiv",
        topicHints: ["ceasefire"],
        countryHints: ["Ukraine"],
      }),
      makePost({
        tweetId: "2",
        text: "US advisors and UK observers deployed nearby",
        topicHints: ["advisors"],
        countryHints: [],
      }),
    ];

    const signals = buildCountrySignals(posts, null);

    expect(signals.some((signal) => signal.country === "Ukraine")).toBe(true);
    expect(signals.some((signal) => signal.country === "United States of America")).toBe(true);
    expect(signals.some((signal) => signal.country === "United Kingdom")).toBe(true);
  });

  it("honors topic query filtering", () => {
    const posts: XPost[] = [
      makePost({
        tweetId: "a",
        text: "ceasefire under discussion in Israel",
        topicHints: ["ceasefire"],
      }),
      makePost({
        tweetId: "b",
        text: "logistics update in France",
        topicHints: ["logistics"],
      }),
    ];

    const signals = buildCountrySignals(posts, "ceasefire");
    expect(signals).toHaveLength(1);
    expect(signals[0].country).toBe("Israel");
  });

  it("rehydrates country hints from text for legacy cached posts", () => {
    const legacyPosts = [
      {
        tweetId: "legacy-1",
        authorHandle: "legacy",
        authorName: "Legacy",
        text: "Breaking from Ukraine frontline",
        createdAtIso: NOW,
        canonicalUrl: "https://x.com/legacy/status/1",
        topicHints: [],
        geoHints: ["Middle East"],
        fetchedAtIso: NOW,
      },
    ];

    const hydrated = hydratePostCountryHints(legacyPosts);

    expect(hydrated[0].countryHints).toEqual(["Ukraine"]);
  });
});
