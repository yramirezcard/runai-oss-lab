#!/bin/bash
# Install the Helm CLI using the official installer.
# https://helm.sh/docs/intro/install/
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"

VERSION="v4.3.1"

show_usage() {
    cat <<EOF
Usage: $0 [OPTIONS]
Install Helm into /usr/local/bin, available to all users.
The official installer uses sudo for the installation step when needed.

Options:
  --version VERSION    Install a specific v3.x.x or v4.x.x release
                       (default: latest Helm 4)
  -h, --help           Show this help

An existing Helm installation is left in place unless --version is supplied.
This installs the CLI only; it does not change the cluster or kubeconfig.

Examples:
  $0
  $0 --version v4.0.0
  helm version --short
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --version) require_value "$1" "${2-}"; VERSION="$2"; shift 2 ;;
        -h|--help) show_usage; exit 0 ;;
        *) die "Unknown option: $1. Use --help for usage." ;;
    esac
done

if [[ -n "$VERSION" && ! "$VERSION" =~ ^v[34]\.[0-9]+\.[0-9]+([-+][[:alnum:].-]+)?$ ]]; then
    die "--version must be a Helm release such as v4.0.0 or v3.19.0"
fi

if command -v helm >/dev/null 2>&1 && [[ -z "$VERSION" ]]; then
    ok "Helm is already installed: $(helm version --short)"
    exit 0
fi

require_cmd curl bash tar openssl mktemp
if [[ "$EUID" -ne 0 ]]; then
    require_cmd sudo
fi

major=4
[[ "$VERSION" != v3.* ]] || major=3
installer="$(mktemp)"
trap 'rm -f "$installer"' EXIT
info "Downloading the official Helm ${major} installer"
curl --fail --show-error --silent --location --retry 3 \
    --connect-timeout 15 --max-time 120 \
    "https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-${major}" \
    -o "$installer"

install_args=()
[[ -z "$VERSION" ]] || install_args+=(--version "$VERSION")
info "Installing Helm ${VERSION:-from the latest Helm 4 release}"
HELM_INSTALL_DIR=/usr/local/bin BINARY_NAME=helm USE_SUDO=true \
    VERIFY_CHECKSUM=true bash "$installer" "${install_args[@]}"

ok "Helm installed: $(/usr/local/bin/helm version --short)"
