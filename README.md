# HOPZY

HOPZY is a local network monitoring and performance analysis system. It discovers IPv4 devices, records connectivity measurements, and exports diagnostic reports from a browser dashboard. The name draws on the hop a packet takes as it moves through a network and the SYN flag that begins a typical TCP connection.

## What you can do

| Area | Features |
| --- | --- |
| Network | Discover devices, search the inventory, and view the inferred topology. |
| Performance | Run ping tests and monitor latency, packet loss, jitter, and observed availability. |
| Diagnostics | Review recommendations based on recorded measurements and check selected TCP services. |
| Reports | Generate PDF or CSV reports and download existing exports. |

The dashboard opens in read-only mode. Viewers can inspect measurements and download existing reports. Administrators sign in through the dashboard to run checks, manage monitoring, and generate reports. Dark mode is the default, and the theme toggle remembers your preference.

## Setup on Windows

Install Python 3.11 and Node.js 22 or newer with npm. From the project root, run:

```powershell
py -3.11 -m venv .runtime
.\.runtime\Scripts\python.exe -m pip install -r backend\requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

To enable administrator access, set `HOPZY_ADMIN_PASSWORD` in the root `.env` file to a password you choose. An empty setting leaves the workspace in viewer mode. Existing `NETPULSE_*` settings are still accepted. New installations use `backend/data/hopzy.db`; an existing `netpulse.db` remains in use to preserve its history.

```powershell
.\.runtime\Scripts\python.exe run.py
```

Open [HOPZY](http://127.0.0.1:8000). Use **Admin sign in** in the header to unlock operational controls. Restart HOPZY after editing `.env`. If port 8000 is busy, use the existing HOPZY instance or close the application occupying the port.

Discovery runs from the machine hosting the backend. Use it on a local network you are authorized to assess. A missing ICMP reply can indicate filtering or isolation. Treat topology links as inferred and service check results as TCP observations.

## Project structure

```text
HOPZY/
├── .env.example            # Administrator configuration template
├── run.py                  # Loopback launcher for the dashboard and API
├── backend/
│   ├── app/
│   │   ├── api/            # REST routes and monitoring WebSocket
│   │   ├── core/           # Settings and logging
│   │   ├── database/       # SQLite connection and session setup
│   │   ├── models/         # SQLAlchemy entities
│   │   ├── schemas/        # API data contracts
│   │   ├── services/       # Discovery, monitoring, diagnostics, and reports
│   │   └── main.py         # FastAPI application
│   ├── tests/              # Backend tests
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/     # Navigation, access controls, and shared UI
    │   ├── pages/          # Dashboard screens
    │   ├── services/       # REST and WebSocket clients
    │   ├── test/           # Frontend tests
    │   ├── types/          # TypeScript API types
    │   └── index.css       # Global styles and themes
    ├── package.json
    └── vite.config.ts
```

The frontend uses React, TypeScript, and Vite. The backend uses FastAPI and SQLAlchemy. HOPZY creates its local database and report directory under `backend/data/` at runtime.

## Tests

Run these from the project root after installation:

```powershell
npm --prefix frontend test
npm --prefix frontend run build
Push-Location backend
try { ..\.runtime\Scripts\python.exe -m pytest -q }
finally { Pop-Location }
```

## Team

- Wilfame Esponilla
- Ariane Pearl Gegawin
- Donjie Libuna

BSCS 4B – AI, College of Information and Communications Technology, West Visayas State University. Developed for CCS 234 Networks and Communication under Mr. Orlando Cabillos.
