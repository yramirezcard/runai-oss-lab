#!/usr/bin/env bash
# Bootstrap Ansible and provision the VM, streaming output to a log.
# Brev's console script starts this in the runai-oss-setup unit and must not wait
# for it. A direct run (SSH, --tags) still executes in the foreground.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Foreground streaming; pipefail preserves setup failure through tee.
(
    source "$root/scripts/lib/workshop.sh"
    if [[ ${1:-} == --help || ${1:-} == -h ]]; then
        printf 'Usage: %s [ansible-playbook options]\nExample: %s --tags workshop\n' "$0" "$0"
        exit 0
    fi
    bash "$WORKSHOP_ROOT/scripts/00-preflight.sh"
    printf 'Cluster plan: k3d %s with k3s %s, four CPU nodes and one GPU node.\n' \
        "${K3D_VERSION:-unpinned}" "${INSTALL_K3S_VERSION:-unpinned}"
    ansible_preinstalled=false
    if dpkg-query -W -f='${Status}' ansible-core 2>/dev/null | grep -q 'install ok installed'; then
        ansible_preinstalled=true
    fi
    sudo apt-get update
    sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y ansible-core
    if [[ $ansible_preinstalled == false ]]; then
        sudo mkdir -p "${LAB_STATE_DIR:-/var/lib/runai-oss-lab}"
        echo ansible-core | sudo tee -a "${LAB_STATE_DIR:-/var/lib/runai-oss-lab}/apt-packages" >/dev/null
    fi
    ansible-playbook -i "$WORKSHOP_ROOT/ansible/inventory/hosts.ini" \
        "$WORKSHOP_ROOT/ansible/site.yml" "$@" \
        | sed -u 's/^FAILED - RETRYING:/RETRYING:/'
    printf '\nRequested setup roles completed.\nWorkspace: %s\n' "$LAB_CWD"
) 2>&1 | tee -a "$HOME/setup.log"
