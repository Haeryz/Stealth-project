import type { QueryChannel } from "@/types/intel";

export const STORAGE_KEYS = {
  PROXY_HEALTH: "stealth.proxy.health.v1",
  MIRROR_HEALTH: "stealth.mirror.health.v1",
  POST_CACHE: "stealth.posts.cache.v1",
  LAST_SUCCESS: "stealth.last.success.v1",
};

export const BASE_SEED_CHANNELS: QueryChannel[] = [
  {
    id: "seed-global-war",
    label: "Global War",
    query: "war OR invasion OR missile strike OR ceasefire",
    kind: "seed",
    score: 1,
    lastUsedIso: null,
  },
  {
    id: "seed-eastern-europe",
    label: "Eastern Europe",
    query: "ukraine OR russia OR black sea OR drone strike",
    kind: "seed",
    score: 1,
    lastUsedIso: null,
  },
  {
    id: "seed-middle-east",
    label: "Middle East",
    query: "gaza OR israel OR iran OR hezbollah OR red sea",
    kind: "seed",
    score: 1,
    lastUsedIso: null,
  },
  {
    id: "seed-africa",
    label: "Africa Flashpoints",
    query: "sudan OR sahel OR ethiopia OR drc OR insurgency",
    kind: "seed",
    score: 1,
    lastUsedIso: null,
  },
  {
    id: "seed-asia-pacific",
    label: "Asia-Pacific",
    query: "taiwan OR south china sea OR myanmar OR korea OR military",
    kind: "seed",
    score: 1,
    lastUsedIso: null,
  },
];

export const DEFAULT_FALLBACK_MIRRORS = [
  "nitter.tiekoetter.com",
  "nitter.catsarch.com",
  "nitter.space",
  "nitter.net",
  "nitter.poast.org",
  "nitter.privacyredirect.com",
];

export const PROXY_TEMPLATES = [
  "https://api.codetabs.com/v1/proxy/?quest={url}",
  "https://api.allorigins.win/raw?url={url}",
  "https://cors.isomorphic-git.org/{raw}",
  "https://thingproxy.freeboard.io/fetch/{raw}",
  "https://r.jina.ai/http://{stripped}",
];

export const STOPWORDS = new Set([
  "the",
  "and",
  "that",
  "this",
  "with",
  "from",
  "they",
  "will",
  "have",
  "been",
  "were",
  "about",
  "into",
  "your",
  "their",
  "just",
  "more",
  "than",
  "when",
  "where",
  "what",
  "which",
  "http",
  "https",
  "www",
  "would",
  "could",
  "should",
  "today",
  "tomorrow",
  "yesterday",
  "very",
  "some",
  "there",
  "here",
  "also",
  "news",
  "update",
  "breaking",
]);

export const NEGATIVE_LEXICON = [
  "attack",
  "strike",
  "killed",
  "casualty",
  "missile",
  "bomb",
  "invasion",
  "offensive",
  "war",
  "conflict",
  "sanction",
  "siege",
];

export const POSITIVE_LEXICON = [
  "ceasefire",
  "talks",
  "truce",
  "agreement",
  "deescalation",
  "withdrawal",
  "aid",
  "peace",
];

export const SCRAPE_INTERVAL_MS = 90_000;
export const MIRROR_REFRESH_MS = 15 * 60_000;
export const MAX_POST_CACHE = 800;
export const MAX_FEED_ITEMS = 250;
export const STALE_AFTER_MS = 4 * 60_000;
