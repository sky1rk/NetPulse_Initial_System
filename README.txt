HOPZY
Network Monitoring and Performance Analysis System
=================================================

CCS 234 Networking and Communications | BSCS 4B - AI
West Visayas State University
College of Information and Communications Technology

Team
  Wilfame Esponilla
  Ariane Pearl Gegawin
  Donjie Libuna

Instructor
  Mr. Orlando Cabillos


OVERVIEW
--------

HOPZY is a browser-based system for monitoring an authorized local IPv4
network. It discovers devices, maintains a searchable inventory, displays
an inferred topology, and records ping and periodic monitoring results.
The Performance page summarizes latency, packet loss, jitter, and observed
availability. Administrators can also run selected TCP service checks and
export diagnostic reports in PDF or CSV format.


SETUP ON WINDOWS
----------------

Requirements: Python 3.11, Node.js 22 or later with npm, and a web browser.

Open PowerShell in the folder that contains run.py. In the submission
archive, open the SourceCode folder first.

  py -3.11 -m venv .runtime
  .\.runtime\Scripts\python.exe -m pip install -r backend\requirements.txt
  npm.cmd --prefix frontend ci
  npm.cmd --prefix frontend run build
  if (!(Test-Path .env)) { Copy-Item .env.example .env }

To enable administrator controls, open the root .env file and set
HOPZY_ADMIN_PASSWORD to a password you choose. An empty password keeps the
dashboard in viewer mode. Restart the app after changing this setting.

Start HOPZY:

  .\.runtime\Scripts\python.exe run.py

Open http://127.0.0.1:8000 in a browser. Use Admin sign in in the header to
enable active checks and report generation. Press Ctrl+C in PowerShell to
stop HOPZY.


DEMO WORKFLOW
-------------

1. Open Discovery and confirm that you are authorized to run the scan.
   In Scan options, enter an authorized local IPv4 range. To demonstrate
   one known device, enter its IP followed by /32.
2. Select the discovered device from the inventory. Open its record to
   review its address and last observation. The Topology page shows its
   inferred network relationships.
3. Run a ping test, then start periodic monitoring. Review the measured
   latency, packet loss, jitter, and observed availability in Performance.
   Stop the monitoring session when the checks are complete.
4. In Reports, choose the device and reporting period. Generate a PDF or
   CSV and download it from report history.

A ping timeout can result from packet filtering or temporary loss of
reachability. Observed availability is the share of periodic checks that
received a reply during the selected window.


PROJECT FILES
-------------

  run.py                   Serves the dashboard and API on the local machine
  .env.example             Administrator configuration template
  backend/app/             FastAPI, SQLite, probes, and reporting
  backend/tests/           Backend tests
  frontend/src/            React and TypeScript dashboard
  frontend/package.json    Frontend build and test commands
  backend/data/            Local database and reports, created at runtime


TESTS
-----

From the folder containing run.py, after installing the dependencies:

  npm.cmd --prefix frontend test
  npm.cmd --prefix frontend run build
  Push-Location backend
  try { ..\.runtime\Scripts\python.exe -m pytest -q }
  finally { Pop-Location }


STARTUP CHECKS
--------------

If the dashboard build is missing, rerun npm.cmd --prefix frontend run build
and start HOPZY again. If port 8000 is already in use by HOPZY, open the
running instance at http://127.0.0.1:8000. If another application uses the
port, free the port before starting HOPZY.

