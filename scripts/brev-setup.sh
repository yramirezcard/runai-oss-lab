#!/usr/bin/env bash
# Bootstrap Ansible and provision the VM, streaming output to Brev and a log.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Foreground streaming; pipefail preserves setup failure through tee.
(
 source "$root/scripts/lib/workshop.sh"
 if [[ ${1:-} == --help || ${1:-} == -h ]]; then
  printf 'Usage: %s [ansible-playbook options]\nExample: %s --tags cluster\nProvisions %s k3d nodes (%s server + %s agents). KWOK nodes are created only when ENABLE_KWOK_NODES=true.\n' \
   "$0" "$0" "$(( ${K3D_SERVERS:-1} + ${K3D_AGENTS:-3} ))" "${K3D_SERVERS:-1}" "${K3D_AGENTS:-3}"
  exit 0
 fi
 bash "$WORKSHOP_ROOT/scripts/00-preflight.sh"
 case "${ENABLE_KWOK_NODES:-false}" in
  true|TRUE|yes|YES|1) kwok_plan='plus 3 KWOK nodes' ;;
  *) kwok_plan='without KWOK nodes' ;;
 esac
 printf 'Cluster plan: %s k3d nodes (%s server + %s agents), %s, k3d %s, k3s %s.\n' \
  "$(( ${K3D_SERVERS:-1} + ${K3D_AGENTS:-3} ))" \
  "${K3D_SERVERS:-1}" "${K3D_AGENTS:-3}" \
  "$kwok_plan" \
  "${K3D_VERSION:-unpinned}" "${INSTALL_K3S_VERSION:-unpinned}"
 sudo apt-get update
 sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y ansible-core
 ansible-playbook -i "$WORKSHOP_ROOT/ansible/inventory/hosts.ini" \
  "$WORKSHOP_ROOT/ansible/site.yml" "$@"
 printf '\nRequested setup roles completed.\nWorkspace: %s\n' "$LAB_CWD"
) 2>&1 | tee -a "$HOME/setup.log"
