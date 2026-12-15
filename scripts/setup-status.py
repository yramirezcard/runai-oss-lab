#!/usr/bin/env python3
"""Hold the workshop port with a setup-progress page until runai-oss-workshop binds it."""
from __future__ import annotations

import html
import os
import pathlib
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("WORKSHOP_PORT", "3000"))
LOG = pathlib.Path(os.environ.get("HOME", "/home/ubuntu")) / "setup.log"
UNIT = os.environ.get("SETUP_UNIT", "runai-oss-setup")


def unit_substate() -> str:
    try:
        out = subprocess.check_output(
            ["systemctl", "show", "-p", "SubState", "--value", UNIT],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=2,
        )
        return out.strip() or "unknown"
    except (OSError, subprocess.SubprocessError):
        return "unknown"


def log_tail(lines: int = 80) -> str:
    try:
        return "\n".join(LOG.read_text(errors="replace").splitlines()[-lines:])
    except OSError:
        return "Waiting for setup.log…"


def page() -> str:
    state = unit_substate()
    if state == "failed":
        title = "Setup failed"
        note = (
            "The lab did not finish. Read the log below, then SSH in and rerun "
            "./scripts/brev-setup.sh"
        )
    elif state == "exited":
        title = "Setup finished"
        note = (
            "The course website should replace this page in a few seconds. "
            "Refresh if it does not."
        )
    else:
        title = "Setup in progress"
        note = (
            "This process can take around 15 minutes. Look at the log below for progress. "
            "This page refreshes every five seconds. The course appears here when the cluster "
            "and website are ready. Run:ai may still be installing after that; Getting Started waits for it."
        )
    tail = html.escape(log_tail())
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta http-equiv="refresh" content="5"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>{html.escape(title)} — Run:ai lab</title>
<style>
body {{ font-family: ui-sans-serif, system-ui, sans-serif; background:#0b0d10;
  color:#e8eaed; margin:0; padding:2rem; }}
h1 {{ color:#76b900; font-size:1.6rem; }}
p {{ color:#c4c7cc; max-width:46rem; line-height:1.45; }}
code {{ color:#76b900; }}
pre {{ background:#16181d; padding:1rem; overflow:auto; max-height:70vh;
  font-size:12px; line-height:1.4; }}
</style>
</head>
<body>
<h1>{html.escape(title)}</h1>
<p>{html.escape(note)}</p>
<p>Setup unit: <code>{html.escape(state)}</code></p>
<pre>{tail}</pre>
</body>
</html>
"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path.split("?", 1)[0] in ("/", "/index.html"):
            body = page().encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.split("?", 1)[0] == "/healthz":
            body = b"ok\n"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def log_message(self, format: str, *args: object) -> None:
        return


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] in ("--print", "-p"):
        sys.stdout.write(page())
        return 0
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
