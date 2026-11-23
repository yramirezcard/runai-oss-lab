#!/usr/bin/env bash
WORKSHOP_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# .env is trusted, private shell configuration; do not source untrusted files.
if [[ -f "$WORKSHOP_ROOT/.env" ]]; then set -a; source "$WORKSHOP_ROOT/.env"; set +a; fi
source "$WORKSHOP_ROOT/config/defaults.env"
export KUBECONFIG="$LAB_KUBECONFIG"
export PATH="$LAB_CWD/bin:$PATH"
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
