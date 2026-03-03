import { NEGATIVE_LEXICON, POSITIVE_LEXICON, STOPWORDS } from "@/lib/constants";
import { slugify, tokenize } from "@/lib/utils/text";
import type { QueryChannel, TopicCluster, XPost } from "@/types/intel";

function tokenWeight(post: XPost): number {
  const ts = post.createdAtIso ? Date.parse(post.createdAtIso) : Date.parse(post.fetchedAtIso);
  const ageHours = Math.max(0, (Date.now() - ts) / (1000 * 60 * 60));
  return Math.exp(-ageHours / 8);
}

function buildCountryWeights(posts: XPost[]): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const post of posts) {
    for (const country of post.countryHints) {
      weights[country] = (weights[country] ?? 0) + tokenWeight(post);
    }
  }
  return weights;
}

function computeVelocity(posts: XPost[]): number {
  const threshold = Date.now() - 60 * 60 * 1000;
  return posts.reduce((count, post) => {
    const ts = post.createdAtIso ? Date.parse(post.createdAtIso) : Date.parse(post.fetchedAtIso);
    return ts >= threshold ? count + 1 : count;
  }, 0);
}

export function sentimentForText(text: string): number {
  const words = tokenize(text);
  let score = 0;

  for (const word of words) {
    if (NEGATIVE_LEXICON.includes(word)) {
      score -= 1;
    }
    if (POSITIVE_LEXICON.includes(word)) {
      score += 1;
    }
  }

  return score;
}

export function aggregateSentiment(posts: XPost[]): number {
  if (posts.length === 0) {
    return 0;
  }

  const raw = posts.reduce((sum, post) => sum + sentimentForText(post.text), 0);
  return raw / posts.length;
}

export function buildTopicClusters(posts: XPost[], limit = 12): TopicCluster[] {
  const weightedFrequency = new Map<string, number>();
  const tokenToPosts = new Map<string, XPost[]>();

  for (const post of posts) {
    const weight = tokenWeight(post);
    const tokens = new Set<string>([...tokenize(post.text), ...post.topicHints.map((hint) => hint.toLowerCase())]);

    for (const token of tokens) {
      if (token.length < 3) {
        continue;
      }
      if (STOPWORDS.has(token)) {
        continue;
      }
      if (/^[0-9]+$/.test(token)) {
        continue;
      }

      weightedFrequency.set(token, (weightedFrequency.get(token) ?? 0) + weight);
      const bucket = tokenToPosts.get(token) ?? [];
      bucket.push(post);
      tokenToPosts.set(token, bucket);
    }
  }

  const rankedTokens = [...weightedFrequency.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  const now = new Date().toISOString();

  return rankedTokens.map(([token, weightedScore]) => {
    const relatedPosts = tokenToPosts.get(token) ?? [];
    const velocity = computeVelocity(relatedPosts);
    const score = weightedScore + velocity * 0.65;

    return {
      id: `topic-${slugify(token)}`,
      label: token.toUpperCase(),
      query: token,
      score,
      velocity1h: velocity,
      sampleTweetIds: relatedPosts.slice(0, 4).map((post) => post.tweetId),
      countryWeights: buildCountryWeights(relatedPosts),
      lastUpdatedIso: now,
    };
  });
}

export function evolveChannels(seedChannels: QueryChannel[], topics: TopicCluster[]): QueryChannel[] {
  const emergent = topics.slice(0, 6).map<QueryChannel>((topic) => ({
    id: `emergent-${topic.id}`,
    label: topic.label,
    query: topic.query,
    kind: "emergent",
    score: topic.score,
    lastUsedIso: null,
  }));

  return [...seedChannels, ...emergent];
}
