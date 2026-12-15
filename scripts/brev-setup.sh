#!/usr/bin/env bash
# Bootstrap Ansible and provision the VM, streaming output to a log.
# Brev's console script starts this in the runai-oss-setup unit and must not
# wait for it. A direct run (SSH, --tags) still executes in the foreground.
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
    # List-only needrestart: automatic service restarts (and a libc6 upgrade
    # that re-execs systemd) cut off Brev's D-Bus wait on the lifecycle oneshot.
    export DEBIAN_FRONTEND=noninteractive
    export NEEDRESTART_MODE=l
    sudo mkdir -p /etc/needrestart/conf.d
    printf '%s\n' "\$nrconf{restart} = 'l';" | sudo tee /etc/needrestart/conf.d/runai-oss-lab.conf >/dev/null
    ansible_preinstalled=false
    if dpkg-query -W -f='${Status}' ansible-core 2>/dev/null | grep -q 'install ok installed'; then
        ansible_preinstalled=true
    fi
    sudo apt-get update
    sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l \
        apt-get install -y --no-install-recommends ansible-core
    if [[ $ansible_preinstalled == false ]]; then
        sudo mkdir -p "${LAB_STATE_DIR:-/var/lib/runai-oss-lab}"
        echo ansible-core | sudo tee -a "${LAB_STATE_DIR:-/var/lib/runai-oss-lab}/apt-packages" >/dev/null
    fi
    playbook=(ansible-playbook -i "$WORKSHOP_ROOT/ansible/inventory/hosts.ini" \
        "$WORKSHOP_ROOT/ansible/site.yml" "$@")
    if command -v stdbuf >/dev/null 2>&1; then
        stdbuf -oL -eL "${playbook[@]}" | sed -u 's/^FAILED - RETRYING:/RETRYING:/'
    else
        "${playbook[@]}" | sed -u 's/^FAILED - RETRYING:/RETRYING:/'
    fi
    printf '\nRequested setup roles completed.\nWorkspace: %s\n' "$LAB_CWD"
    printf 'Workshop site: http://<host>:%s/  (START HERE — lessons + live shell)\n' \
        "${WORKSHOP_PORT:-3000}"
) 2>&1 | if command -v stdbuf >/dev/null 2>&1; then stdbuf -oL tee -a "$HOME/setup.log"; else tee -a "$HOME/setup.log"; fi
exit "${PIPESTATUS[0]}"
