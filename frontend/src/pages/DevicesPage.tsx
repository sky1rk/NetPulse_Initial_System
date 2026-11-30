import { Icon } from "../components/icons";
import { useAdmin } from "../components/Access";
import { useEffect, useState } from "react";
import "./inventory.css";
import { Link } from "react-router-dom";

import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import {
  formatCount,
  formatLatency,
  formatLoss,
} from "../lib/format";
import { api } from "../services/api";

const STATUS_OPTIONS = [
  { value: "", label: "All observations" },
  { value: "responding", label: "Active" },
  { value: "no_icmp_response", label: "No ping reply" },
  { value: "not_tested", label: "Not tested" },
  { value: "error", label: "Probe error" },
];
const PAGE_SIZE = 25;

export default function DevicesPage({ networkHome = false }: { networkHome?: boolean }) {
  const admin = useAdmin();
  const network = useAsync(() => api.networkInfo(), []);
  const overview = useAsync(() => api.dashboard(), []);
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const timer = window.setTimeout(() => { setOffset(0); setSearch(next); }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  function filterStatus(value: string) {
    setOffset(0);
    setStatus(value);
  }

  function clearFilters() {
    setOffset(0);
    setSearchInput("");
    setSearch("");
    setStatus("");
  }

  const { data, loading, error, refetch } = useAsync(
    () =>
      api.devices({
        status: status || undefined,
        search: search || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
    [status, search, offset],
  );

  const hasFilters = Boolean(status || searchInput || search);
  useEffect(() => {
    if (data && !loading && data.offset === offset && offset > 0 && offset >= data.total) {
      setOffset(Math.max(0, Math.floor((data.total - 1) / PAGE_SIZE) * PAGE_SIZE));
    }
  }, [data, loading, offset]);
  const summary = overview.data;
  const distribution = summary ? [
    { ...STATUS_OPTIONS[1], count: summary.responding_hosts },
    { ...STATUS_OPTIONS[2], count: summary.no_icmp_hosts },
    { ...STATUS_OPTIONS[3], count: summary.not_tested_hosts },
    { ...STATUS_OPTIONS[4], count: Math.max(0, summary.devices_total - summary.responding_hosts - summary.no_icmp_hosts - summary.not_tested_hosts) },
  ].filter(({ count }) => count > 0) : [];

  return (
    <div className="inventory-page space-y-6">
      <PageHeader
        title={networkHome ? "Local network" : "Devices"}
        description={network.data?.network_cidr && (
          <span className="network-address"><Icon name="topology" className="h-4 w-4" />
            {network.data.network_cidr}
            {network.data.local_ipv4 && <span className="network-address-host">{network.data.local_ipv4}</span>}
          </span>
        )}

        actions={
          <>
            {admin && <Link to="/discovery" className="btn-primary">
              <Icon name="discovery" className="h-4 w-4" />
              Discover devices
            </Link>}
            <button type="button" className="btn-secondary" onClick={() => { refetch(); network.refetch(); overview.refetch(); }} disabled={loading}>
              <Icon name="refresh" className="h-4 w-4" />
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      {summary && (
        <section className="device-pulse" aria-label="Network device status">
          <div className="signal-dial">
            <span className="dial-ring" aria-hidden="true" />
            <Icon name="pulse" className="dial-pulse" />
            <strong>{formatCount(summary.devices_total)}</strong>
            <p>{summary.devices_total === 1 ? "device" : "devices"}</p>
          </div>
          <div className="pulse-visual">
            <h2>Device status</h2>
            {distribution.length === 0 && <p>Discovered devices will appear here.</p>}
            <div className="pulse-track" aria-hidden="true">
              {distribution.map(({ value, count }) => (
                <span key={value} data-status={value} data-muted={Boolean(status && status !== value)} style={{ flexGrow: count }} />
              ))}
            </div>
            <ul className="pulse-legend" aria-label="Filter by status">
              {distribution.map(({ value, label, count }) => (
                <li key={value}>
                  <button type="button" aria-pressed={status === value} onClick={() => {
                    filterStatus(status === value ? "" : value);
                  }}>
                    <i data-status={value} aria-hidden="true" /><span>{label}</span><b>{count}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="inventory-telemetry">
            <Link to="/analytics">
              <span><Icon name="analytics" />Average latency</span>
              <strong>{summary.avg_latency_ms == null ? "Unmeasured" : formatLatency(summary.avg_latency_ms)}</strong>
            </Link>
            <Link to="/analytics">
              <span><Icon name="pulse" />Packet loss</span>
              <strong>{summary.packet_loss_percent == null ? "Unmeasured" : formatLoss(summary.packet_loss_percent)}</strong>
            </Link>
            <Link to="/reports">
              <span><Icon name="reports" />Reports</span>
              <strong>{formatCount(summary.reports_count)}</strong>
            </Link>
          </div>
        </section>
      )}
      <div className="inventory-toolbar">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            setOffset(0);
            setSearch(searchInput.trim());
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="device-search" className="field-label">
              Search
            </label>
            <div className="inventory-search">
              <Icon name="search" className="h-4 w-4" />
              <input
                id="device-search"
                type="search"
                className="field"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Hostname, IP, MAC, or vendor"
              />
            </div>
          </div>
          <div className="sm:w-56">
            <label htmlFor="device-status" className="field-label">
              Latest observation
            </label>
            <select
              id="device-status"
              className="field"
              value={status}
              onChange={(event) => filterStatus(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={clearFilters}
              disabled={!hasFilters}
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      {loading && !data ? <LoadingState label="Loading devices…" /> : null}

      {error && !data ? (
        <ErrorState
          title="Device inventory unavailable"
          error={{ message: error.message, code: error.code }}
          onRetry={refetch}
        />
      ) : null}

      {error && data ? (
        <ErrorState
          title="Could not refresh the inventory"
          error={{ message: error.message, code: error.code }}
          onRetry={refetch}
        />
      ) : null}

      {data ? (
        <SectionCard
          title="Devices"
          description={loading ? "Updating inventory…" : `${formatCount(data.total)} matching device${data.total === 1 ? "" : "s"}`}
        >
          {data.items.length === 0 ? (
            <EmptyState
              title={hasFilters ? "No devices match these filters" : "No devices recorded yet"}
              description={
                hasFilters
                  ? "Clear the filters to view the full inventory, or run a new discovery scan to look for hosts."
                  : "Devices appear here after discovery."
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                 ) : admin ? (
                  <Link to="/discovery" className="btn-primary">
                    Discover devices
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="table-scroll">
              <table className="data-table device-table">
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Status</th>
                    <th title="Latency from the latest ping or monitoring check">Latency</th>
                    <th title="Packet loss from the latest ping test">Loss</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((device) => (
                    <tr key={device.id}>
                      <td>
                        <Link to={`/devices/${device.id}`} className="device-identity">
                          <span className="device-icon"><Icon name="devices" className="h-5 w-5" /></span>
                          <span>
                            <strong>{device.hostname || device.ip_address}</strong>
                            {device.hostname && <small>{device.ip_address}</small>}
                          </span>
                        </Link>
                      </td>
                      <td><StatusBadge value={device.latest_observation ?? "not_tested"} /></td>
                      <td className="device-reading">
                        {device.latest_latency_ms == null ? <span className="missing-reading" aria-label="No latency reading" title="No reply time recorded by the latest ping or monitoring check">—</span> : formatLatency(device.latest_latency_ms)}
                      </td>
                      <td className="device-reading">
                        {device.latest_packet_loss_percent == null ? <span className="missing-reading" aria-label="No packet loss reading" title="Run a ping test to measure packet loss">—</span> : formatLoss(device.latest_packet_loss_percent)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.total > PAGE_SIZE && <nav aria-label="Inventory pages" className="inventory-pagination">
            <span aria-live="polite">{formatCount(data.offset + 1)}–{formatCount(data.offset + data.items.length)} of {formatCount(data.total)}</span>
            <button type="button" className="btn-secondary" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button>
            <button type="button" className="btn-secondary" disabled={loading || offset + PAGE_SIZE >= data.total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button>
          </nav>}
        </SectionCard>
      ) : null}
    </div>
  );
}
