"""Shared pytest fixtures.

Each test gets an isolated in-memory SQLite database.  The FastAPI dependency is
overridden so no test touches the developer's local NetPulse database.
"""

from __future__ import annotations

from collections.abc import Generator

import pytest
from pydantic import SecretStr
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401 - register models on Base.metadata
from app.core.config import settings
from app.database.base import Base
from app.database.session import get_db
from app.main import app
from app.models import Device


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(engine)
    testing_session = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, future=True
    )
    session = testing_session()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture
def viewer_client(db_session: Session, monkeypatch) -> Generator[TestClient, None, None]:
    def override_get_db():
        yield db_session

    factory = sessionmaker(bind=db_session.get_bind(), expire_on_commit=False)
    monkeypatch.setattr("app.main.init_db", lambda: None)
    monkeypatch.setattr("app.main.SessionLocal", factory)
    monkeypatch.setattr("app.services.monitoring_service.SessionLocal", factory)
    monkeypatch.setattr(settings, "admin_password", SecretStr("test-admin-password"))
    monkeypatch.setitem(app.dependency_overrides, get_db, override_get_db)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client(viewer_client: TestClient) -> Generator[TestClient, None, None]:
    login = viewer_client.post("/api/auth/login", json={"password": "test-admin-password"})
    login.raise_for_status()
    viewer_client.headers["Authorization"] = f"Bearer {login.json()['token']}"
    yield viewer_client
    viewer_client.post("/api/auth/logout")


@pytest.fixture
def device(db_session: Session) -> Device:
    record = Device(ip_address="192.168.1.10", hostname="demo-device", mac_address="aa:bb:cc:dd:ee:ff")
    db_session.add(record)
    db_session.commit()
    db_session.refresh(record)
    return record
