#!/usr/bin/env bash
# Re-run the simulator install from the learner workspace.
# Bootstrap installs the same chart from ansible/roles/06-fake-gpu-operator
# after KWOK when CPU_ONLY_LAB=true. This does not read config.yaml.
set -euo pipefail
repo=$(cat .workshop-repo)
source "$repo/scripts/lib/workshop.sh"
case "${CPU_ONLY_LAB,,}" in
  true|yes|1) ;;
  *)
    printf 'CPU_ONLY_LAB=%s; skipping fake-gpu-operator.\n' "${CPU_ONLY_LAB}"
    exit 0
    ;;
esac
version="${FAKE_GPU_OPERATOR_VERSION#v}"
helm upgrade --install lab-fake-gpu oci://ghcr.io/run-ai/fake-gpu-operator/fake-gpu-operator --version "$version" --namespace lab-simulation --create-namespace -f "$WORKSHOP_ROOT/kwok/fake-values.yaml" --post-renderer "$WORKSHOP_ROOT/scripts/fake-post-render.py" --wait --timeout 5m
python3 "$WORKSHOP_ROOT/scripts/check-capacity.py"
