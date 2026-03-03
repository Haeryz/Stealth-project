export type PipelineHealth = "healthy" | "degraded" | "offline";

export type ProxyEndpoint = {
  id: string;
  template: string;
  healthScore: number;
  lastCheckedAt: string | null;
  consecutiveFailures: number;
};

export type MirrorEndpoint = {
  host: string;
  healthScore: number;
  lastCheckedAt: string | null;
  supportsSearchHtml: boolean;
};

export type XPost = {
  tweetId: string;
  authorHandle: string;
  authorName: string | null;
  text: string;
  createdAtIso: string | null;
  canonicalUrl: string;
  topicHints: string[];
  countryHints: string[];
  fetchedAtIso: string;
};

export type TopicCluster = {
  id: string;
  label: string;
  query: string;
  score: number;
  velocity1h: number;
  sampleTweetIds: string[];
  countryWeights: Record<string, number>;
  lastUpdatedIso: string;
};

export type AppState = {
  posts: XPost[];
  topics: TopicCluster[];
  selectedTopicId: string | null;
  selectedCountries: string[];
  pipelineHealth: PipelineHealth;
  freshness: {
    lastSuccessIso: string | null;
    isStale: boolean;
  };
};

export type QueryChannel = {
  id: string;
  label: string;
  query: string;
  kind: "seed" | "emergent";
  score: number;
  lastUsedIso: string | null;
};

export type CountrySignal = {
  country: string;
  countryId: string;
  score: number;
};

export type FetchAttempt = {
  proxyId: string;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
};

export type FetchResult = {
  html: string;
  proxyId: string;
  attempts: FetchAttempt[];
};
