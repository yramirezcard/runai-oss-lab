#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
[[ ${1:-} == --destroy-workshop-vm-cluster ]] || fail 'Disposable workshop VM only. Use --destroy-workshop-vm-cluster to remove its K3s cluster and workshop host service. This also removes all platform workloads.'
[[ -f "$LAB_CWD/.workshop-repo" && $(cat "$LAB_CWD/.workshop-repo") == "$WORKSHOP_ROOT" ]] || fail 'Workspace ownership marker does not match this checkout.'
kubectl get nodes -l workshop.runai.dev/compute=real -o name | grep -q . || fail 'No workshop-labeled real node found.'
sudo systemctl disable --now runai-oss-workshop.service
sudo rm -f /etc/systemd/system/runai-oss-workshop.service /etc/runai-workshop.env
sudo systemctl daemon-reload
sudo /usr/local/bin/k3s-uninstall.sh
printf 'Cluster and workshop service removed. Learner files, private CA, tool caches, host packages, and host NVIDIA driver remain. Remove or archive the private workspace separately. Remove the lab hostname entry in /etc/hosts and its CA trust on your PC if configured.\n'
