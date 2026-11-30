import { Icon } from "../components/icons";
import { useAdmin } from "../components/Access";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  StatusBadge,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { displayText, formatCount, formatDateTime } from "../lib/format";
import { api } from "../services/api";

export default function DiagnosticsPage() {
  const admin = useAdmin();
  const devicesState = useAsync(() => api.devices({ limit: 500 }), []);
  const [deviceId, setDeviceId] = useState<number | "">("");
  const recommendationsState = useAsync(
    () => api.recommendations(deviceId === "" ? null : deviceId),
    [deviceId],
  );

  const data = recommendationsState.data;
  const recommendations = data?.items.filter((item) => item.rule_id !== "DIAG-NO-DATA") ?? [];
  const status = data?.items.find((item) => item.rule_id === "DIAG-NO-DATA");
  const hasMeasurements = status?.evidence?.has_measurements
    ?? (status?.observed_condition === "No rule-triggering measurements have been recorded.");
  const emptyAction = hasMeasurements ? { to: "/analytics", label: "View performance" }
    : !admin ? { to: "/", label: "View devices" }
    : deviceId !== "" ? { to: `/devices/${deviceId}`, label: "Open device" }
    : devicesState.data?.total === 0 ? { to: "/discovery", label: "Discover devices" }
    : { to: "/", label: "Choose a device" };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diagnostics"

        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={recommendationsState.refetch}
            disabled={recommendationsState.loading}
          >
            {recommendationsState.loading ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <div className="flex justify-end"><div className="flex items-center gap-2">
            <label htmlFor="diagnostics-device" className="text-xs text-slate-500">
              Device
            </label>
            <select
              id="diagnostics-device"
              className="field w-auto py-1.5 text-xs"
              value={deviceId}
              onChange={(event) => setDeviceId(event.target.value ? Number(event.target.value) : "")}
              disabled={devicesState.loading}
            >
              <option value="">All devices</option>
              {(devicesState.data?.items ?? []).map((device) => (
                <option key={device.id} value={device.id}>
                  {device.ip_address}
                  {device.hostname ? ` · ${device.hostname}` : ""}
                </option>
              ))}
            </select>
          </div></div>

      {recommendationsState.loading && !data ? <LoadingState label="Evaluating diagnostic rules…" /> : null}

      {recommendationsState.error && !data ? (
        <ErrorState
          title="Recommendations unavailable"
          error={{
            message: recommendationsState.error.message,
            code: recommendationsState.error.code,
          }}
          onRetry={recommendationsState.refetch}
        />
      ) : null}

      {data ? (
        <>
          {recommendationsState.error ? (
            <Notice tone="danger" title="Recommendations may be stale">
              {recommendationsState.error.message}
            </Notice>
          ) : null}

          {recommendations.length > 0 && <section className="feature-signal">
            <Icon name="diagnostics" className="feature-signal-icon" />
            <div><strong>{formatCount(recommendations.length)}</strong>
              <span>{recommendations.length === 1 ? " recommendation" : " recommendations"}</span></div>
          </section>}

          {recommendations.length === 0 ? (
            <EmptyState
              title={hasMeasurements ? "No recommendations" : "Waiting for measurements"}
              description={hasMeasurements
                ? "The recorded measurements haven’t triggered any recommendations."
                : admin ? "Run a ping test or start monitoring to collect readings."
                : "Recommendations appear after an administrator collects readings."}
              action={
                <Link to={emptyAction.to} className="btn-secondary">
                  {emptyAction.label}
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3">
              {recommendations.map((item, index) => (
                <article
                  key={`${item.rule_id}-${item.device_id ?? "network"}-${index}`}
                  className="feature-panel rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={item.severity} />

                      </div>
                      <h2 className="mt-2 text-sm font-semibold text-slate-900">{item.title}</h2>
                    </div>
                    {item.device_id !== null ? (
                      <Link to={`/devices/${item.device_id}`} className="link text-xs">
                        {displayText(item.device_ip)}
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-500">Network-wide</span>
                    )}
                  </div>

                  <div className="mt-3 space-y-3 text-sm">
                    <div>
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Observed condition
                      </h3>
                      <p className="mt-1 leading-relaxed text-slate-700">{item.observed_condition}</p>
                    </div>
                    <div>
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Recommendation
                      </h3>
                      <p className="mt-1 leading-relaxed text-slate-700">{item.recommendation}</p>
                    </div>
                  </div>

                  {item.evidence ? (
                    <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50/40 p-2.5">
                      <summary className="cursor-pointer text-xs font-medium text-slate-600">
                        Evidence recorded with this rule
                      </summary>
                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-500">
                        {JSON.stringify(item.evidence, null, 2)}
                      </pre>
                    </details>
                  ) : null}

                  <p className="mt-3 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                    Evaluated {formatDateTime(item.created_at)}. This is guidance, not an automated fix or a
                    confirmed cause.
                  </p>
                </article>
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
