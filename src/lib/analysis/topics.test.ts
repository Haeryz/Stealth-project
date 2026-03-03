import { describe, expect, it } from "vitest";
import { buildTopicClusters } from "@/lib/analysis/topics";
import type { XPost } from "@/types/intel";

describe("buildTopicClusters", () => {
  it("builds ranked clusters from post tokens", () => {
    const posts: XPost[] = [
      {
        tweetId: "1",
        authorHandle: "alpha",
        authorName: "Alpha",
        text: "Ukraine drone strike escalation in black sea",
        createdAtIso: "2026-03-03T10:50:00.000Z",
        canonicalUrl: "https://x.com/alpha/status/1",
        topicHints: ["ukraine"],
        countryHints: ["Ukraine"],
        fetchedAtIso: "2026-03-03T10:50:20.000Z",
      },
      {
        tweetId: "2",
        authorHandle: "beta",
        authorName: "Beta",
        text: "Ceasefire talks continue in gaza and israel",
        createdAtIso: "2026-03-03T10:52:00.000Z",
        canonicalUrl: "https://x.com/beta/status/2",
        topicHints: ["ceasefire"],
        countryHints: ["Israel"],
        fetchedAtIso: "2026-03-03T10:52:10.000Z",
      },
    ];

    const topics = buildTopicClusters(posts, 8);

    expect(topics.length).toBeGreaterThan(0);
    expect(topics.some((topic) => topic.query === "ukraine")).toBe(true);
  });
});
