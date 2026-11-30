"""Serve the compiled NetPulse dashboard and its API on one loopback address."""

import errno
import socket
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CLIENT = ROOT / "frontend" / "dist"


def main():
    if not (CLIENT / "index.html").is_file():
        raise SystemExit("Build the dashboard first: cd frontend, npm ci, npm run build.")
    sys.path.insert(0, str(ROOT / "backend"))
    import uvicorn
    from starlette.responses import FileResponse
    from starlette.staticfiles import StaticFiles
    from app.main import app as api

    assets = StaticFiles(directory=CLIENT)

    async def application(scope, receive, send):
        # Lifespan, WebSocket, API, and OpenAPI traffic belong to FastAPI.
        path = scope.get("path", "")
        prefix = path.split("/", 2)[1] if path.startswith("/") else ""
        if scope["type"] != "http" or prefix in {"api", "ws", "docs", "redoc", "openapi.json"}:
            return await api(scope, receive, send)
        if scope["method"] in {"GET", "HEAD"} and "." not in path.rsplit("/", 1)[-1]:
            return await FileResponse(CLIENT / "index.html")(scope, receive, send)
        # The framework resolves asset paths relative to dist and handles missing files.
        return await static_app(scope, receive, send)

    from starlette.applications import Starlette
    from starlette.routing import Mount

    static_app = Starlette(routes=[Mount("/", app=assets)])
    host = "127.0.0.1"
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            listener.bind((host, 8000))
        except OSError as error:
            if error.errno != errno.EADDRINUSE and getattr(error, "winerror", None) != 10048:
                raise
            raise SystemExit(
                "Port 8000 is already in use. If NetPulse is already running, "
                "open http://127.0.0.1:8000. Otherwise, close the app using that port and retry."
            ) from None
        port = listener.getsockname()[1]
        print(f"Open http://{host}:{port} in your browser. Press Ctrl+C to exit.", flush=True)
        server = uvicorn.Server(uvicorn.Config(application, host=host, port=port))
        server.run(sockets=[listener])


if __name__ == "__main__":
    main()
