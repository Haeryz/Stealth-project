import { countryIdFromName, inferCountryHints, toCanonicalCountryName } from "@/lib/analysis/countries";
import { tokenize } from "@/lib/utils/text";
import type { CountrySignal, XPost } from "@/types/intel";

type LegacyXPost = Omit<XPost, "countryHints"> & {
  countryHints?: string[];
  geoHints?: string[];
};

function recencyWeight(post: XPost): number {
  const ts = post.createdAtIso ? Date.parse(post.createdAtIso) : Date.parse(post.fetchedAtIso);
  const ageHours = Math.max(0, (Date.now() - ts) / (1000 * 60 * 60));
  return Math.exp(-ageHours / 10);
}

function canonicalizeHints(hints: string[]): string[] {
  const canonical = new Set<string>();
  for (const hint of hints) {
    const country = toCanonicalCountryName(hint);
    if (country) {
      canonical.add(country);
    }
  }
  return [...canonical];
}

export function buildCountrySignals(posts: XPost[], selectedTopicQuery: string | null): CountrySignal[] {
  const countryScores = new Map<string, number>();

  const targetTopic = selectedTopicQuery?.toLowerCase() ?? null;

  for (const post of posts) {
    if (targetTopic) {
      const words = tokenize(post.text);
      if (!words.some((word) => word.includes(targetTopic))) {
        continue;
      }
    }

    const hints = post.countryHints.length > 0 ? post.countryHints : inferCountryHints(post.text);
    if (hints.length === 0) {
      continue;
    }

    const weight = recencyWeight(post);
    for (const hint of hints) {
      countryScores.set(hint, (countryScores.get(hint) ?? 0) + weight);
    }
  }

  return [...countryScores.entries()]
    .map(([country, score]) => {
      const countryId = countryIdFromName(country);
      if (!countryId) {
        return null;
      }
      return {
        country,
        countryId,
        score,
      };
    })
    .filter((signal): signal is CountrySignal => signal !== null)
    .sort((a, b) => b.score - a.score);
}

export function hydratePostCountryHints(posts: LegacyXPost[]): XPost[] {
  return posts.map((post) => {
    const normalizedHints = canonicalizeHints(post.countryHints ?? []);

    return {
      tweetId: post.tweetId,
      authorHandle: post.authorHandle,
      authorName: post.authorName,
      text: post.text,
      createdAtIso: post.createdAtIso,
      canonicalUrl: post.canonicalUrl,
      topicHints: post.topicHints,
      countryHints: normalizedHints.length > 0 ? normalizedHints : inferCountryHints(post.text),
      fetchedAtIso: post.fetchedAtIso,
    };
  });
}
