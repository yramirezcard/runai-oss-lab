#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Foreground streaming; pipefail preserves setup failure through tee.
bash "$root/scripts/setup.sh" "$@" 2>&1 | tee -a "$HOME/setup.log"
