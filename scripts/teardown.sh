#!/usr/bin/env bash
# Remove the workshop cluster and the host state created by scripts/brev-setup.sh.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=lib/workshop.sh
source "$root/scripts/lib/workshop.sh"

assume_yes=false
purge_workspace=false
lab_ca="/usr/local/share/ca-certificates/runai-lab-local-ca.crt"
hosts_marker="# runai-oss-lab:in-cluster-dns"

usage() {
    cat <<EOF
Usage: $0 [--yes] [--purge-workspace]

Reset this VM so scripts/brev-setup.sh can provision it again.
Stops the website, removes the lab DNS entry and CA trust, deletes the k3d
cluster, uninstalls a leftover host K3s, and deletes the private kubeconfig
and researcher CLI.

The learner workspace is kept so certificates and lesson copies can be reused.
--purge-workspace deletes ${LAB_CWD}.

--yes               Run without the confirmation prompt
--purge-workspace   Delete the learner workspace
-h, --help          Show this help
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --yes) assume_yes=true; shift ;;
        --purge-workspace) purge_workspace=true; shift ;;
        -h|--help) usage; exit 0 ;;
        *) fail "Unknown option: $1" ;;
    esac
done

[[ $EUID -ne 0 && $(id -un) == ubuntu ]] || fail 'Run teardown as the ubuntu learner with passwordless sudo, not root.'
sudo -n true || fail 'Passwordless sudo is required.'

if [[ $assume_yes != true ]]; then
    [[ -t 0 ]] || fail 'Re-run with --yes to reset this VM without a prompt.'
    cat <<EOF
This removes the k3d cluster, any host K3s install, the runai-oss-workshop service,
lab CA trust, the ${RUNAI_DOMAIN} hosts entry, ${LAB_KUBECONFIG}, and ${HOME}/.runai.
EOF
    if [[ $purge_workspace == true ]]; then
        printf 'It also deletes the workspace %s.\n' "$LAB_CWD"
    else
        printf 'The workspace %s is kept.\n' "$LAB_CWD"
    fi
    read -r -p 'Type reset to continue: ' answer
    [[ $answer == reset ]] || fail 'Teardown cancelled.'
fi

strip_marked_block() {
    local file="$1" begin="$2" end="$3" tmp
    [[ -f $file ]] || return 0
    tmp="$(mktemp)"
    awk -v begin="$begin" -v end="$end" '
        $0 == begin { skip = 1; next }
        $0 == end { skip = 0; next }
        skip != 1 { print }
    ' "$file" >"$tmp"
    if cmp -s "$file" "$tmp"; then
        rm -f "$tmp"
        return 0
    fi
    cat "$tmp" >"$file"
    rm -f "$tmp"
    printf 'Removed managed shell block from %s\n' "$file"
}

remove_shell_blocks() {
    local file
    for file in "$HOME/.bashrc" "$HOME/.profile" "$HOME/.bash_profile" "$HOME/.bash_login"; do
        strip_marked_block "$file" '# BEGIN Runai workshop kubeconfig' '# END Runai workshop kubeconfig'
        strip_marked_block "$file" '# BEGIN Runai researcher CLI' '# END Runai researcher CLI'
    done
}

remove_kubeconfigs() {
    local path seen="|"
    for path in "$HOME/.kube/k3s.yaml" "$LAB_KUBECONFIG"; do
        [[ -n $path && -f $path ]] || continue
        [[ $seen == *"|$path|"* ]] && continue
        seen="${seen}${path}|"
        rm -f -- "$path"
        printf 'Removed %s\n' "$path"
    done
}

remove_hosts_entry() {
    local current updated
    [[ -n $RUNAI_DOMAIN ]] || fail 'RUNAI_DOMAIN is empty; refusing to edit /etc/hosts.'
    current="$(mktemp)"
    updated="$(mktemp)"
    sudo cat /etc/hosts >"$current"
    awk -v domain="$RUNAI_DOMAIN" -v marker="$hosts_marker" '
        index($0, marker) { next }
        {
            for (i = 2; i <= NF; i++) {
                if (substr($i, 1, 1) == "#") break
                if ($i == domain) next
            }
            print
        }
    ' "$current" >"$updated"
    if cmp -s "$current" "$updated"; then
        rm -f "$current" "$updated"
        printf '/etc/hosts has no %s entry.\n' "$RUNAI_DOMAIN"
        return 0
    fi
    # install forces mode 644. A mktemp copy would be unreadable by glibc.
    sudo install -m 644 "$updated" /etc/hosts.in-cluster-dns
    sudo mv /etc/hosts.in-cluster-dns /etc/hosts
    rm -f "$current" "$updated"
    printf 'Removed %s from /etc/hosts.\n' "$RUNAI_DOMAIN"
}

release_gpu_operator() {
    # ClusterPolicy operands install the driver and device plugin on the host.
    # Remove them while the API can still run their uninstall, then delete K3s.
    if ! command -v kubectl >/dev/null 2>&1; then
        printf 'kubectl is not installed; skipping GPU Operator cleanup.\n'
        return 0
    fi
    if ! kubectl --request-timeout=5s get --raw=/readyz >/dev/null 2>&1; then
        printf 'Kubernetes API is not reachable; skipping GPU Operator cleanup.\n'
        return 0
    fi
    if kubectl get crd clusterpolicies.nvidia.com >/dev/null 2>&1; then
        printf 'Removing ClusterPolicy so GPU Operator operands can leave the host.\n'
        kubectl delete clusterpolicies.nvidia.com --all --wait=true --timeout=10m
    fi
    if command -v helm >/dev/null 2>&1 && helm status gpu-operator -n gpu-operator >/dev/null 2>&1; then
        printf 'Uninstalling the gpu-operator Helm release.\n'
        helm uninstall gpu-operator -n gpu-operator --wait --timeout 10m0s
    fi
    if kubectl get namespace gpu-operator >/dev/null 2>&1; then
        kubectl delete namespace gpu-operator --wait=true --timeout=5m \
            || printf 'WARNING: namespace gpu-operator is still present. K3s uninstall removes cluster state.\n'
    fi
}

uninstall_k3d() {
    local k3d_bin listing cluster_name
    cluster_name="${K3D_CLUSTER_NAME:-runai-oss-lab}"
    k3d_bin="$(command -v k3d || true)"
    if [[ -z $k3d_bin ]]; then
        printf 'k3d is not installed.\n'
        return 0
    fi
    if ! listing="$(sudo "$k3d_bin" cluster list -o json 2>/dev/null)"; then
        printf 'k3d could not list clusters; skipping cluster deletion.\n'
        return 0
    fi
    if printf '%s' "$listing" | python3 -c 'import json,sys; name=sys.argv[1]; data=json.load(sys.stdin); raise SystemExit(0 if any(item.get("name")==name for item in data) else 1)' "$cluster_name"; then
        printf 'Deleting k3d cluster %s.\n' "$cluster_name"
        sudo "$k3d_bin" cluster delete "$cluster_name"
    else
        printf 'k3d cluster %s is not present.\n' "$cluster_name"
    fi
    if [[ -d $HOME/.config/k3d ]]; then
        rm -rf -- "$HOME/.config/k3d"
        printf 'Removed %s\n' "$HOME/.config/k3d"
    fi
}

uninstall_k3s() {
    if [[ -x /usr/local/bin/k3s-uninstall.sh ]]; then
        printf 'Uninstalling K3s.\n'
        sudo /usr/local/bin/k3s-uninstall.sh
        return 0
    fi
    if [[ -e /usr/local/bin/k3s || -d /etc/rancher/k3s || -e /usr/local/bin/k3s-agent-uninstall.sh ]]; then
        fail 'K3s files remain, but /usr/local/bin/k3s-uninstall.sh is missing.'
    fi
    printf 'K3s is not installed.\n'
}

stop_website() {
    if [[ -f /etc/systemd/system/runai-oss-workshop.service ]]; then
        sudo systemctl disable --now runai-oss-workshop.service
        sudo rm -f /etc/systemd/system/runai-oss-workshop.service
        printf 'Removed runai-oss-workshop.service.\n'
    fi
    if [[ -f /etc/runai-workshop.env ]]; then
        sudo rm -f /etc/runai-workshop.env
        printf 'Removed /etc/runai-workshop.env.\n'
    fi
    sudo systemctl daemon-reload
}

remove_lab_ca() {
    if [[ -f $lab_ca ]]; then
        sudo rm -f -- "$lab_ca"
        sudo update-ca-certificates
        printf 'Removed the lab CA from the system trust store.\n'
    fi
}

purge_learner_workspace() {
    [[ -n $LAB_CWD && $LAB_CWD == /* && $LAB_CWD == "$HOME"/* && $LAB_CWD != "$HOME" ]] \
        || fail "Refusing to delete LAB_CWD=${LAB_CWD:-<empty>}"
    [[ $LAB_CWD != "$root" && $LAB_CWD != "$root"/* ]] \
        || fail "Refusing to delete the workshop checkout at $LAB_CWD"
    if [[ -e $LAB_CWD ]]; then
        rm -rf -- "$LAB_CWD"
        printf 'Removed workspace %s\n' "$LAB_CWD"
    fi
}

{
    printf 'Teardown started at %s\n' "$(date -Is)"
    stop_website
    release_gpu_operator
    uninstall_k3d
    uninstall_k3s
    remove_kubeconfigs
    remove_shell_blocks
    if [[ -d $HOME/.runai ]]; then
        rm -rf -- "$HOME/.runai"
        printf 'Removed %s\n' "$HOME/.runai"
    fi
    remove_hosts_entry
    remove_lab_ca
    sudo rm -f /var/tmp/runai-k3s-install.sh /var/tmp/runai-nodesource.sh
    if [[ $purge_workspace == true ]]; then
        purge_learner_workspace
    else
        printf 'Kept workspace %s\n' "$LAB_CWD"
    fi
    printf 'Teardown completed. Docker, k3d, Node.js, Helm, yq, and the apt packages from setup remain installed.\n'
    printf 'Run %s/scripts/brev-setup.sh to provision again.\n' "$root"
} 2>&1 | tee -a "$HOME/teardown.log"
