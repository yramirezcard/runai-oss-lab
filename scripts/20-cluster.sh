#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
mkdir -p "$LAB_CWD"
if command -v k3s >/dev/null; then
 [[ -f "$LAB_CWD/.bootstrap-owner" && $(cat "$LAB_CWD/.bootstrap-owner") == "$WORKSHOP_ROOT" ]] || fail 'Existing K3s is not marked as owned by this workshop. Inspect it before provisioning.'
else
 printf '%s\n' "$WORKSHOP_ROOT" > "$LAB_CWD/.bootstrap-owner"
fi
# Configure only a new workshop-owned cluster. Do not silently reconfigure another cluster.
if ! command -v k3s >/dev/null; then
 sudo mkdir -p /etc/rancher/k3s
 [[ ! -e /etc/rancher/k3s/config.yaml ]] || fail 'Existing K3s configuration: review it before proceeding.'
 sudo tee /etc/rancher/k3s/config.yaml >/dev/null <<'CONFIG'
disable:
  - traefik
default-runtime: nvidia
kubelet-arg:
  - max-pods=250
CONFIG
fi
sudo env INSTALL_K3S_VERSION="$INSTALL_K3S_VERSION" bash "$WORKSHOP_ROOT/scripts/k3s-setup.sh" --version "$INSTALL_K3S_VERSION" --timeout 300
actual_k3s=$(k3s --version | awk 'NR==1 {print $3}')
[[ $actual_k3s == "$INSTALL_K3S_VERSION" ]] || fail "Existing K3s $actual_k3s differs from requested $INSTALL_K3S_VERSION; upgrades require review."
if [[ "$LAB_KUBECONFIG" != "$HOME/.kube/k3s.yaml" ]]; then
 mkdir -p "$(dirname "$LAB_KUBECONFIG")"
 if [[ -e "$LAB_KUBECONFIG" ]]; then
  cmp -s "$HOME/.kube/k3s.yaml" "$LAB_KUBECONFIG" || fail 'Custom LAB_KUBECONFIG already contains different credentials; inspect it before continuing.'
 else
  install -m 600 "$HOME/.kube/k3s.yaml" "$LAB_KUBECONFIG"
 fi
fi
[[ $(kubectl get nodes -l '!type' -o name | wc -l) -eq 1 ]] || fail 'Expected exactly one real node; inspect this cluster before proceeding.'
kubectl label nodes -l '!type' workshop.runai.dev/compute=real node-role.kubernetes.io/runai-system=true svccontroller.k3s.cattle.io/enablelb=true --overwrite
# containerd 2 NRI plugin must be enabled for the fractioning agent.
sudo mkdir -p /var/lib/rancher/k3s/agent/etc/containerd
nri=/var/lib/rancher/k3s/agent/etc/containerd/config-v3.toml.tmpl
if ! sudo test -e "$nri"; then
 sudo tee "$nri" >/dev/null <<'TOML'
{{ template "base" . }}
[plugins.'io.containerd.nri.v1.nri']
  disable = false
  socket_path = '/var/run/nri/nri.sock'
TOML
 sudo systemctl restart k3s
 for attempt in {1..60}; do
  if kubectl --request-timeout=3s get --raw=/readyz >/dev/null 2>&1; then break; fi
  [[ $attempt -lt 60 ]] || fail 'API did not recover after enabling NRI.'
  sleep 2
 done
 kubectl wait --for=condition=Ready nodes -l workshop.runai.dev/compute=real --timeout=180s
else
 sudo grep -q 'disable = false' "$nri" || fail 'Existing containerd template does not explicitly enable NRI; inspect it.'
fi
mkdir -p "$LAB_CWD"
# Preserve the learner's config and certificates on setup reruns.
[[ -e "$LAB_CWD/config.yaml" ]] || python3 "$WORKSHOP_ROOT/scripts/render-config.py" "$LAB_CWD/config.yaml"
cp -Rn "$WORKSHOP_ROOT/scripts/labs" "$LAB_CWD/"
cp -Rn "$WORKSHOP_ROOT/manifests" "$LAB_CWD/"
cp -Rn "$WORKSHOP_ROOT/kwok" "$LAB_CWD/"
printf '%s\n' "$WORKSHOP_ROOT" > "$LAB_CWD/.workshop-repo"
cd "$LAB_CWD"
bash "$WORKSHOP_ROOT/scripts/networking.sh" --certificates --kgateway-controller --gateway --domain "$RUNAI_DOMAIN" --gateway-api-version "$GATEWAY_API_VERSION" --kgateway-version "$KGATEWAY_VERSION"
bash "$WORKSHOP_ROOT/scripts/in-cluster-dns.sh" --domain "$RUNAI_DOMAIN"
# K3s ServiceLB gives the Gateway's LoadBalancer service a durable host 443 listener.
# Verify the full TLS route, not just the existence of a Kubernetes Service.
curl --fail --silent --show-error --cacert ca.crt --resolve "$RUNAI_DOMAIN:443:127.0.0.1" "https://$RUNAI_DOMAIN/" -o /dev/null || {
 # Before Run:ai installation, an unmatched HTTP route is expected to return 404.
 code=$(curl --silent --show-error --cacert ca.crt --resolve "$RUNAI_DOMAIN:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$RUNAI_DOMAIN/")
 [[ $code == 404 ]] || fail "Gateway host 443 TLS check failed ($code). Inspect ServiceLB and gateway pods."
}
bash "$WORKSHOP_ROOT/scripts/prepare-installer.sh"
