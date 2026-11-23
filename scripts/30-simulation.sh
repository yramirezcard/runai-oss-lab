#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
kubectl apply -f "https://github.com/kubernetes-sigs/kwok/releases/download/$KWOK_VERSION/kwok.yaml"
kubectl patch deployment kwok-controller -n kube-system --type=merge -p '{"spec":{"template":{"spec":{"nodeSelector":{"workshop.runai.dev/compute":"real"}}}}}'
kubectl apply -f "$WORKSHOP_ROOT/kwok/stages.yaml"
kubectl rollout status deployment/kwok-controller -n kube-system --timeout=180s
kubectl apply -f "$WORKSHOP_ROOT/kwok/nodes.yaml"
kubectl wait --for=condition=Ready nodes -l type=kwok --timeout=180s
printf 'KWOK nodes prepared. Activate fake GPUs after Run:ai installation with labs/activate-simulation.sh.\n'
