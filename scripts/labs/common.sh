#!/usr/bin/env bash
set -euo pipefail
LAB_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$LAB_ROOT"
[[ -f .workshop-repo ]] || { echo 'Run this in a provisioned lab workspace. Local website preview does not provision Kubernetes.' >&2; exit 1; }
repo=$(cat .workshop-repo)
source "$repo/scripts/lib/workshop.sh"
[[ ! -f labs/state.env ]] || source labs/state.env
