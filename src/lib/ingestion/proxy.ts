import { PROXY_TEMPLATES } from "@/lib/constants";
import type { FetchAttempt, FetchResult, ProxyEndpoint } from "@/types/intel";

const BASE_HEALTH = 0.6;

function rankProxies(proxies: ProxyEndpoint[]): ProxyEndpoint[] {
  return [...proxies].sort((a, b) => {
    if (b.healthScore !== a.healthScore) {
      return b.healthScore - a.healthScore;
    }

    return a.consecutiveFailures - b.consecutiveFailures;
  });
}

function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

function buildProxyUrl(template: string, rawUrl: string): string {
  const stripped = rawUrl.replace(/^https?:\/\//i, "");
  return template
    .replaceAll("{url}", encodeURIComponent(rawUrl))
    .replaceAll("{raw}", rawUrl)
    .replaceAll("{stripped}", stripped);
}

function isBlockedPayload(payload: string): boolean {
  const blockedSignatures = [
    "Attention Required",
    "Too Many Requests",
    "error code: 520",
    "error code: 522",
    "Forbidden",
    "Anubis",
    "Please enable cookies",
  ];

  const lower = payload.toLowerCase();
  return blockedSignatures.some((entry) => lower.includes(entry.toLowerCase()));
}

export function createProxyPool(savedMap?: Record<string, Partial<ProxyEndpoint>>): ProxyEndpoint[] {
  return PROXY_TEMPLATES.map((template, index) => {
    const id = `proxy-${index + 1}`;
    const saved = savedMap?.[id];

    return {
      id,
      template,
      healthScore: typeof saved?.healthScore === "number" ? saved.healthScore : BASE_HEALTH,
      lastCheckedAt: saved?.lastCheckedAt ?? null,
      consecutiveFailures: saved?.consecutiveFailures ?? 0,
    };
  });
}

export function toProxySnapshot(pool: ProxyEndpoint[]): Record<string, Partial<ProxyEndpoint>> {
  return pool.reduce<Record<string, Partial<ProxyEndpoint>>>((acc, proxy) => {
    acc[proxy.id] = {
      healthScore: proxy.healthScore,
      lastCheckedAt: proxy.lastCheckedAt,
      consecutiveFailures: proxy.consecutiveFailures,
    };
    return acc;
  }, {});
}

function markSuccess(proxy: ProxyEndpoint): ProxyEndpoint {
  return {
    ...proxy,
    healthScore: clamp(proxy.healthScore + 0.12),
    consecutiveFailures: 0,
    lastCheckedAt: new Date().toISOString(),
  };
}

function markFailure(proxy: ProxyEndpoint): ProxyEndpoint {
  return {
    ...proxy,
    healthScore: clamp(proxy.healthScore - 0.18),
    consecutiveFailures: proxy.consecutiveFailures + 1,
    lastCheckedAt: new Date().toISOString(),
  };
}

export function applyProxyAttempt(pool: ProxyEndpoint[], attempt: FetchAttempt): ProxyEndpoint[] {
  return pool.map((proxy) => {
    if (proxy.id !== attempt.proxyId) {
      return proxy;
    }

    return attempt.ok ? markSuccess(proxy) : markFailure(proxy);
  });
}

export async function fetchWithProxyRotation(
  targetUrl: string,
  pool: ProxyEndpoint[],
  maxAttempts = 4,
  timeoutMs = 14_000
): Promise<FetchResult> {
  const attempts: FetchAttempt[] = [];
  const ranked = rankProxies(pool).slice(0, Math.max(1, maxAttempts));

  for (const proxy of ranked) {
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeoutHandle = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const requestUrl = buildProxyUrl(proxy.template, targetUrl);
      const response = await fetch(requestUrl, {
        signal: controller.signal,
        cache: "no-store",
      });

      const payload = await response.text();
      const elapsedMs = performance.now() - startedAt;
      const blocked = isBlockedPayload(payload);
      const ok = response.ok && !blocked && payload.trim().length > 0;

      attempts.push({
        proxyId: proxy.id,
        ok,
        statusCode: response.status,
        latencyMs: elapsedMs,
      });

      if (ok) {
        window.clearTimeout(timeoutHandle);
        return {
          html: payload,
          proxyId: proxy.id,
          attempts,
        };
      }
    } catch {
      const elapsedMs = performance.now() - startedAt;
      attempts.push({
        proxyId: proxy.id,
        ok: false,
        statusCode: null,
        latencyMs: elapsedMs,
      });
    } finally {
      window.clearTimeout(timeoutHandle);
    }
  }

  throw Object.assign(new Error("All proxy attempts failed."), {
    attempts,
  });
}
