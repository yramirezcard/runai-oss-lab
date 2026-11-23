#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
cd "$LAB_CWD/workload-map/docs/examples/quickstart"
exec "$LAB_CWD/bin/workload-map-demo" "$@"
