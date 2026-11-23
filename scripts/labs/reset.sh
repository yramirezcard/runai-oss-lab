#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
bash labs/scheduling.sh reset
bash labs/fractions.sh reset
printf 'Exercise-owned workloads removed. Keep platform, projects, node pools, and simulation for the next learner run.\n'
