"""Deterministic, rule-based diagnostics.

Every recommendation is derived from a recorded observation and includes the
triggering condition.  Rules never claim a definitive root cause.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.base import utcnow
from app.models import (
    Device,
    MonitoringObservation,
    PingTest,
    SecurityScan,
)
from app.services.errors import NetPulseError

_SEVERITY_ORDER = {"warning": 0, "review": 1, "info": 2}


def _device_recommendations(db: Session, device: Device, window: tuple[datetime, datetime] | None):
    def recent(model, timestamp, limit, *conditions):
        query = select(model).where(model.device_id == device.id, *conditions)
        if window:
            query = query.where(timestamp.between(*window))
            if model in (PingTest, SecurityScan):
                query = query.where(model.started_at >= window[0])
        return db.scalars(query.order_by(timestamp.desc(), model.id.desc()).limit(limit)).all()

    observations = recent(MonitoringObservation, MonitoringObservation.observed_at, 20)
    pings = recent(PingTest, PingTest.completed_at, 1, PingTest.status == "completed")
    scans = recent(SecurityScan, SecurityScan.completed_at, 1, SecurityScan.status == "completed")
    return _evaluate(device, observations, next(iter(pings), None), next(iter(scans), None), window is not None)


def _recommendation(
    rule_id: str,
    title: str,
    severity: str,
    observed_condition: str,
    recommendation: str,
    created_at,
    device: Device | None = None,
    evidence: dict | None = None,
) -> dict:
    return {
        "rule_id": rule_id,
        "title": title,
        "severity": severity,
        "observed_condition": observed_condition,
        "recommendation": recommendation,
        "created_at": created_at,
        "device_id": device.id if device else None,
        "device_ip": device.ip_address if device else None,
        "evidence": evidence,
    }


def _evaluate(device, observations, latest_ping, latest_scan, report_scoped: bool) -> list[dict]:
    items: list[dict] = []

    # Repeated no-ICMP-response observations.
    if observations:
        consecutive_failures = 0
        for observation in observations:
            if observation.icmp_success:
                break
            consecutive_failures += 1
        if consecutive_failures >= settings.icmp_failure_threshold:
            latest = observations[0]
            items.append(
                _recommendation(
                    "DIAG-REPEATED-ICMP-FAILURE",
                    "Repeated no-ICMP-response observations",
                    "warning",
                    (
                        f"{consecutive_failures} consecutive monitoring observations recorded no ICMP "
                        f"response for {device.ip_address} (latest {latest.observed_at.isoformat()}Z)."
                    ),
                    (
                        "Verify that the device is powered and addressed correctly, that ICMP is not "
                        "blocked by a firewall, and that the network path is intact. A missing ICMP reply "
                        "does not prove the device is offline."
                    ),
                    latest.observed_at,
                    device,
                    {"consecutive_failures": consecutive_failures, "threshold": settings.icmp_failure_threshold},
                )
            )

    # Intermittent state changes.
    if len(observations) >= 2:
        chronological = list(reversed(observations))
        transitions = sum(
            1
            for index in range(1, len(chronological))
            if chronological[index].icmp_success != chronological[index - 1].icmp_success
        )
        if transitions >= settings.state_change_threshold:
            latest = observations[0]
            items.append(
                _recommendation(
                    "DIAG-INTERMITTENT-CONNECTIVITY",
                    "Intermittent connectivity observations",
                    "warning",
                    (
                        f"{transitions} success/failure transitions were observed across the last "
                        f"{len(observations)} monitoring observations for {device.ip_address}."
                    ),
                    (
                        "Investigate intermittent signal quality, cabling, congestion, power saving "
                        "settings and intermediate network equipment. Compare several monitoring windows "
                        "before concluding a cause."
                    ),
                    latest.observed_at,
                    device,
                    {"transitions": transitions, "sample_size": len(observations)},
                )
            )

    # Packet loss from the latest completed ping batch.
    if latest_ping and latest_ping.packet_loss_percent is not None:
        if latest_ping.packet_loss_percent >= settings.packet_loss_warning_percent:
            items.append(
                _recommendation(
                    "DIAG-HIGH-PACKET-LOSS",
                    "Elevated packet loss on the latest ping test",
                    "warning",
                    (
                        f"The latest ping test for {device.ip_address} recorded "
                        f"{latest_ping.packet_loss_percent:g}% packet loss "
                        f"({latest_ping.probes_received}/{latest_ping.probes_sent} replies, "
                        f"threshold {settings.packet_loss_warning_percent:g}%)."
                    ),
                    (
                        "Inspect wireless signal strength, cabling, link utilisation and network "
                        "equipment. Repeat the test during a quiet period to determine whether loss is "
                        "persistent or intermittent."
                    ),
                    latest_ping.completed_at or latest_ping.started_at,
                    device,
                    {
                        "packet_loss_percent": latest_ping.packet_loss_percent,
                        "probes_sent": latest_ping.probes_sent,
                        "probes_received": latest_ping.probes_received,
                        "test_id": latest_ping.id,
                    },
                )
            )

    # High latency from the latest completed ping batch.
    if latest_ping and latest_ping.avg_latency_ms is not None:
        if latest_ping.avg_latency_ms >= settings.high_latency_warning_ms:
            items.append(
                _recommendation(
                    "DIAG-HIGH-LATENCY",
                    "Average latency above the configured threshold",
                    "review",
                    (
                        f"The latest ping test for {device.ip_address} averaged "
                        f"{latest_ping.avg_latency_ms:g} ms (threshold "
                        f"{settings.high_latency_warning_ms:g} ms)."
                    ),
                    (
                        "Investigate congestion, wireless conditions and path quality. Use monitoring "
                        "history to check whether the latency is sustained or a single spike."
                    ),
                    latest_ping.completed_at or latest_ping.started_at,
                    device,
                    {
                        "avg_latency_ms": latest_ping.avg_latency_ms,
                        "min_latency_ms": latest_ping.min_latency_ms,
                        "max_latency_ms": latest_ping.max_latency_ms,
                        "test_id": latest_ping.id,
                    },
                )
            )

    # Port exposure findings from the most recent completed assessment.
    if latest_scan:
        if latest_scan.findings and all(
            finding.state == "filtered_or_timeout" for finding in latest_scan.findings
        ):
            items.append(_recommendation(
                "DIAG-TCP-TIMEOUT", "TCP service checks were inconclusive", "info",
                f"All {len(latest_scan.findings)} TCP checks on {device.ip_address} timed out.",
                "If a service should be reachable, verify its listener and firewall settings.",
                latest_scan.completed_at or latest_scan.started_at, device,
                {"scan_id": latest_scan.id, "checks": len(latest_scan.findings)},
            ))
        open_findings = [finding for finding in latest_scan.findings if finding.state == "open"]
        for finding in open_findings:
            if finding.port == 23:
                items.append(
                    _recommendation(
                        "DIAG-TELNET-OPEN",
                        "Telnet service accepting connections",
                        "review",
                        (
                            f"TCP port 23 (Telnet) accepted a connection on {device.ip_address} during "
                            f"the assessment at {latest_scan.started_at.isoformat()}Z."
                        ),
                        (
                            "Review whether Telnet is required. If not, disable it and use an encrypted "
                            "alternative such as SSH. This is an exposure observation, not proof of a "
                            "vulnerability."
                        ),
                        latest_scan.completed_at or latest_scan.started_at,
                        device,
                        {"port": 23, "scan_id": latest_scan.id, "state": finding.state},
                    )
                )
            elif finding.port == 21:
                items.append(
                    _recommendation(
                        "DIAG-FTP-OPEN",
                        "FTP service accepting connections",
                        "review",
                        (
                            f"TCP port 21 (FTP) accepted a connection on {device.ip_address} during the "
                            f"assessment at {latest_scan.started_at.isoformat()}Z."
                        ),
                        (
                            "Review whether FTP is required. Prefer an encrypted file transfer service. "
                            "This is an exposure observation, not proof of a vulnerability."
                        ),
                        latest_scan.completed_at or latest_scan.started_at,
                        device,
                        {"port": 21, "scan_id": latest_scan.id, "state": finding.state},
                    )
                )
            elif finding.port in (22, 3389):
                label = "SSH" if finding.port == 22 else "RDP"
                items.append(
                    _recommendation(
                        "DIAG-REMOTE-ADMIN-OPEN",
                        f"{label} remote administration accepting connections",
                        "review",
                        (
                            f"TCP port {finding.port} ({label}) accepted a connection on "
                            f"{device.ip_address} during the assessment at "
                            f"{latest_scan.started_at.isoformat()}Z."
                        ),
                        (
                            "Confirm that remote administration is required and restrict access to "
                            "trusted hosts and networks. This is an exposure observation, not proof of "
                            "a vulnerability."
                        ),
                        latest_scan.completed_at or latest_scan.started_at,
                        device,
                        {"port": finding.port, "scan_id": latest_scan.id, "state": finding.state},
                    )
                )
    if not observations and latest_ping is None:
        items.append(_recommendation(
            "DIAG-NO-DATA", "Connectivity has not been measured", "info",
            f"No completed ping test or monitoring observation for {device.ip_address} in scope.",
            "Run a ping test for latency and packet loss. Start monitoring to measure availability.",
            utcnow(), device,
        ))
    elif not items:
        items.append(_recommendation(
            "DIAG-NO-ALERT" if report_scoped else "DIAG-NO-DATA",
            "No diagnostic threshold triggered", "info",
            f"The evaluated measurements for {device.ip_address} triggered no diagnostic rule.",
            "Continue monitoring to compare performance over time.", utcnow(), device,
        ))
    return items


def build_recommendations(db: Session, device_id: int | None = None, *,
                          device_ids: list[int] | None = None,
                          window: tuple[datetime, datetime] | None = None) -> list[dict]:
    if device_id is not None:
        device = db.get(Device, device_id)
        if device is None:
            raise NetPulseError(
                "DEVICE_NOT_FOUND", f"Device {device_id} was not found.", status_code=404
            )
        devices = [device]
    else:
        query = select(Device).order_by(Device.ip_address)
        if device_ids:
            query = query.where(Device.id.in_(device_ids))
        devices = list(db.scalars(query).all())

    items: list[dict] = []
    for device in devices:
        items.extend(_device_recommendations(db, device, window))

    if not items:
        items.append(
            _recommendation(
                "DIAG-NO-DATA",
                "No evidence-based recommendations yet",
                "info",
                "No devices were available for evaluation.",
                "Discover a device and run a ping test.",
                utcnow(),
                None,
                {"devices_evaluated": 0, "has_measurements": False},
            )
        )

    items.sort(
        key=lambda item: (
            _SEVERITY_ORDER.get(item["severity"], 3),
            -(item["created_at"].timestamp() if item["created_at"] else 0),
        )
    )
    return items
