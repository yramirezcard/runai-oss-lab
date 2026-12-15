#!/usr/bin/env bash
# Remove what scripts/brev-setup.sh created on this VM.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=lib/workshop.sh
source "$root/scripts/lib/workshop.sh"

assume_yes=false
purge_workspace=false
remove_all=false
lab_ca="/usr/local/share/ca-certificates/runai-lab-local-ca.crt"
hosts_marker="# runai-oss-lab:in-cluster-dns"
state_dir="$LAB_STATE_DIR"

usage() {
    cat <<EOF
Usage: $0 [--yes] [--purge-workspace | --all]

Default: reset this VM so scripts/brev-setup.sh can provision it again.
  Stops the website, deletes the k3d cluster (including the GPU Operator,
  Run:ai, and every workload), removes the lab DNS entry and CA trust, and
  deletes the private kubeconfig, researcher CLI, and saved admin login.
  The learner workspace and the installed tools are kept.

--purge-workspace   Also delete the learner workspace ${LAB_CWD}
                    (certificates, installer, installer diagnostics).
--all               Remove everything setup created: everything above, the
                    workspace, the k3s and NVIDIA driver images, kubectl, k3d,
                    Helm, yq, NVIDIA userspace that setup added, and the apt
                    packages that setup installed (including Docker and Node.js
                    when setup installed them), the NodeSource repository, the
                    Docker runtime change, the inotify sysctl drop-in, the
                    website build, caches, and setup logs. If setup replaced
                    the kernel module with r615, that driver stays; --all does
                    not restore the original cloud driver.
--yes               Run without the confirmation prompt
-h, --help          Show this help
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --yes) assume_yes=true; shift ;;
        --purge-workspace) purge_workspace=true; shift ;;
        --all) remove_all=true; purge_workspace=true; shift ;;
        -h|--help) usage; exit 0 ;;
        *) fail "Unknown option: $1" ;;
    esac
done

[[ $EUID -ne 0 && $(id -un) == ubuntu ]] || fail 'Run teardown as the ubuntu learner with passwordless sudo, not root.'
sudo -n true || fail 'Passwordless sudo is required.'

if [[ $assume_yes != true ]]; then
    [[ -t 0 ]] || fail 'Re-run with --yes to reset this VM without a prompt.'
    cat <<EOF
This removes the k3d cluster, the runai-oss-workshop service, lab CA trust,
the ${RUNAI_DOMAIN} hosts entry, ${LAB_KUBECONFIG}, and ${HOME}/.runai.
EOF
    if [[ $remove_all == true ]]; then
        printf 'It also removes the workspace %s and every tool, package, and image setup installed.\n' "$LAB_CWD"
    elif [[ $purge_workspace == true ]]; then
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

remove_path() {
    local path="$1"
    [[ -e $path || -L $path ]] || return 0
    rm -rf -- "$path"
    printf 'Removed %s\n' "$path"
}

sudo_remove_path() {
    local path="$1"
    sudo test -e "$path" || sudo test -L "$path" || return 0
    sudo rm -rf -- "$path"
    printf 'Removed %s\n' "$path"
}

remove_learner_files() {
    local path seen="|"
    for path in "$HOME/.kube/k3s.yaml" "$LAB_KUBECONFIG"; do
        [[ -n $path ]] || continue
        [[ $seen == *"|$path|"* ]] && continue
        seen="${seen}${path}|"
        remove_path "$path"
    done
    remove_path "$HOME/.runai"
    remove_path "$HOME/.runai-lab-login"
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

delete_k3d_cluster() {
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
    remove_path "$HOME/.config/k3d"
    sudo_remove_path "$state_dir/k3d-entrypoints"
}

# Older versions of this lab ran K3s directly on the host. 03-k3d refuses to
# start while it is still installed.
uninstall_host_k3s() {
    if [[ -x /usr/local/bin/k3s-uninstall.sh ]]; then
        printf 'Uninstalling a leftover host K3s.\n'
        sudo /usr/local/bin/k3s-uninstall.sh
        return 0
    fi
    if [[ -e /usr/local/bin/k3s || -d /etc/rancher/k3s || -e /usr/local/bin/k3s-agent-uninstall.sh ]]; then
        fail 'Host K3s files remain, but /usr/local/bin/k3s-uninstall.sh is missing.'
    fi
}

stop_website() {
    sudo systemctl stop runai-oss-setup.service >/dev/null 2>&1 || true
    sudo systemctl reset-failed runai-oss-setup.service >/dev/null 2>&1 || true
    sudo systemctl stop runai-oss-setup-status.service >/dev/null 2>&1 || true
    sudo systemctl reset-failed runai-oss-setup-status.service >/dev/null 2>&1 || true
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
    remove_path "$LAB_CWD"
}

setup_installed_package() {
    sudo test -f "$state_dir/apt-packages" && sudo grep -qx "$1" "$state_dir/apt-packages"
}

remove_container_images() {
    local images
    command -v docker >/dev/null 2>&1 || return 0
    setup_installed_package docker.io && return 0
    images="$(sudo docker image ls --format '{{.Repository}}:{{.Tag}}' 2>/dev/null \
        | grep -E '^(rancher/k3s|ghcr\.io/k3d-io/[^:]+|nvcr\.io/nvidia/driver):' || true)"
    [[ -n $images ]] || return 0
    printf 'Removing container images pulled by setup.\n'
    # shellcheck disable=SC2086
    sudo docker image rm $images >/dev/null || printf 'WARNING: some images are still in use.\n'
}

restore_docker_runtime() {
    setup_installed_package docker.io && return 0
    if sudo test -f "$state_dir/docker-daemon.json.orig"; then
        sudo install -m 644 "$state_dir/docker-daemon.json.orig" /etc/docker/daemon.json
    elif sudo test -f "$state_dir/docker-daemon.json.absent"; then
        sudo rm -f /etc/docker/daemon.json
    else
        return 0
    fi
    sudo systemctl restart docker
    printf 'Restored the original Docker daemon configuration.\n'
}

restore_nvidia_cdi_refresh() {
    local saved="$state_dir/nvidia-cdi-refresh.service.disabled"
    sudo test -f "$saved" || return 0
    sudo systemctl unmask nvidia-cdi-refresh.path nvidia-cdi-refresh.service >/dev/null 2>&1 || true
    sudo install -m 644 "$saved" /etc/systemd/system/nvidia-cdi-refresh.service
    sudo systemctl daemon-reload
    printf 'Restored NVIDIA CDI refresh units.\n'
}

restore_inotify_limits() {
    local drop_in=/etc/sysctl.d/99-runai-oss-lab-inotify.conf
    local orig="$state_dir/inotify-sysctl.orig"
    sudo test -f "$drop_in" || sudo test -f "$state_dir/inotify-sysctl" || sudo test -f "$orig" || return 0
    sudo_remove_path "$drop_in"
    if sudo test -f "$orig"; then
        sudo sysctl -p "$orig" >/dev/null
        printf 'Restored the original inotify limits.\n'
    fi
}

remove_tools() {
    local tool
    if command -v helm >/dev/null 2>&1; then
        helm repo remove nvidia >/dev/null 2>&1 && printf 'Removed the nvidia Helm repository.\n' || true
    fi
    for tool in kubectl k3d helm yq; do
        sudo_remove_path "/usr/local/bin/$tool"
    done
}

uninstall_nvidia_userspace() {
    if sudo test -f "$state_dir/nvidia-kernel"; then
        printf 'Kept the r615 NVIDIA kernel module that setup installed; --all does not restore the original cloud driver.\n'
        return 0
    fi
    sudo test -f "$state_dir/nvidia-userspace" || return 0
    if command -v nvidia-installer >/dev/null 2>&1; then
        printf 'Uninstalling the NVIDIA userspace that setup installed.\n'
        sudo nvidia-installer --uninstall --silent
    fi
}

purge_apt_packages() {
    local packages=()
    if sudo test -f "$state_dir/apt-packages"; then
        mapfile -t packages < <(sudo sort -u "$state_dir/apt-packages")
    fi
    if (( ${#packages[@]} > 0 )); then
        printf 'Purging packages that setup installed: %s\n' "${packages[*]}"
        sudo env DEBIAN_FRONTEND=noninteractive apt-get purge -y "${packages[@]}"
        sudo env DEBIAN_FRONTEND=noninteractive apt-get autoremove -y
    fi
    if setup_installed_package docker.io; then
        sudo_remove_path /var/lib/docker
        sudo_remove_path /etc/docker
    fi
    if sudo test -f "$state_dir/nodesource-repo"; then
        sudo rm -f /etc/apt/sources.list.d/nodesource.list /etc/apt/sources.list.d/nodesource.sources \
            /etc/apt/keyrings/nodesource.gpg /etc/apt/preferences.d/nodejs /etc/apt/preferences.d/nsolid
        printf 'Removed the NodeSource repository.\n'
        sudo apt-get update >/dev/null
    fi
}

remove_build_and_caches() {
    remove_path "$root/web/node_modules"
    remove_path "$root/web/.next"
    remove_path "$root/scripts/logs"
    remove_path "$HOME/.ansible"
    remove_path "$HOME/.npm"
    remove_path "$HOME/.cache/helm"
    remove_path "$HOME/setup.log"
}

{
    printf 'Teardown started at %s\n' "$(date -Is)"
    stop_website
    delete_k3d_cluster
    uninstall_host_k3s
    remove_learner_files
    remove_shell_blocks
    remove_hosts_entry
    remove_lab_ca
    if [[ $purge_workspace == true ]]; then
        purge_learner_workspace
    else
        printf 'Kept workspace %s\n' "$LAB_CWD"
    fi
    if [[ $remove_all == true ]]; then
        remove_container_images
        restore_docker_runtime
        restore_nvidia_cdi_refresh
        restore_inotify_limits
        remove_tools
        uninstall_nvidia_userspace
        purge_apt_packages
        remove_build_and_caches
        sudo_remove_path "$state_dir"
        printf 'Teardown completed. Everything setup installed has been removed.\n'
    else
        printf 'Teardown completed. Docker, k3d, kubectl, Helm, yq, Node.js, and the setup packages remain installed.\n'
        printf 'Use --all to remove them too.\n'
    fi
    printf 'Run %s/scripts/brev-setup.sh to provision again.\n' "$root"
} 2>&1 | tee -a "$HOME/teardown.log"
