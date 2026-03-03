import type { FetchAttempt, MirrorEndpoint, ProxyEndpoint, XPost } from "@/types/intel";
import { fetchWithProxyRotation } from "@/lib/ingestion/proxy";
import { decodeHtml, safeDate, slugify, stripTags, tokenize } from "@/lib/utils/text";

export type ScrapeResult = {
  posts: XPost[];
  attempts: FetchAttempt[];
  host: string;
  proxyId: string | null;
};

export function buildMirrorSearchUrl(host: string, query: string): string {
  const encoded = encodeURIComponent(query);
  return `https://${host}/search?f=tweets&q=${encoded}`;
}

function extractHashtags(text: string): string[] {
  return tokenize(text)
    .filter((token) => token.startsWith("#"))
    .map((token) => token.slice(1))
    .filter((token) => token.length >= 2);
}

function parseTweetPath(path: string): { handle: string; tweetId: string } | null {
  const match = path.match(/^\/([^/]+)\/status\/(\d+)/);
  if (!match) {
    return null;
  }

  return {
    handle: match[1],
    tweetId: match[2],
  };
}

export function parseNitterSearchHtml(html: string, fetchedAtIso: string): XPost[] {
  const chunks = html.split('<div class="timeline-item ');
  if (chunks.length <= 1) {
    return [];
  }

  const parsed: XPost[] = [];

  for (let i = 1; i < chunks.length; i += 1) {
    const chunk = chunks[i];

    const usernameMatch = chunk.match(/data-username="([^"]+)"/i);
    const authorHandle = usernameMatch?.[1]?.trim();

    const fullnameMatch = chunk.match(/class="fullname"[^>]+title="([^"]+)"/i);
    const authorName = fullnameMatch ? decodeHtml(fullnameMatch[1]).trim() : null;

    const dateAnchor = chunk.match(/class="tweet-date"[^>]*>\s*<a href="([^"]+)"[^>]*title="([^"]+)"/i);
    if (!dateAnchor) {
      continue;
    }

    const path = decodeHtml(dateAnchor[1]);
    const parsedPath = parseTweetPath(path);
    if (!parsedPath) {
      continue;
    }

    const createdAtIso = safeDate(decodeHtml(dateAnchor[2]));

    const contentMatch = chunk.match(/<div class="tweet-content media-body"[^>]*>([\s\S]*?)<\/div>/i);
    const text = contentMatch ? stripTags(contentMatch[1]) : "";

    if (!text || text.length < 3) {
      continue;
    }

    const handle = parsedPath.handle || authorHandle || "unknown";
    const topicHints = extractHashtags(text);

    parsed.push({
      tweetId: parsedPath.tweetId,
      authorHandle: handle,
      authorName,
      text,
      createdAtIso,
      canonicalUrl: `https://x.com/${handle}/status/${parsedPath.tweetId}`,
      topicHints,
      countryHints: [],
      fetchedAtIso,
    });
  }

  return parsed;
}

export async function scrapeChannelFromMirror(options: {
  host: string;
  query: string;
  proxyPool: ProxyEndpoint[];
}): Promise<ScrapeResult> {
  const { host, query, proxyPool } = options;
  const url = buildMirrorSearchUrl(host, query);
  const fetchedAtIso = new Date().toISOString();

  const fetched = await fetchWithProxyRotation(url, proxyPool);
  const posts = parseNitterSearchHtml(fetched.html, fetchedAtIso);

  return {
    posts,
    attempts: fetched.attempts,
    host,
    proxyId: fetched.proxyId,
  };
}

export function dedupePosts(posts: XPost[]): XPost[] {
  const unique = new Map<string, XPost>();

  for (const post of posts) {
    const key = `${post.tweetId}:${slugify(post.authorHandle)}`;
    const existing = unique.get(key);

    if (!existing) {
      unique.set(key, post);
      continue;
    }

    const existingDate = existing.createdAtIso ? Date.parse(existing.createdAtIso) : 0;
    const nextDate = post.createdAtIso ? Date.parse(post.createdAtIso) : 0;

    if (nextDate >= existingDate) {
      unique.set(key, post);
    }
  }

  return [...unique.values()];
}

export function pickScrapeHosts(mirrors: MirrorEndpoint[], maxHosts = 4): MirrorEndpoint[] {
  return [...mirrors]
    .sort((a, b) => b.healthScore - a.healthScore)
    .slice(0, maxHosts);
}
