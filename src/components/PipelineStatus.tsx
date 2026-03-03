import type { MirrorEndpoint, PipelineHealth, ProxyEndpoint } from "@/types/intel";

type Props = {
  health: PipelineHealth;
  proxies: ProxyEndpoint[];
  mirrors: MirrorEndpoint[];
  lastSuccessIso: string | null;
  stale: boolean;
  isRefreshing: boolean;
};

const HEALTH_LABELS: Record<PipelineHealth, string> = {
  healthy: "Operational",
  degraded: "Degraded",
  offline: "Offline",
};

export function PipelineStatus(props: Props) {
  const healthyProxies = props.proxies.filter((proxy) => proxy.healthScore >= 0.45).length;
  const healthyMirrors = props.mirrors.filter((mirror) => mirror.healthScore >= 0.45).length;

  return (
    <section className="panel panel-tight">
      <div className="row-between">
        <h2>Pipeline</h2>
        <span className={`status-pill status-${props.health}`}>{HEALTH_LABELS[props.health]}</span>
      </div>

      <div className="meta-grid">
        <div>
          <span className="meta-label">Proxies</span>
          <p>
            {healthyProxies}/{props.proxies.length}
          </p>
        </div>
        <div>
          <span className="meta-label">Mirrors</span>
          <p>
            {healthyMirrors}/{props.mirrors.length}
          </p>
        </div>
        <div>
          <span className="meta-label">Freshness</span>
          <p>{props.stale ? "STALE" : "LIVE"}</p>
        </div>
        <div>
          <span className="meta-label">Last Success</span>
          <p>{props.lastSuccessIso ? new Date(props.lastSuccessIso).toLocaleTimeString() : "N/A"}</p>
        </div>
      </div>

      <p className="muted">
        {props.isRefreshing
          ? "Cycle running. Probing mirrors and rotating proxies."
          : "Ready. Next scrape cycle will run automatically."}
      </p>
    </section>
  );
}
