import { describe, expect, it } from "vitest";
import { applyProxyAttempt, createProxyPool } from "@/lib/ingestion/proxy";

describe("proxy pool health", () => {
  it("boosts health on success", () => {
    const pool = createProxyPool();
    const target = pool[0];

    const updated = applyProxyAttempt(pool, {
      proxyId: target.id,
      ok: true,
      statusCode: 200,
      latencyMs: 321,
    });

    expect(updated[0].healthScore).toBeGreaterThan(target.healthScore);
    expect(updated[0].consecutiveFailures).toBe(0);
  });

  it("reduces health on failure", () => {
    const pool = createProxyPool();
    const target = pool[0];

    const updated = applyProxyAttempt(pool, {
      proxyId: target.id,
      ok: false,
      statusCode: 403,
      latencyMs: 220,
    });

    expect(updated[0].healthScore).toBeLessThan(target.healthScore);
    expect(updated[0].consecutiveFailures).toBe(1);
  });
});
