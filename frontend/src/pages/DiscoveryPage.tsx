import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/Access";
import BackToDevices from "../components/BackToDevices";
import { Icon } from "../components/icons";
import { ErrorState, LoadingState, Notice, PageHeader, StatusBadge } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { api, toApiError } from "../services/api";

export default function DiscoveryPage() {
  const admin = useAdmin();
  const info = useAsync(() => api.networkInfo(), []);
  const [range, setRange] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.scanNetwork>> | null>(null);
  const target = range.trim() || info.data?.network_cidr;
  const warnings = info.data?.warnings.filter((warning) =>
    !/^\d+ active IPv4 interfaces were detected;/.test(warning)) ?? [];

  async function runScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!admin || !target || !confirmed || scanning || info.error) return;
    setScanning(true);
    setScanError("");
    setResult(null);
    try {
      setResult(await api.scanNetwork(target, confirmed));
    } catch (reason) {
      setScanError(toApiError(reason, "Could not run discovery.").message);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="space-y-6">
      <BackToDevices />
      <PageHeader title="Discovery" actions={
        <button className="btn-secondary" disabled={info.loading || scanning} onClick={() => {
          setConfirmed(false);
          setRange("");
          info.refetch();
        }}>Refresh network</button>
      } />
      {info.loading && !info.data && <LoadingState label="Finding the local network…" />}
      {info.error && <ErrorState title="Could not detect the network" error={info.error} onRetry={info.refetch} />}
      {info.data && (
        <section className="discovery-console" aria-label="Scan target">
          <div className="discovery-signal" data-scanning={scanning} aria-hidden="true">
            <span />
            <span />
            <span />
            <div className="discovery-ripple" />
            <div className="discovery-ripple discovery-ripple-delayed" />
            <div className="discovery-sweep" />
            <Icon name="discovery" className="h-9 w-9" />
          </div>
          <div className="discovery-controls">
            <h2>{info.data.interface_name ?? "Local network"}</h2>
            <p className="discovery-target">{target ?? "No subnet detected"}</p>
            <p className="discovery-scan-state" role="status">{scanning ? "Checking for devices…" : ""}</p>
            {admin && (
              <form onSubmit={runScan} className="discovery-form">
                <label className="discovery-confirm">
                  <input type="checkbox" checked={confirmed} disabled={scanning} onChange={(event) => setConfirmed(event.target.checked)} />
                  I’m authorized to scan this network
                </label>
                <button type="submit" className="btn-primary" disabled={!target || !confirmed || scanning || info.loading || !!info.error}>
                  {scanning ? "Scanning…" : "Discover devices"}
                </button>
                <details className="discovery-options">
                  <summary>Scan options</summary>
                  <label htmlFor="scan-range">IPv4 range</label>
                  <input id="scan-range" className="field" value={range} placeholder={info.data.network_cidr ?? "192.168.1.0/24"}
                    spellCheck={false} disabled={scanning} onChange={(event) => {
                      setRange(event.target.value);
                      setConfirmed(false);
                    }} />
                </details>
              </form>
            )}
          </div>
        </section>
      )}
      {!!warnings.length && <details className="discovery-options"><summary>Network details</summary>
        <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
      </details>}
      {scanError && <Notice tone="danger" title="Discovery failed">{scanError}</Notice>}
      {result && (
        <section className="discovery-results" aria-label="Discovery results" aria-live="polite">
          <header><h2>{result.discovered_count} {result.discovered_count === 1 ? "device" : "devices"} found</h2>
            <Link to="/" className="link">View all devices</Link></header>
          {result.warnings.map((warning) => <p key={warning} className="discovery-warning">{warning}</p>)}
          {!result.devices.length && <p>No devices replied or appeared in the neighbor table.</p>}
          <ul>{result.devices.map((device) => (
            <li key={device.id}>
              <Link className="device-identity" to={`/devices/${device.id}`}>
                <span className="device-icon"><Icon name="devices" className="h-5 w-5" /></span>
                <span><strong>{device.hostname || device.ip_address}</strong>
                  {device.hostname && <small>{device.ip_address}</small>}</span>
              </Link>
              <StatusBadge value={device.observation} />
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
