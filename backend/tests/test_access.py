"""Exercise role enforcement through the public HTTP API."""

import pytest
from pydantic import SecretStr

from app.api.routes import auth
from app.core.config import settings


@pytest.mark.parametrize("path", [
    "/api/network/scan", "/api/devices/1/ping", "/api/monitoring/start",
    "/api/monitoring/1/stop", "/api/security/scan", "/api/reports/generate",
])
def test_viewer_cannot_use_controls(viewer_client, path):
    response = viewer_client.post(path, json={}, headers={"X-Role": "admin"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "ADMIN_REQUIRED"


def test_viewer_can_read_and_cannot_elevate_by_claim(viewer_client):
    assert viewer_client.get("/api/devices").status_code == 200
    assert viewer_client.get("/api/auth/session", headers={"Authorization": "Bearer admin"}).json() == {"role": "viewer"}
    assert viewer_client.post("/api/auth/login", json={"password": "incorrect"}).status_code == 401


def test_revocation(viewer_client):
    login = viewer_client.post("/api/auth/login", json={"password": "test-admin-password"})
    headers = {"Authorization": f"Bearer {login.json()['token']}"}
    assert viewer_client.get("/api/auth/session", headers=headers).json() == {"role": "admin"}
    assert viewer_client.post("/api/auth/logout", headers=headers).json() == {"role": "viewer"}
    assert viewer_client.post("/api/monitoring/1/stop", headers=headers).status_code == 403


def test_expired_session(viewer_client, monkeypatch):
    login = viewer_client.post("/api/auth/login", json={"password": "test-admin-password"})
    future = auth.monotonic() + auth.SESSION_SECONDS + 1
    monkeypatch.setattr(auth, "monotonic", lambda: future)
    headers = {"Authorization": f"Bearer {login.json()['token']}"}
    assert viewer_client.post("/api/monitoring/1/stop", headers=headers).status_code == 403


def test_unconfigured_installation_is_read_only(viewer_client, monkeypatch):
    monkeypatch.setattr(settings, "admin_password", SecretStr(""))
    assert viewer_client.post("/api/auth/login", json={"password": ""}).status_code == 503
    assert viewer_client.get("/api/devices").status_code == 200
