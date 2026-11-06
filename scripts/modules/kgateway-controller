#!/bin/bash
# Install KGateway when the kgateway GatewayClass is not already present.
# Other GatewayClasses do not count: this module only skips when "kgateway"
# itself exists. The Run:ai installer never installs the controller.
#
# KGateway 2.4 supports the Gateway API 1.6 bundle managed by this K3s lab.

set -euo pipefail

MODULE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../lib/common.sh
source "$MODULE_DIR/../lib/common.sh"

GATEWAY_API_VERSION="v1.6.3"
KGATEWAY_VERSION="v2.4.7"
NAMESPACE="kgateway-system"
KGATEWAY_CLASS="kgateway"

show_usage() {
    echo -e "${BLUE}Usage: $0 [OPTIONS]${NC}"
    echo "Install the Gateway API CRDs and KGateway unless GatewayClass ${KGATEWAY_CLASS} already exists."
    echo
    echo "Options:"
    echo "  --namespace NAMESPACE          KGateway namespace (default: kgateway-system)"
    echo "  --gateway-api-version VERSION  Gateway API CRDs (default: v1.6.3)"
    echo "  --kgateway-version VERSION     KGateway chart version (default: v2.4.7)"
    echo "  -h, --help"
    exit "${1:-1}"
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --namespace)            require_value "$1" "${2-}"; NAMESPACE="$2"; shift 2 ;;
        --gateway-api-version)  require_value "$1" "${2-}"; GATEWAY_API_VERSION="$2"; shift 2 ;;
        --kgateway-version)     require_value "$1" "${2-}"; KGATEWAY_VERSION="$2"; shift 2 ;;
        -h|--help)              show_usage 0 ;;
        *)                      fail "Unknown option: $1"; show_usage ;;
    esac
done

# Gateway API 1.6 serves TCPRoute and TLSRoute v1 in the standard channel.
GATEWAY_API_CRDS="https://github.com/kubernetes-sigs/gateway-api/releases/download/${GATEWAY_API_VERSION}/standard-install.yaml"
KGATEWAY_CRDS_CHART="oci://cr.kgateway.dev/kgateway-dev/charts/kgateway-crds"
KGATEWAY_CHART="oci://cr.kgateway.dev/kgateway-dev/charts/kgateway"

log_init
require_cmd kubectl

if kubectl get gatewayclass "$KGATEWAY_CLASS" -o jsonpath='{.status.conditions[?(@.type=="Accepted")].status}' 2>/dev/null | grep -qx True; then
    ok "✅ GatewayClass ${KGATEWAY_CLASS} is already Accepted. Leaving KGateway in place."
    info "Log: ${LOG_FILE}"
    exit 0
fi

require_cmd helm
info "GatewayClass ${KGATEWAY_CLASS} is missing or not Accepted. Installing Gateway API ${GATEWAY_API_VERSION} and KGateway ${KGATEWAY_VERSION}."

# Check every required API version, rather than just the presence of Gateways.
# Preserve compatible CRDs managed by K3s's gateway-api-crd Helm release.
gateway_apis_ready=true
for resource in gatewayclasses gateways httproutes grpcroutes referencegrants tcproutes tlsroutes backendtlspolicies; do
    if ! kubectl get crd "${resource}.gateway.networking.k8s.io" \
        -o jsonpath='{.spec.versions[?(@.name=="v1")].served}' 2>>"$LOG_FILE" | grep -qx true; then
        gateway_apis_ready=false
        break
    fi
done
if [[ "$gateway_apis_ready" == true ]]; then
    ok "✅ Required Gateway API v1 resources are already installed"
else
    info "Installing Gateway API CRDs ${GATEWAY_API_VERSION}"
    if ! log_command "kubectl apply --server-side -f $(printf %q "$GATEWAY_API_CRDS")" "Install Gateway API CRDs"; then
        die "failed to install Gateway API CRDs. If another release manages them, update that release to a compatible bundle. See ${LOG_FILE}"
    fi
fi

info "Installing KGateway CRDs ${KGATEWAY_VERSION} into ${NAMESPACE}"
if ! log_command "helm upgrade -i --create-namespace --namespace $(printf %q "$NAMESPACE") --version $(printf %q "$KGATEWAY_VERSION") kgateway-crds ${KGATEWAY_CRDS_CHART}" "Install KGateway CRDs"; then
    die "failed to install the KGateway CRDs chart. See ${LOG_FILE}"
fi

info "Installing KGateway controller ${KGATEWAY_VERSION}"
if ! log_command "helm upgrade -i --namespace $(printf %q "$NAMESPACE") --version $(printf %q "$KGATEWAY_VERSION") kgateway ${KGATEWAY_CHART} --wait --timeout 180s" "Install KGateway controller"; then
    kubectl get pods -n "$NAMESPACE" -o wide >>"$LOG_FILE" 2>&1 || true
    kubectl logs -n "$NAMESPACE" deployment/kgateway --tail=100 >>"$LOG_FILE" 2>&1 || true
    die "failed to install the KGateway controller. See ${LOG_FILE}"
fi

# The controller creates the class asynchronously after it starts.
if ! kubectl wait --for=create "gatewayclass/${KGATEWAY_CLASS}" --timeout=180s >>"$LOG_FILE" 2>&1; then
    die "GatewayClass ${KGATEWAY_CLASS} was not created. See ${LOG_FILE}"
fi

info "Waiting for GatewayClass ${KGATEWAY_CLASS} to be accepted"
if ! kubectl wait --for=condition=Accepted "gatewayclass/${KGATEWAY_CLASS}" --timeout=180s >>"$LOG_FILE" 2>&1; then
    kubectl get gatewayclass "$KGATEWAY_CLASS" -o yaml >>"$LOG_FILE" 2>&1 || true
    die "GatewayClass ${KGATEWAY_CLASS} was not Accepted. See ${LOG_FILE}"
fi

ok "✅ KGateway is installed (GatewayClass ${KGATEWAY_CLASS})"
info "Log: ${LOG_FILE}"
