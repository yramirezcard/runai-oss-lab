#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
echo 'Physical GPU (actual host hardware):'
nvidia-smi --query-gpu=name,uuid,memory.total,driver_version --format=csv
nvidia-smi
nvidia-ctk --version
sudo k3s ctr version
kubectl get nodes -o custom-columns=NAME:.metadata.name,COMPUTE:'.metadata.labels.workshop\.runai\.dev/compute',GPU:'.status.allocatable.nvidia\.com/gpu'
echo 'Before the platform GPU Operator and simulator activation, GPU allocatable may be empty.'
