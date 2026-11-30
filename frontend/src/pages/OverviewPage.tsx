import { useState } from "react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/Access";
import { Icon, type IconName } from "../components/icons";
import { ErrorState, LoadingState, StatusBadge } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime, formatLatency, formatLoss } from "../lib/format";
import { api } from "../services/api";
import "./overview.css";

const eventTypes: Record<string, { label: string; icon: IconName }> = {
  discovery: { label: "Discovery", icon: "discovery" },
  connectivity: { label: "Connectivity", icon: "pulse" },
  monitoring: { label: "Monitoring", icon: "analytics" },
  security: { label: "Service checks", icon: "security" },
  report: { label: "Reports", icon: "reports" },
};

export default function OverviewPage() {
  const admin = useAdmin();
  const [eventFilter, setEventFilter] = useState("");
  const { data, loading, error, refetch } = useAsync(() => api.dashboard(), []);
  const network = useAsync(() => api.networkInfo(), []);
  const metrics: [string, string, IconName, string][] = data ? [
    ["Devices", data.devices_total.toLocaleString(), "devices", "/devices"],
    ["Monitoring sessions", data.active_monitoring_sessions.toLocaleString(), "pulse", "/analytics"],
    ["Average latency", formatLatency(data.avg_latency_ms), "analytics", "/analytics"],
    ["Packet loss", formatLoss(data.packet_loss_percent), "diagnostics", "/analytics"],
  ] : [];
  const events = data?.recent_activity ?? [];
  const filtered = events.filter(item => !eventFilter || item.activity_type === eventFilter);

  return (
    <div className="overview activity-screen">
      <header className="overview-heading">
        <div>
          <h1>Network activity</h1>
          {data?.latest_observation_at && <p className="activity-updated">Latest observation · {formatDateTime(data.latest_observation_at)}</p>}
        </div>
        <div className="overview-actions">
          <button className="btn-secondary" onClick={() => { refetch(); network.refetch(); }} disabled={loading}>
            <Icon name="refresh" className="h-4 w-4" />{loading ? "Refreshing…" : "Refresh"}
          </button>
          {admin && <Link to="/discovery" className="btn-primary">Discover devices</Link>}
        </div>
      </header>

      {!data && (loading ? <LoadingState label="Loading network…" /> :
        <ErrorState title="Dashboard unavailable" error={error ?? { message: "Try refreshing the dashboard." }} onRetry={refetch} />)}
      {data && <>
        {error && <p role="status" className="overview-muted">Showing the last available results.</p>}
        <div className="activity-metrics">
          {metrics.map(([label, value, icon, path]) => <Link to={path} key={label}>
            <span className="activity-metric-label"><Icon name={icon} />{label}</span>
            <strong>{value}</strong>
          </Link>)}
        </div>
        <div className="overview-columns">
          <section className="overview-section">
            <header><h2>Recent activity</h2>
              {(events.length > 0 || eventFilter) && <select className="activity-filter" aria-label="Filter activity by type"
                value={eventFilter} onChange={event => setEventFilter(event.target.value)}>
                <option value="">All events</option>
                {Object.entries(eventTypes).map(([type, { label }]) => <option value={type} key={type}>{label}</option>)}
              </select>}
            </header>
            {!filtered.length ? <div className="overview-empty">
              <p>{eventFilter ? "No recent events of this type" : "No activity recorded yet"}</p>
              {eventFilter && <button className="link" onClick={() => setEventFilter("")}>Show all events</button>}
            </div> :
              <ol className="activity-events">
                {filtered.map((item, index) => {
                  const type = eventTypes[item.activity_type] ?? { label: item.activity_type, icon: "info" };
                  return <li key={`${item.activity_type}-${item.timestamp}-${item.title}-${index}`}>
                    <details>
                      <summary>
                        <span className="event-marker"><Icon name={type.icon} /></span>
                        <span className="event-text"><strong>{item.title}</strong>
                          <time dateTime={item.timestamp}>{formatDateTime(item.timestamp)}</time>
                        </span>
                        <Icon name="chevron" className="event-chevron" />
                      </summary>
                      <div className="event-body">
                        <p>{item.description}</p>
                        {item.status && <StatusBadge value={item.status} />}
                      </div>
                    </details>
                  </li>;
                })}
              </ol>}
          </section>
          <section className="overview-section">
            <header><h2>Network details</h2><Link to="/devices" className="link">View devices</Link></header>
            <dl className="overview-details">
              <div><dt>Local IP</dt><dd>{network.data?.local_ipv4 ?? "N/A"}</dd></div>
              <div><dt>Network range</dt><dd>{network.data?.network_cidr ?? "N/A"}</dd></div>
              <div><dt>Responding hosts</dt><dd>{data.responding_hosts} / {data.devices_total}</dd></div>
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
