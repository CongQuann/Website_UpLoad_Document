"""WSGI entrypoint for Gunicorn.

This imports the application's factory `create_app()` and exposes the WSGI
`app` variable for Gunicorn. If app creation raises an exception we print the
full traceback to stderr so it appears in container logs, and expose a tiny
fallback app that returns HTTP 500 so Gunicorn workers start and the error is
visible in logs instead of silently failing to boot.
"""
import sys
import traceback

try:
    from app import create_app

    # Attempt to create the real Flask application
    app = create_app()
except Exception:
    # Print full traceback to stderr so container logs capture it
    traceback.print_exc(file=sys.stderr)

    # Provide a tiny fallback application so Gunicorn workers start and
    # requests return a clear 500 response while the root cause is fixed.
    from flask import Flask, Response

    app = Flask(__name__)

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def _startup_error(path: str):
        return (
            Response(
                "Application failed to start. Check the container logs for the full traceback.\n",
                status=500,
            )
        )
