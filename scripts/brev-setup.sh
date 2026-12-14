#!/usr/bin/env bash
# Bootstrap Ansible and provision the VM, streaming output to Brev and a log.
# Without options, roles 00-08 run in the foreground and roles 09-11 continue in
# the runai-oss-setup systemd unit, so the caller returns before Run:ai is ready.
# With ansible-playbook options, only the requested roles run, in the foreground.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
base_tags=host,tooling,workspace,k3d,node-labels,ingress-tls-dns,fake-gpu-operator,gpu-operator,workshop
runai_tags=runai,runai-cli,workload-preload
runai_unit=runai-oss-setup
# Foreground streaming; pipefail preserves setup failure through tee.
(
    source "$root/scripts/lib/workshop.sh"
    if [[ ${1:-} == --help || ${1:-} == -h ]]; then
        printf 'Usage: %s [ansible-playbook options]\n' "$0"
        printf 'Without options, roles 00-08 run here and roles 09-11 continue in the %s systemd unit.\n' "$runai_unit"
        printf 'Examples: %s --tags workshop\n          %s --tags all    # every role, in the foreground\n' "$0" "$0"
        exit 0
    fi
    if [[ -z ${LAB_SETUP_UNIT:-} && $(systemctl show -p SubState --value "$runai_unit" 2>/dev/null) == running ]]; then
        fail "Run:ai setup is still running in $runai_unit. Follow it with: journalctl -fu $runai_unit"
    fi
    background_runai=false
    if [[ $# -eq 0 ]]; then
        background_runai=true
        set -- --tags "$base_tags"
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
    if [[ $background_runai == false ]]; then
        printf '\nRequested setup roles completed.\nWorkspace: %s\n' "$LAB_CWD"
        exit 0
    fi
    # sudo drops the caller's environment, so pass the resolved settings explicitly.
    unit_env=(--setenv=HOME="$HOME" --setenv=USER="$(id -un)" --setenv=PYTHONUNBUFFERED=1
        --setenv=LAB_SETUP_UNIT="$runai_unit")
    pattern='^: "\$\{([A-Z0-9_]+):='
    names=(RUNAI_INSTALLER_SHA256)
    while IFS= read -r line; do
        if [[ $line =~ $pattern ]]; then names+=("${BASH_REMATCH[1]}"); fi
    done < "$WORKSHOP_ROOT/config/defaults.env"
    for name in "${names[@]}"; do
        if [[ -n ${!name:-} ]]; then unit_env+=(--setenv="$name=${!name}"); fi
    done
    # RemainAfterExit keeps the finished unit visible as active (exited) or failed.
    sudo systemctl stop "$runai_unit" 2>/dev/null || true
    sudo systemctl reset-failed "$runai_unit" 2>/dev/null || true
    sudo systemd-run --unit="$runai_unit" --uid="$(id -u)" --gid="$(id -g)" \
        --working-directory="$WORKSHOP_ROOT" --property=RemainAfterExit=yes "${unit_env[@]}" \
        "$WORKSHOP_ROOT/scripts/brev-setup.sh" --tags "$runai_tags"
    printf '\nBase setup completed. The workshop website is up on port %s.\n' "$WORKSHOP_PORT"
    printf 'Run:ai, its CLI, and the sample workloads are installing in the %s systemd unit.\n' "$runai_unit"
    printf 'Follow progress: journalctl -fu %s  (also appended to %s)\n' "$runai_unit" "$HOME/setup.log"
    printf 'Check the result: systemctl status %s  (active (exited) means done, failed means rerun --tags %s)\n' \
        "$runai_unit" "$runai_tags"
    printf 'Workspace: %s\n' "$LAB_CWD"
) 2>&1 | tee -a "$HOME/setup.log"
