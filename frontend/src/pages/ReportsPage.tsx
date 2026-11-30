import { useState } from "react";
import { useAdmin } from "../components/Access";
import { Icon } from "../components/icons";
import { EmptyState, ErrorState, InlineSpinner, LoadingState, Notice, PageHeader, SectionCard, StatusBadge } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { datetimeLocalToIso, formatCount, formatDateTime, formatRange, toDateTimeLocalValue } from "../lib/format";
import { api, ApiError, reportDownloadUrl, toApiError } from "../services/api";
import type { ReportRecord } from "../types";
import "./reports.css";

const periods = [
  { label: "24 hours", days: 1 }, { label: "7 days", days: 7 }, { label: "30 days", days: 30 },
];

function startOfPeriod(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export default function ReportsPage() {
  const admin = useAdmin();
  const history = useAsync(() => api.reports(), []);
  const devices = useAsync(() => api.devices({ limit: 500 }), []);
  const [format, setFormat] = useState<"pdf" | "csv">("pdf");
  const [days, setDays] = useState<number | null>(1);
  const [from, setFrom] = useState(() => toDateTimeLocalValue(startOfPeriod(1)));
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [generated, setGenerated] = useState<ReportRecord | null>(null);
  const match = query.trim().toLowerCase();
  const filteredDevices = devices.data?.items.filter(device =>
    `${device.ip_address} ${device.hostname || ""}`.toLowerCase().includes(match));

  async function generate() {
    setError(null);
    setGenerated(null);
    const fromIso = days === null ? datetimeLocalToIso(from) : startOfPeriod(days).toISOString();
    const toIso = days === null && to ? datetimeLocalToIso(to) : null;
    if ((days === null && from && !fromIso) || (days === null && to && !toIso) ||
        (fromIso && Date.parse(fromIso) >= (toIso ? Date.parse(toIso) : Date.now()))) {
      setError(new ApiError("INVALID_TIME_RANGE", "Choose a start time earlier than the end of the report period."));
      return;
    }
    setBusy(true);
    try {
      const report = await api.generateReport({ format, from: fromIso, to: toIso, device_ids: selected });
      setGenerated(report);
    } catch (reason) {
      setError(toApiError(reason, "The report could not be generated."));
    } finally {
      setBusy(false);
      history.refetch();
    }
  }

  return <div className="space-y-6">
    <PageHeader title="Reports" actions={
      <button className="btn-secondary" onClick={history.refetch} disabled={history.loading}>
        <Icon name="refresh" className="h-4 w-4" />{history.loading ? "Refreshing…" : "Refresh history"}
      </button>
    } />

    {admin && <SectionCard title="Create a report">
      <form className="report-composer" onSubmit={event => { event.preventDefault(); void generate(); }}>
        <div className="report-options">
          <fieldset disabled={busy}>
            <legend className="field-label">Export format</legend>
            <div className="report-format-options">
              {(["pdf", "csv"] as const).map(type => <label key={type} className="report-format" data-selected={format === type}>
                <input type="radio" name="format" value={type} checked={format === type} onChange={() => setFormat(type)} />
                <Icon name={type === "pdf" ? "reports" : "analytics"} className="report-format-icon" />
                <span><strong>{type === "pdf" ? "PDF report" : "CSV export"}</strong>
                  <small>{type === "pdf" ? "Formatted for sharing" : "Rows for analysis"}</small></span>
              </label>)}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend className="field-label">Report period</legend>
            <div className="report-period">
              {periods.map(period => <button key={period.days} type="button" aria-pressed={days === period.days}
                onClick={() => setDays(period.days)}>{period.label}</button>)}
              <button type="button" aria-pressed={days === null} onClick={() => {
                if (days !== null) { setFrom(toDateTimeLocalValue(startOfPeriod(days))); setTo(""); }
                setDays(null);
              }}>Custom</button>
            </div>
            {days === null && <div className="report-date-fields">
              <label>From (blank for 30 days)<input type="datetime-local" className="field" value={from} onChange={e => setFrom(e.target.value)} /></label>
              <label>To (blank for now)<input type="datetime-local" className="field" value={to} onChange={e => setTo(e.target.value)} /></label>
            </div>}
          </fieldset>
        </div>
        <div className="report-selection">
          <details className="report-scope">
            <summary><Icon name="devices" className="h-5 w-5" /><span>Device scope<strong>
              {selected.length ? `${formatCount(selected.length)} selected` : "All devices"}</strong></span>
              <Icon name="chevron" className="report-chevron" /></summary>
            <div className="report-scope-body">
              <input type="search" aria-label="Filter report devices" placeholder="Find by name or IP" className="field" value={query}
                onChange={e => setQuery(e.target.value)} />
              {selected.length > 0 && <button type="button" className="link text-xs" onClick={() => setSelected([])} disabled={busy}>Use all devices</button>}
              {devices.loading ? <LoadingState label="Loading devices…" /> : devices.error ?
                <ErrorState title="Devices unavailable" error={devices.error} onRetry={devices.refetch} /> :
                <div className="report-device-list">{filteredDevices?.length ? filteredDevices.map(device => <label key={device.id}>
                  <input type="checkbox" checked={selected.includes(device.id)} disabled={busy}
                    onChange={() => setSelected(ids => ids.includes(device.id) ? ids.filter(id => id !== device.id) : [...ids, device.id])} />
                  <span>{device.hostname || device.ip_address}</span>{device.hostname && <small>{device.ip_address}</small>}
                </label>) : <small>{query ? "No matching devices." : "No devices recorded."}</small>}</div>}
            </div>
          </details>
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? <InlineSpinner label="Generating report…" /> : <><Icon name="reports" className="h-4 w-4" />Generate {format.toUpperCase()}</>}
          </button>
        </div>
        {error && <div className="report-feedback" role="alert"><Notice tone="danger" title="Report could not be generated">{error.message}</Notice></div>}
        {generated && <div className="report-feedback" role="status"><Notice tone="success">
          Report #{generated.id} is ready. {generated.download_url && <a className="link" href={reportDownloadUrl(generated.download_url)}>Download {generated.report_type.toUpperCase()}</a>}
        </Notice></div>}
      </form>
    </SectionCard>}

    <SectionCard title="Report history" description={history.data ? `${formatCount(history.data.total)} stored ${history.data.total === 1 ? "report" : "reports"}` : undefined}>
      {history.loading && !history.data ? <LoadingState label="Loading report history…" /> : history.error && !history.data ?
        <ErrorState title="Report history unavailable" error={history.error} onRetry={history.refetch} /> :
        !history.data?.items.length ? <EmptyState title="No reports generated yet" description="Generated PDF reports and CSV exports appear here." /> :
          <ul className="report-history">{history.data.items.map(report => <li key={report.id}>
            <span className="report-file-icon" aria-hidden="true"><Icon name="reports" />{report.report_type.toUpperCase()}</span>
            <div className="report-file">
              <strong>Report #{report.id}</strong><time dateTime={report.generated_at}>{formatDateTime(report.generated_at)}</time>
              <details><summary>File details</summary>
                <p>{formatRange(report.range_from, report.range_to)}</p>{report.file_name && <code>{report.file_name}</code>}
              </details>
              {report.error_message && <p role="alert">{report.error_message}</p>}
            </div>
            <StatusBadge value={report.status} />
            {report.download_url && <a className="btn-secondary" href={reportDownloadUrl(report.download_url)} aria-label={`Download report #${report.id}`}>Download</a>}
          </li>)}</ul>}
      {history.error && history.data && <Notice tone="danger" title="History may be stale">{history.error.message}</Notice>}
    </SectionCard>
  </div>;
}
