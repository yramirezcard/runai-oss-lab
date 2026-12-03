#!/usr/bin/env python3
"""Use runc for Docker containers when the NVIDIA runtime is not the lab runtime.

k3d nodes are normal containers. A daemon default of nvidia-container-runtime
fails closed when that binary is absent, and this CPU-only workshop does not
install it.
"""

import json
from pathlib import Path

path = Path("/etc/docker/daemon.json")
data = json.loads(path.read_text()) if path.exists() else {}
if data.get("default-runtime", "runc") == "runc":
    print("already-runc")
    raise SystemExit(0)
data["default-runtime"] = "runc"
path.write_text(json.dumps(data, indent=4) + "\n")
path.chmod(0o644)
print("switched-to-runc")
