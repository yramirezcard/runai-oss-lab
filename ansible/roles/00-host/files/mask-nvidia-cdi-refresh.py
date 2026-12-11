#!/usr/bin/env python3
"""Mask nvidia-cdi-refresh so a driver install cannot restart Docker.

The workshop image ships /etc/systemd/system/nvidia-cdi-refresh.service as a
regular file whose ExecStartPost restarts Docker. systemctl mask cannot
replace that file with a symlink to /dev/null until it is moved aside.
The original file is saved so scripts/teardown.sh --all can restore it.
"""

import argparse
import shutil
import subprocess
from pathlib import Path

UNIT = Path("/etc/systemd/system/nvidia-cdi-refresh.service")
UNITS = ("nvidia-cdi-refresh.path", "nvidia-cdi-refresh.service")

parser = argparse.ArgumentParser()
parser.add_argument("--backup-dir", required=True)
args = parser.parse_args()

backup_dir = Path(args.backup_dir)
backup_dir.mkdir(parents=True, exist_ok=True)
saved = backup_dir / "nvidia-cdi-refresh.service.disabled"
moved = False
if UNIT.is_file() and not UNIT.is_symlink():
    if not saved.exists():
        shutil.move(str(UNIT), saved)
    else:
        UNIT.unlink()
    moved = True
    subprocess.run(["systemctl", "daemon-reload"], check=False)

result = subprocess.run(
    ["systemctl", "mask", "--now", *UNITS],
    capture_output=True,
    text=True,
)
if result.returncode != 0:
    combined = (result.stderr + result.stdout).lower()
    if "already masked" not in combined:
        print("moved-override" if moved else "absent")
        raise SystemExit(0)

print("masked-after-move" if moved else "already-masked")
