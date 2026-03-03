"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BASE_SEED_CHANNELS,
  MAX_FEED_ITEMS,
  MAX_POST_CACHE,
  MIRROR_REFRESH_MS,
  SCRAPE_INTERVAL_MS,
  STALE_AFTER_MS,
  STORAGE_KEYS,
} from "@/lib/constants";
import { buildCountrySignals, hydratePostCountryHints } from "@/lib/analysis/geo";
import { aggregateSentiment, buildTopicClusters, evolveChannels } from "@/lib/analysis/topics";
import { createMirrorPool, discoverMirrorHosts, toMirrorSnapshot } from "@/lib/ingestion/mirror";
import { createProxyPool, toProxySnapshot } from "@/lib/ingestion/proxy";
import { dedupePosts } from "@/lib/ingestion/scraper";
import { runPipelineCycle } from "@/lib/pipeline/cycle";
import { loadJson, saveJson } from "@/lib/state/storage";
import type { AppState, MirrorEndpoint, ProxyEndpoint, QueryChannel, TopicCluster, XPost } from "@/types/intel";

function limitPosts(posts: XPost[]): XPost[] {
  const sorted = [...posts].sort((a, b) => {
    const dateA = Date.parse(a.createdAtIso ?? a.fetchedAtIso);
    const dateB = Date.parse(b.createdAtIso ?? b.fetchedAtIso);
    return dateB - dateA;
  });

  return sorted.slice(0, MAX_POST_CACHE);
}

function mergePosts(existing: XPost[], incoming: XPost[]): XPost[] {
  return limitPosts(dedupePosts([...incoming, ...existing]));
}

function computeHealth(successful: number, failed: number): AppState["pipelineHealth"] {
  if (successful === 0 && failed > 0) {
    return "offline";
  }
  if (failed > successful) {
    return "degraded";
  }
  return "healthy";
}

export function useIntelPipeline() {
  const [posts, setPosts] = useState<XPost[]>([]);
  const [topics, setTopics] = useState<TopicCluster[]>([]);
  const [channels, setChannels] = useState<QueryChannel[]>(BASE_SEED_CHANNELS);
  const [proxies, setProxies] = useState<ProxyEndpoint[]>([]);
  const [mirrors, setMirrors] = useState<MirrorEndpoint[]>([]);
  const [pipelineHealth, setPipelineHealth] = useState<AppState["pipelineHealth"]>("degraded");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [lastSuccessIso, setLastSuccessIso] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isRunning = useRef(false);
  const lastMirrorRefresh = useRef(0);

  useEffect(() => {
    const cachedPosts = loadJson<unknown[]>(STORAGE_KEYS.POST_CACHE, []);
    const savedProxyState = loadJson<Record<string, Partial<ProxyEndpoint>>>(STORAGE_KEYS.PROXY_HEALTH, {});
    const savedMirrorState = loadJson<Record<string, Partial<MirrorEndpoint>>>(STORAGE_KEYS.MIRROR_HEALTH, {});
    const savedLastSuccess = loadJson<string | null>(STORAGE_KEYS.LAST_SUCCESS, null);

    const hydratedCachedPosts = hydratePostCountryHints(cachedPosts as Parameters<typeof hydratePostCountryHints>[0]);
    setPosts(hydratedCachedPosts.slice(0, MAX_POST_CACHE));
    setProxies(createProxyPool(savedProxyState));
    setMirrors(createMirrorPool([], savedMirrorState));
    setLastSuccessIso(savedLastSuccess);
  }, []);

  const refreshMirrorList = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastMirrorRefresh.current < MIRROR_REFRESH_MS) {
      return;
    }

    try {
      const discovered = await discoverMirrorHosts();
      setMirrors((current) => {
        const snapshot = toMirrorSnapshot(current);
        return createMirrorPool(discovered, snapshot);
      });
      lastMirrorRefresh.current = now;
    } catch {
      // Keep current mirror pool when discovery fails.
    }
  }, []);

  const runCycle = useCallback(async () => {
    if (isRunning.current || proxies.length === 0 || mirrors.length === 0) {
      return;
    }

    isRunning.current = true;
    setIsRefreshing(true);

    try {
      const cycle = await runPipelineCycle({
        channels,
        mirrors,
        proxies,
      });

      setMirrors(cycle.updatedMirrors);
      setProxies(cycle.updatedProxies);

      const nextPosts = mergePosts(posts, cycle.posts);
      setPosts(nextPosts);

      const nextTopics = buildTopicClusters(nextPosts);
      setTopics(nextTopics);
      setChannels(evolveChannels(BASE_SEED_CHANNELS, nextTopics));

      const nextHealth = computeHealth(cycle.stats.successfulQueries, cycle.stats.failedQueries);
      setPipelineHealth(nextHealth);

      saveJson(STORAGE_KEYS.PROXY_HEALTH, toProxySnapshot(cycle.updatedProxies));
      saveJson(STORAGE_KEYS.MIRROR_HEALTH, toMirrorSnapshot(cycle.updatedMirrors));
      saveJson(STORAGE_KEYS.POST_CACHE, nextPosts);

      if (cycle.stats.successfulQueries > 0) {
        const nowIso = new Date().toISOString();
        setLastSuccessIso(nowIso);
        saveJson(STORAGE_KEYS.LAST_SUCCESS, nowIso);
      }
    } finally {
      isRunning.current = false;
      setIsRefreshing(false);
    }
  }, [channels, mirrors, posts, proxies]);

  useEffect(() => {
    if (proxies.length === 0 || mirrors.length === 0) {
      return;
    }

    refreshMirrorList(true);
    runCycle();

    const interval = window.setInterval(async () => {
      await refreshMirrorList();
      await runCycle();
    }, SCRAPE_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [mirrors.length, proxies.length, refreshMirrorList, runCycle]);

  const freshness = useMemo(() => {
    const stale = !lastSuccessIso || Date.now() - Date.parse(lastSuccessIso) > STALE_AFTER_MS;
    return {
      lastSuccessIso,
      isStale: stale,
    };
  }, [lastSuccessIso]);

  const selectedTopicQuery = useMemo(() => {
    if (!selectedTopicId) {
      return null;
    }
    return topics.find((topic) => topic.id === selectedTopicId)?.query ?? null;
  }, [selectedTopicId, topics]);

  const filteredPosts = useMemo(() => {
    const selectedCountrySet = new Set(selectedCountries);

    return posts.filter((post) => {
      const topicPass = !selectedTopicQuery || post.text.toLowerCase().includes(selectedTopicQuery.toLowerCase());
      const countryPass =
        selectedCountrySet.size === 0 || post.countryHints.some((country) => selectedCountrySet.has(country));
      return topicPass && countryPass;
    });
  }, [posts, selectedCountries, selectedTopicQuery]);

  const countrySignals = useMemo(
    () => buildCountrySignals(filteredPosts, selectedTopicQuery),
    [filteredPosts, selectedTopicQuery]
  );

  const sentiment = useMemo(() => aggregateSentiment(filteredPosts), [filteredPosts]);

  const visibleTopics = useMemo(() => topics.slice(0, 12), [topics]);

  const visibleFeed = useMemo(() => filteredPosts.slice(0, MAX_FEED_ITEMS), [filteredPosts]);

  return {
    posts: visibleFeed,
    allPosts: posts,
    topics: visibleTopics,
    channels,
    proxies,
    mirrors,
    countrySignals,
    sentiment,
    pipelineHealth,
    freshness,
    selectedTopicId,
    selectedCountries,
    isRefreshing,
    setSelectedTopicId,
    setSelectedCountries,
    refreshNow: runCycle,
  };
}
