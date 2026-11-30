#!/usr/bin/env bash
# Bootstrap Ansible and provision the VM, streaming output to Brev and a log.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Foreground streaming; pipefail preserves setup failure through tee.
(
 source "$root/scripts/lib/workshop.sh"
 if [[ ${1:-} == --help || ${1:-} == -h ]]; then
  printf 'Usage: %s [ansible-playbook options]\nExample: %s --tags simulation\n' "$0" "$0"
  exit 0
 fi
 bash "$WORKSHOP_ROOT/scripts/00-preflight.sh"
 sudo apt-get update
 sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y ansible-core
 ansible-playbook -i "$WORKSHOP_ROOT/ansible/inventory/hosts.ini" \
  "$WORKSHOP_ROOT/ansible/site.yml" "$@"
 printf '\nRequested setup roles completed.\nWorkspace: %s\n' "$LAB_CWD"
) 2>&1 | tee -a "$HOME/setup.log"
