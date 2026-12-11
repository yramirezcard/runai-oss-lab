#!/usr/bin/env python3
"""Raise host inotify limits for nested k3d and the NVIDIA device plugin.

k3d nodes share the host kernel. Five k3s processes plus containerd exhaust
the Linux default of 128 inotify instances per uid, and nvidia-device-plugin
then fails inotify_init() with "too many open files". This writes a lab-owned
sysctl drop-in and applies each raised value. Original values are saved so
scripts/teardown.sh --all can restore them. A limit that is already at or
above the floor is left unchanged so a Brev image that ships a higher value
is not lowered.
"""

import argparse
import subprocess
from pathlib import Path

DROP_IN = Path("/etc/sysctl.d/99-runai-oss-lab-inotify.conf")
INOTIFY_DIR = Path("/proc/sys/fs/inotify")
FLOORS = {
    "max_user_instances": 8192,
    "max_user_watches": 524288,
}
KEYS = {
    "max_user_instances": "fs.inotify.max_user_instances",
    "max_user_watches": "fs.inotify.max_user_watches",
}
NAMES = {key: name for name, key in KEYS.items()}
MARKER = "inotify-sysctl"
ORIG = "inotify-sysctl.orig"


def parse_sysctl(path):
    values = {}
    if not path.is_file():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = int(value.strip())
    return values


def write_sysctl(path, values, header=()):
    lines = list(header)
    for name in FLOORS:
        key = KEYS[name]
        if key in values:
            lines.append(f"{key} = {values[key]}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    path.chmod(0o644)


def read_limit(inotify_dir, name):
    return int((inotify_dir / name).read_text(encoding="utf-8").strip())


def apply_limit(sysctl_bin, key, value):
    result = subprocess.run(
        [sysctl_bin, "-w", f"{key}={value}"],
        check=False,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        detail = (result.stderr or result.stdout).strip() or f"sysctl -w {key}={value} failed"
        raise SystemExit(detail)


parser = argparse.ArgumentParser()
parser.add_argument("--backup-dir", required=True)
parser.add_argument("--drop-in", default=str(DROP_IN))
parser.add_argument("--inotify-dir", default=str(INOTIFY_DIR))
parser.add_argument("--sysctl-bin", default="sysctl")
args = parser.parse_args()

backup_dir = Path(args.backup_dir)
backup_dir.mkdir(parents=True, exist_ok=True)
drop_in = Path(args.drop_in)
inotify_dir = Path(args.inotify_dir)
marker = backup_dir / MARKER
orig_path = backup_dir / ORIG
orig = parse_sysctl(orig_path)
current = {name: read_limit(inotify_dir, name) for name in FLOORS}
to_raise = {}
for name, floor in FLOORS.items():
    key = KEYS[name]
    if current[name] < floor:
        orig.setdefault(key, current[name])
        to_raise[key] = floor

if not orig:
    print("already-raised")
    raise SystemExit(0)

drop_values = {key: FLOORS[NAMES[key]] for key in orig}
changed = False
if parse_sysctl(drop_in) != drop_values:
    write_sysctl(
        drop_in,
        drop_values,
        header=("# runai-oss-lab: nested k3d and nvidia-device-plugin",),
    )
    changed = True
if parse_sysctl(orig_path) != orig:
    write_sysctl(orig_path, orig)
    changed = True
if (marker.read_text(encoding="utf-8") if marker.is_file() else "") != f"{drop_in}\n":
    marker.write_text(f"{drop_in}\n", encoding="utf-8")
    marker.chmod(0o644)
    changed = True
for key, value in to_raise.items():
    apply_limit(args.sysctl_bin, key, value)
    changed = True

print("raised" if changed else "already-raised")
