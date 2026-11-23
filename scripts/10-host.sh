#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y curl ca-certificates git jq openssl dnsutils python3-yaml build-essential python3
if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') != "$NODE_MAJOR" ]]; then
 curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" -o /tmp/runai-nodesource.sh
 sudo -E bash /tmp/runai-nodesource.sh
 sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi
if ! command -v helm >/dev/null || [[ $(helm version --template '{{.Version}}' | cut -d+ -f1) != "$HELM_VERSION" ]]; then
 work=$(mktemp -d)
 curl -fsSL "https://get.helm.sh/helm-${HELM_VERSION}-linux-amd64.tar.gz" -o "$work/helm.tar.gz"
 curl -fsSL "https://get.helm.sh/helm-${HELM_VERSION}-linux-amd64.tar.gz.sha256sum" -o "$work/helm.sha256"
 (cd "$work"; printf "%s  helm.tar.gz\n" "$(awk '{print $1}' helm.sha256)" | sha256sum -c -; tar xzf helm.tar.gz)
 sudo install "$work/linux-amd64/helm" /usr/local/bin/helm
 rm -rf "$work"
fi
