#!/usr/bin/env python3
"""Use runc for Docker containers so k3d nodes start without the NVIDIA runtime.

k3d nodes are normal containers. A daemon default of nvidia-container-runtime
fails closed when that binary is absent. The GPU node receives its devices
through explicit mounts instead, so runc is the right default for every node.
The original daemon.json is saved once so scripts/teardown.sh --all can restore it.
"""

import argparse
import json
import shutil
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--backup-dir", required=True)
args = parser.parse_args()

path = Path("/etc/docker/daemon.json")
data = json.loads(path.read_text()) if path.exists() else {}
if data.get("default-runtime", "runc") == "runc":
    print("already-runc")
    raise SystemExit(0)

backup_dir = Path(args.backup_dir)
original = backup_dir / "docker-daemon.json.orig"
absent = backup_dir / "docker-daemon.json.absent"
if not original.exists() and not absent.exists():
    if path.exists():
        shutil.copy2(path, original)
    else:
        absent.touch()

data["default-runtime"] = "runc"
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text(json.dumps(data, indent=4) + "\n")
path.chmod(0o644)
print("switched-to-runc")
