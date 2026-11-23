#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
: "${RESEARCH_NS:?Select project namespaces and queues first}"
: "${PLATFORM_NS:?Select project namespaces and queues first}"
mode=${1:-observe}
case "$mode" in
 borrow|gang-blocked|gang-fit|preempt-fill|preempt-high)
  # Explicit priorities avoid Deployment admission defaulting to non-preemptible inference.
  priority=train
  expected=50
  if [[ $mode == preempt-high ]]; then priority=inference; expected=125; fi
  [[ $(kubectl get priorityclass "$priority" -o jsonpath='{.value}') == "$expected" ]] || fail "Expected existing PriorityClass $priority=$expected; inspect installed classes before proceeding."
  [[ $mode != gang-fit ]] || kubectl delete job lab-gang -n "$RESEARCH_NS" --ignore-not-found --wait=true --timeout=60s
  python3 labs/scheduling.py "$mode" "$RESEARCH_NS" "$RESEARCH_QUEUE" | kubectl apply -f - ;;
 reclaim)
  [[ $(kubectl get priorityclass train -o jsonpath='{.value}') == 50 ]] || fail 'Expected existing PriorityClass train=50; inspect installed classes before proceeding.'
  python3 labs/scheduling.py "$mode" "$PLATFORM_NS" "$PLATFORM_QUEUE" | kubectl apply -f - ;;
 reset)
  kubectl delete deployment,job -n "$RESEARCH_NS" -l workshop.runai.dev/exercise=scheduling --ignore-not-found --wait=true --timeout=90s
  kubectl delete deployment,job -n "$PLATFORM_NS" -l workshop.runai.dev/exercise=scheduling --ignore-not-found --wait=true --timeout=90s ;;
 observe) ;;
 *) fail 'Use borrow, reclaim, preempt-fill, preempt-high, gang-blocked, gang-fit, observe, or reset' ;;
esac
kubectl get pods -n "$RESEARCH_NS" -o wide
kubectl get pods -n "$PLATFORM_NS" -o wide
kubectl get podgroups -A
kubectl get queues
