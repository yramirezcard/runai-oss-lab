#!/usr/bin/env bash
set -euo pipefail
repo=$(cat .workshop-repo)
source "$repo/scripts/lib/workshop.sh"
kubectl get crd clusterpolicies.nvidia.com >/dev/null 2>&1 || fail 'Install Run:ai with its GPU Operator prerequisite first (also on CPU-only hosts); the simulator reuses its CRDs.'
# No physical GPU, NVIDIA driver, or toolkit is required by the KWOK plugin.
# Distinct release/namespace, no fake RuntimeClass, no fake ClusterPolicy ownership.
helm upgrade --install lab-fake-gpu oci://ghcr.io/run-ai/fake-gpu-operator/fake-gpu-operator --version "$FAKE_GPU_OPERATOR_VERSION" --namespace lab-simulation --create-namespace --skip-crds -f "$WORKSHOP_ROOT/kwok/fake-values.yaml" --post-renderer "$WORKSHOP_ROOT/scripts/fake-post-render.py" --wait --timeout 5m
python3 "$WORKSHOP_ROOT/scripts/check-capacity.py"
