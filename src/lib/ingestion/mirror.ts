import { DEFAULT_FALLBACK_MIRRORS } from "@/lib/constants";
import type { MirrorEndpoint } from "@/types/intel";

const STATUS_URL = "https://status.d420.de/";
const BASE_HEALTH = 0.55;

function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function toMirrorSnapshot(pool: MirrorEndpoint[]): Record<string, Partial<MirrorEndpoint>> {
  return pool.reduce<Record<string, Partial<MirrorEndpoint>>>((acc, mirror) => {
    acc[mirror.host] = {
      healthScore: mirror.healthScore,
      lastCheckedAt: mirror.lastCheckedAt,
      supportsSearchHtml: mirror.supportsSearchHtml,
    };
    return acc;
  }, {});
}

function decodeMirrorHref(value: string): string {
  return value.replaceAll("&#x2F;", "/").replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

export function parseMirrorHosts(statusHtml: string): string[] {
  const discovered = new Set<string>();

  const encodedMatches = statusHtml.matchAll(/href="https:&\#x2F;&\#x2F;([^"<]+)"/gi);
  for (const match of encodedMatches) {
    const host = decodeMirrorHref(match[1]);
    if (host.startsWith("nitter")) {
      discovered.add(host);
    }
  }

  const directMatches = statusHtml.matchAll(/href="https:\/\/([^"<\/]+)"/gi);
  for (const match of directMatches) {
    const host = decodeMirrorHref(match[1]);
    if (host.startsWith("nitter")) {
      discovered.add(host);
    }
  }

  return [...discovered];
}

export async function discoverMirrorHosts(): Promise<string[]> {
  const response = await fetch(STATUS_URL, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Mirror discovery failed with status ${response.status}`);
  }

  const html = await response.text();
  const discovered = parseMirrorHosts(html);

  if (discovered.length === 0) {
    throw new Error("Mirror discovery returned zero hosts.");
  }

  return discovered;
}

export function createMirrorPool(
  hosts: string[],
  savedMap?: Record<string, Partial<MirrorEndpoint>>
): MirrorEndpoint[] {
  const mergedHosts = new Set([...hosts, ...DEFAULT_FALLBACK_MIRRORS]);

  return [...mergedHosts].map((host) => {
    const saved = savedMap?.[host];
    return {
      host,
      healthScore: typeof saved?.healthScore === "number" ? saved.healthScore : BASE_HEALTH,
      lastCheckedAt: saved?.lastCheckedAt ?? null,
      supportsSearchHtml: saved?.supportsSearchHtml ?? true,
    };
  });
}

export function applyMirrorOutcome(
  pool: MirrorEndpoint[],
  host: string,
  ok: boolean
): MirrorEndpoint[] {
  return pool.map((mirror) => {
    if (mirror.host !== host) {
      return mirror;
    }

    return {
      ...mirror,
      healthScore: ok ? clamp(mirror.healthScore + 0.1) : clamp(mirror.healthScore - 0.18),
      lastCheckedAt: new Date().toISOString(),
      supportsSearchHtml: ok ? true : mirror.supportsSearchHtml,
    };
  });
}

export function rankMirrors(pool: MirrorEndpoint[]): MirrorEndpoint[] {
  return [...pool].sort((a, b) => b.healthScore - a.healthScore);
}
