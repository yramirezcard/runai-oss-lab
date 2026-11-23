#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
: "${RESEARCH_NS:?Select project namespaces and queues first}"
: "${REAL_QUEUE:?Select the real-node research queue first}"
mode=${1:-start}
case "$mode" in
 start|overflow)
  bash labs/check-fractions.sh
  kubectl create configmap lab-cuda-probe -n "$RESEARCH_NS" --from-file=probe.cu=manifests/fractions/probe.cu --dry-run=client -o yaml | kubectl apply -f -
  if [[ $mode == start ]]; then names='lab-fraction-a lab-fraction-b'; else names='lab-fraction-overflow'; fi
  for name in $names; do
   python3 labs/fractions.py "$RESEARCH_NS" "$REAL_QUEUE" "$name" "$mode" "$CUDA_IMAGE" | kubectl apply -f -
  done
  for name in $names; do
   kubectl wait --for=condition=PodScheduled pod/"$name" -n "$RESEARCH_NS" --timeout=180s
   kubectl logs "$name" -n "$RESEARCH_NS" --pod-running-timeout=300s -f
  done ;;
 reset)
  kubectl delete pod -n "$RESEARCH_NS" -l workshop.runai.dev/exercise=fractions --ignore-not-found --wait=true --timeout=90s
  kubectl delete configmap lab-cuda-probe -n "$RESEARCH_NS" --ignore-not-found ;;
 *) fail 'Use start, overflow, or reset' ;;
esac
