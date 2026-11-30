import { Link } from "react-router-dom";
import { useAdmin } from "../components/Access";
import { Icon } from "../components/icons";
import { ErrorState, LoadingState, StatusBadge } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime, formatLatency, formatLoss } from "../lib/format";
import { api } from "../services/api";

export default function OverviewPage() {
  const admin = useAdmin();
  const { data, loading, error, refetch } = useAsync(() => api.dashboard(), []);
  const network = useAsync(() => api.networkInfo(), []);
  const metrics = data ? [
    ["Devices", data.devices_total.toLocaleString()],
    ["Responding", data.responding_hosts.toLocaleString()],
    ["Average latency", formatLatency(data.avg_latency_ms)],
    ["Packet loss", formatLoss(data.packet_loss_percent)],
  ] : [];

  return (
    <div className="overview">
      <header className="overview-heading">
        <div>
          <p className="overview-context"><Icon name="topology" className="h-4 w-4" /> Local network</p>
          <h1>Network overview</h1>
        </div>
        <div className="overview-actions">
          <button className="btn-secondary" onClick={() => { refetch(); network.refetch(); }} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          {admin && <Link to="/discovery" className="btn-primary">Discover devices</Link>}
        </div>
      </header>

      {!data && (loading ? <LoadingState label="Loading network…" /> :
        <ErrorState title="Dashboard unavailable" error={error ?? { message: "Try refreshing the dashboard." }} onRetry={refetch} />)}
      {data && <>
        {error && <p role="status" className="overview-muted">Showing the last available results.</p>}
        <dl className="overview-metrics">
          {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="overview-columns">
          <section className="overview-section">
            <header><h2>Recent activity</h2></header>
            {!data.recent_activity.length ? <p className="overview-empty">No activity recorded yet</p> :
              <ul className="overview-activity">
                {data.recent_activity.slice(0, 5).map((item, index) =>
                  <li key={`${item.timestamp}-${index}`}>
                    <span>{item.title}</span>
                    <time dateTime={item.timestamp}>{formatDateTime(item.timestamp)}</time>
                  </li>
                )}
              </ul>}
          </section>
          <section className="overview-section">
            <header><h2>Network details</h2><Link to="/devices" className="link">View devices</Link></header>
            <dl className="overview-details">
              <div><dt>Local IP</dt><dd>{network.data?.local_ipv4 ?? "N/A"}</dd></div>
              <div><dt>Network range</dt><dd>{network.data?.network_cidr ?? "N/A"}</dd></div>
              <div><dt>Monitoring sessions</dt><dd>{data.active_monitoring_sessions}</dd></div>
              <div><dt>Last discovery</dt><dd>{formatDateTime(data.last_scan_at)}</dd></div>
            </dl>
            {data.no_icmp_hosts > 0 && <p className="overview-note"><StatusBadge value="no_icmp_response" /> <span>{data.no_icmp_hosts} devices</span></p>}
          </section>
        </div>
        {data.warnings.length > 0 && <details className="overview-warnings"><summary>Network notices</summary><ul>{data.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></details>}
      </>}
    </div>
  );
}
