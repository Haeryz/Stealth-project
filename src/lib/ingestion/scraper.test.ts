import { describe, expect, it } from "vitest";
import { parseNitterSearchHtml } from "@/lib/ingestion/scraper";

describe("parseNitterSearchHtml", () => {
  it("extracts timeline rows into normalized X posts", () => {
    const html = `
      <div class="timeline-item " data-username="ExampleHandle">
        <div class="fullname-and-username">
          <a class="fullname" href="/ExampleHandle" title="Example Name">Example Name</a>
        </div>
        <span class="tweet-date">
          <a href="/ExampleHandle/status/2028123456789#m" title="Mar 3, 2026 11:10 AM UTC">1m</a>
        </span>
        <div class="tweet-content media-body" dir="auto">Breaking: ceasefire talks in Gaza tonight #ceasefire</div>
      </div>
    `;

    const posts = parseNitterSearchHtml(html, "2026-03-03T11:10:00.000Z");

    expect(posts).toHaveLength(1);
    expect(posts[0].tweetId).toBe("2028123456789");
    expect(posts[0].authorHandle).toBe("ExampleHandle");
    expect(posts[0].canonicalUrl).toBe("https://x.com/ExampleHandle/status/2028123456789");
    expect(posts[0].topicHints).toContain("ceasefire");
  });

  it("skips malformed timeline chunks", () => {
    const html = `<div class="timeline-item " data-username="Broken"><div class="tweet-content media-body" dir="auto">No date</div></div>`;
    const posts = parseNitterSearchHtml(html, "2026-03-03T11:10:00.000Z");
    expect(posts).toHaveLength(0);
  });
});
