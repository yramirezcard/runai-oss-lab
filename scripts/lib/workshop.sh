#!/usr/bin/env bash
# Shared configuration for setup, teardown, and the helpers they call.
WORKSHOP_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

_load_workshop_environment() {
    local line key index
    local pattern='^: "\$\{([A-Z0-9_]+):='
    local keys=(RUNAI_INSTALLER_SHA256)
    local saved_keys=() saved_values=()
    # Read supported names from the authoritative defaults, without duplicating pins.
    while IFS= read -r line; do
        if [[ $line =~ $pattern ]]; then keys+=("${BASH_REMATCH[1]}"); fi
    done < "$WORKSHOP_ROOT/config/defaults.env"
    for key in "${keys[@]}"; do
        if [[ -n ${!key:-} ]]; then
            saved_keys+=("$key")
            saved_values+=("${!key}")
        fi
    done
    # .env is trusted private shell configuration. Launch environment overrides it.
    if [[ -f "$WORKSHOP_ROOT/.env" ]]; then set -a; source "$WORKSHOP_ROOT/.env"; set +a; fi
    for ((index=0; index<${#saved_keys[@]}; index++)); do
        printf -v "${saved_keys[$index]}" '%s' "${saved_values[$index]}"
        export "${saved_keys[$index]}"
    done
    source "$WORKSHOP_ROOT/config/defaults.env"
}
_load_workshop_environment
unset -f _load_workshop_environment
export KUBECONFIG="$LAB_KUBECONFIG"
# Matches lab_state_dir in ansible/inventory/group_vars/all.yml.
LAB_STATE_DIR=/var/lib/runai-oss-lab
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
