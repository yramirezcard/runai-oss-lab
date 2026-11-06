#!/bin/bash
# Install a single-node K3s cluster on the current Linux host.
# Uses the official installer: https://docs.k3s.io/quick-start
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"

VERSION="${INSTALL_K3S_VERSION:-v1.37.2+k3s1}"
TIMEOUT=3000
TLS_SANS=()

show_usage() {
    cat <<EOF
Usage: $0 [OPTIONS]
Install K3s on this host as a server that also runs workloads.
Run as root (for example, sudo $0).

Options:
  --version VERSION    Pin a K3s release (default: official stable channel)
  --tls-san HOST       Add an API certificate hostname or IP; repeatable
  --timeout SECONDS    Readiness timeout per stage (default: 300)
  -h, --help           Show this help

Traefik is disabled so scripts/networking can install KGateway.
The default K3s CNI, storage provisioner, and ServiceLB stay enabled.
Existing K3s installations are checked, without reinstalling or upgrading.
The original kubeconfig stays root-readable at /etc/rancher/k3s/k3s.yaml.
A private copy is written to ubuntu's ~/.kube/k3s.yaml and KUBECONFIG
is configured for new Bash shells. Rerun this script to refresh the copy.

Examples:
  sudo $0
  sudo $0 --version v1.34.1+k3s1 --tls-san api.example.com
  kubectl get nodes                 # In a new shell as ubuntu after setup
  ./scripts/networking --kgateway-controller
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --version) require_value "$1" "${2-}"; VERSION="$2"; shift 2 ;;
        --tls-san) require_value "$1" "${2-}"; TLS_SANS+=("$2"); shift 2 ;;
        --timeout) require_value "$1" "${2-}"; TIMEOUT="$2"; shift 2 ;;
        -h|--help) show_usage; exit 0 ;;
        *) die "Unknown option: $1. Use --help for usage." ;;
    esac
done

[[ "$TIMEOUT" =~ ^[1-9][0-9]{0,4}$ ]] || die "--timeout must be a positive integer of at most five digits"
[[ "$(uname -s)" == Linux ]] || die "K3s requires Linux"
[[ "$EUID" -eq 0 ]] || die "Run this script as root: sudo $0"

require_cmd getent id install
ubuntu_entry="$(getent passwd ubuntu)" || die "The ubuntu user does not exist"
IFS=: read -r _ _ ubuntu_uid ubuntu_gid _ ubuntu_home _ <<<"$ubuntu_entry"
[[ -d "$ubuntu_home" ]] || die "Ubuntu home directory does not exist: $ubuntu_home"

# A server must not accidentally become an agent because of inherited settings.
[[ -z "${K3S_URL:-}" ]] || die "Unset K3S_URL; this script installs a server, not an agent"
[[ ! -f /etc/systemd/system/k3s-agent.service && ! -f /etc/init.d/k3s-agent ]] \
    || die "This host already has a K3s agent installation"

if command -v k3s >/dev/null 2>&1; then
    warn "K3s is already installed; installation options will not be applied. Checking readiness."
else
    require_cmd curl sh mktemp
    installer="$(mktemp)"
    trap 'rm -f "$installer"' EXIT
    info "Downloading the official K3s installer"
    curl --fail --show-error --silent --location --retry 3 \
        --connect-timeout 15 --max-time 120 https://get.k3s.io -o "$installer"

    install_args=(server --disable traefik --write-kubeconfig-mode 600)
    for san in "${TLS_SANS[@]}"; do
        install_args+=(--tls-san "$san")
    done
    info "Installing K3s ${VERSION:-from the stable channel}"
    # Explicit arguments keep the service role and lab defaults predictable.
    INSTALL_K3S_VERSION="$VERSION" INSTALL_K3S_CHANNEL=stable \
        INSTALL_K3S_EXEC='' sh "$installer" "${install_args[@]}"
fi

require_cmd k3s
info "Waiting for the Kubernetes API (up to ${TIMEOUT}s)"
deadline=$((SECONDS + TIMEOUT))
until k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml \
    --request-timeout=5s get --raw=/readyz >/dev/null 2>&1; do
    (( SECONDS < deadline )) || die "API readiness timed out. Check: journalctl -u k3s"
    sleep 2
done

info "Waiting for cluster nodes to become Ready (up to ${TIMEOUT}s)"
k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml \
    wait --for=condition=Ready nodes --all --timeout="${TIMEOUT}s"
k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml get nodes -o wide

info "Configuring Kubernetes access for ubuntu"
install -d -m 700 -o "$ubuntu_uid" -g "$ubuntu_gid" "$ubuntu_home/.kube"
# Keep other kubeconfig files intact. This copy grants cluster-admin access.
install -m 600 -o "$ubuntu_uid" -g "$ubuntu_gid" \
    /etc/rancher/k3s/k3s.yaml "$ubuntu_home/.kube/k3s.yaml"

# .bashrc covers interactive shells; login shells read the first available
# .bash_profile, .bash_login, or .profile. Update existing overrides as well.
startup_files=("$ubuntu_home/.bashrc" "$ubuntu_home/.profile")
for filename in .bash_profile .bash_login; do
    [[ ! -f "$ubuntu_home/$filename" ]] || startup_files+=("$ubuntu_home/$filename")
done
export_line='export KUBECONFIG="$HOME/.kube/k3s.yaml"'
for startup_file in "${startup_files[@]}"; do
    if [[ ! -e "$startup_file" ]]; then
        install -m 644 -o "$ubuntu_uid" -g "$ubuntu_gid" /dev/null "$startup_file"
    fi
    if ! grep -Fqx "$export_line" "$startup_file"; then
        printf '\n# Kubernetes access configured by k3s-setup.sh\n%s\n' "$export_line" >>"$startup_file"
    fi
done

ok "K3s is ready. Kubeconfig: /etc/rancher/k3s/k3s.yaml"
info 'Ubuntu: open a new shell, or run: export KUBECONFIG="$HOME/.kube/k3s.yaml"'
