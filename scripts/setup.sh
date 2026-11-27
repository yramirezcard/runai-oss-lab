#!/usr/bin/env bash
# Bootstrap Ansible, then let the tagged roles provision the VM.
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
if [[ ${1:-} == --help || ${1:-} == -h ]]; then
 printf 'Usage: %s [ansible-playbook options]\nExample: %s --tags simulation\n' "$0" "$0"
 exit 0
fi
bash "$WORKSHOP_ROOT/scripts/00-preflight.sh"
sudo apt-get update
sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y ansible-core
ansible-playbook -i "$WORKSHOP_ROOT/ansible/inventory/hosts.ini" \
 "$WORKSHOP_ROOT/ansible/site.yml" "$@"
printf '\nRequested setup roles completed. Workshop: %s\nRun:ai installation remains a learner activity. Workspace: %s\n' "$WORKSHOP_URL" "$LAB_CWD"
