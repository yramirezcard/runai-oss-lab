#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
[[ $# == 5 ]] || fail 'Usage: labs/select-projects.sh RESEARCH_NAMESPACE SIM_RESEARCH_QUEUE PLATFORM_NAMESPACE SIM_PLATFORM_QUEUE REAL_RESEARCH_QUEUE'
for value in "$@"; do [[ $value =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]] || fail "Invalid namespace or queue: $value"; done
kubectl get namespace "$1" "$3" >/dev/null
kubectl get queues "$2" "$4" "$5" >/dev/null
umask 077
printf 'RESEARCH_NS=%q\nRESEARCH_QUEUE=%q\nPLATFORM_NS=%q\nPLATFORM_QUEUE=%q\nREAL_QUEUE=%q\n' "$1" "$2" "$3" "$4" "$5" > labs/state.env
echo 'Project namespaces and per-pool queues saved. This file is private learner state.'
