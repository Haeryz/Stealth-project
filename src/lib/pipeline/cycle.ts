import type { MirrorEndpoint, ProxyEndpoint, QueryChannel, XPost } from "@/types/intel";
import { applyMirrorOutcome, rankMirrors } from "@/lib/ingestion/mirror";
import { applyProxyAttempt } from "@/lib/ingestion/proxy";
import { dedupePosts, pickScrapeHosts, scrapeChannelFromMirror } from "@/lib/ingestion/scraper";
import { hydratePostCountryHints } from "@/lib/analysis/geo";

export type CycleStats = {
  successfulQueries: number;
  failedQueries: number;
  attemptCount: number;
};

export type CycleResult = {
  posts: XPost[];
  updatedMirrors: MirrorEndpoint[];
  updatedProxies: ProxyEndpoint[];
  stats: CycleStats;
};

function pickChannels(channels: QueryChannel[], maxChannels: number): QueryChannel[] {
  return [...channels]
    .sort((a, b) => {
      if (a.kind !== b.kind) {
        return a.kind === "seed" ? -1 : 1;
      }
      return b.score - a.score;
    })
    .slice(0, maxChannels);
}

export async function runPipelineCycle(options: {
  channels: QueryChannel[];
  mirrors: MirrorEndpoint[];
  proxies: ProxyEndpoint[];
  maxChannels?: number;
  maxMirrorsPerQuery?: number;
}): Promise<CycleResult> {
  const maxChannels = options.maxChannels ?? 5;
  const maxMirrorsPerQuery = options.maxMirrorsPerQuery ?? 4;

  const channels = pickChannels(options.channels, maxChannels);
  let mirrors = [...options.mirrors];
  let proxies = [...options.proxies];

  const fetchedPosts: XPost[] = [];
  const stats: CycleStats = {
    successfulQueries: 0,
    failedQueries: 0,
    attemptCount: 0,
  };

  for (const channel of channels) {
    const mirrorCandidates = pickScrapeHosts(rankMirrors(mirrors), maxMirrorsPerQuery);
    let queryResolved = false;

    for (const mirror of mirrorCandidates) {
      try {
        const result = await scrapeChannelFromMirror({
          host: mirror.host,
          query: channel.query,
          proxyPool: proxies,
        });

        for (const attempt of result.attempts) {
          proxies = applyProxyAttempt(proxies, attempt);
          stats.attemptCount += 1;
        }

        if (result.posts.length > 0) {
          mirrors = applyMirrorOutcome(mirrors, mirror.host, true);
          fetchedPosts.push(...result.posts);
          stats.successfulQueries += 1;
          queryResolved = true;
          break;
        }

        mirrors = applyMirrorOutcome(mirrors, mirror.host, false);
      } catch (error) {
        const attempts =
          typeof error === "object" && error && "attempts" in error
            ? (error as { attempts?: Array<{ proxyId: string; ok: boolean; statusCode: number | null; latencyMs: number }> }).attempts
            : [];

        if (attempts && attempts.length > 0) {
          for (const attempt of attempts) {
            proxies = applyProxyAttempt(proxies, attempt);
            stats.attemptCount += 1;
          }
        }

        mirrors = applyMirrorOutcome(mirrors, mirror.host, false);
      }
    }

    if (!queryResolved) {
      stats.failedQueries += 1;
    }
  }

  return {
    posts: hydratePostCountryHints(dedupePosts(fetchedPosts)),
    updatedMirrors: mirrors,
    updatedProxies: proxies,
    stats,
  };
}
