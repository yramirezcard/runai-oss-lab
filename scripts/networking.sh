#!/bin/bash
# Prepare networking prerequisites the Run:ai installer does not install.
# Each module is opt-in. Values are flags here and are passed through to the
# module; nothing is read from config.yaml.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$ROOT/lib/common.sh"

RUN_CERTIFICATES=false
RUN_GATEWAY_CONTROLLER=false
RUN_GATEWAY=false
FORCE=false

DOMAIN="runai.brev.cloud"
CLUSTER_DOMAIN=""
WILDCARD=""
WILDCARD_SET=false
INFERENCE_DOMAIN=""

# Certificate files are written in the directory the script is run from.
RUN_DIR="$(pwd -P)"
CA_CERT="${RUN_DIR}/ca.crt"
CA_KEY="${RUN_DIR}/ca.key"
CP_CERT="${RUN_DIR}/cp-cert.pem"
CP_KEY="${RUN_DIR}/cp-key.pem"
CLUSTER_CERT="${RUN_DIR}/cluster-cert.pem"
CLUSTER_KEY="${RUN_DIR}/cluster-key.pem"
INFERENCE_CERT="${RUN_DIR}/inference-cert.pem"
INFERENCE_KEY="${RUN_DIR}/inference-key.pem"

GATEWAY_NAME="runai-gateway"
GATEWAY_NAMESPACE="runai"
GATEWAY_CLASS=""
GATEWAY_API_VERSION=""
KGATEWAY_VERSION=""

show_usage() {
    echo -e "${BLUE}Usage: $0 [MODULES] [OPTIONS]${NC}"
    echo "Prepare networking prerequisites that runai-installer does not install."
    echo "No module runs unless it is named."
    echo
    echo "Modules:"
    echo "  --certificates         Issue the local CA and leaf certificates"
    echo "  --kgateway-controller  Install KGateway unless the kgateway class exists"
    echo "  --gateway              Create the Gateway and its TLS secrets"
    echo
    echo "Certificate options (passed to modules/certificates):"
    echo "  --domain FQDN                 Control-plane name (default: runai.brev.cloud)"
    echo "  --cluster-domain FQDN         Cluster name (default: --domain)"
    echo "  --wildcard FQDN               Extra cluster SAN and Gateway listener"
    echo "                                (default: *.<domain>)"
    echo "  --inference-domain FQDN       Optional distinct inference hostname"
    echo "  --ca-cert PATH                (default: <current directory>/ca.crt)"
    echo "  --ca-key PATH                 (default: <current directory>/ca.key)"
    echo "  --cp-cert PATH                (default: <current directory>/cp-cert.pem)"
    echo "  --cp-key PATH                 (default: <current directory>/cp-key.pem)"
    echo "  --cluster-cert PATH           (default: <current directory>/cluster-cert.pem)"
    echo "  --cluster-key PATH            (default: <current directory>/cluster-key.pem)"
    echo "  --inference-cert PATH         (default: <current directory>/inference-cert.pem)"
    echo "  --inference-key PATH          (default: <current directory>/inference-key.pem)"
    echo "  --force                       Replace certificates that already match"
    echo
    echo "Gateway options (passed to modules/gateway and modules/kgateway-controller):"
    echo "  --gateway-name NAME           (default: runai-gateway)"
    echo "  --gateway-namespace NAMESPACE (default: runai)"
    echo "  --gateway-class NAME          GatewayClass (default: discover)"
    echo "  --gateway-api-version VER     Forwarded to the controller module"
    echo "  --kgateway-version VER        Forwarded to the controller module"
    echo
    echo "  -h, --help"
    echo
    echo "Examples:"
    echo "  $0 --certificates"
    echo "  $0 --certificates --kgateway-controller --gateway"
    echo "  $0 --gateway --gateway-name runai-gateway --gateway-namespace runai"
    exit "${1:-1}"
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --certificates)         RUN_CERTIFICATES=true; shift ;;
        --kgateway-controller)  RUN_GATEWAY_CONTROLLER=true; shift ;;
        --gateway)              RUN_GATEWAY=true; shift ;;
        --force)                FORCE=true; shift ;;
        --domain)               require_value "$1" "${2-}"; DOMAIN="$2"; shift 2 ;;
        --cluster-domain)       require_value "$1" "${2-}"; CLUSTER_DOMAIN="$2"; shift 2 ;;
        --wildcard)             require_value "$1" "${2-}"; WILDCARD="$2"; WILDCARD_SET=true; shift 2 ;;
        --inference-domain)     require_value "$1" "${2-}"; INFERENCE_DOMAIN="$2"; shift 2 ;;
        --ca-cert)              require_value "$1" "${2-}"; CA_CERT="$2"; shift 2 ;;
        --ca-key)               require_value "$1" "${2-}"; CA_KEY="$2"; shift 2 ;;
        --cp-cert)              require_value "$1" "${2-}"; CP_CERT="$2"; shift 2 ;;
        --cp-key)               require_value "$1" "${2-}"; CP_KEY="$2"; shift 2 ;;
        --cluster-cert)         require_value "$1" "${2-}"; CLUSTER_CERT="$2"; shift 2 ;;
        --cluster-key)          require_value "$1" "${2-}"; CLUSTER_KEY="$2"; shift 2 ;;
        --inference-cert)       require_value "$1" "${2-}"; INFERENCE_CERT="$2"; shift 2 ;;
        --inference-key)        require_value "$1" "${2-}"; INFERENCE_KEY="$2"; shift 2 ;;
        --gateway-name)         require_value "$1" "${2-}"; GATEWAY_NAME="$2"; shift 2 ;;
        --gateway-namespace)    require_value "$1" "${2-}"; GATEWAY_NAMESPACE="$2"; shift 2 ;;
        --gateway-class)        require_value "$1" "${2-}"; GATEWAY_CLASS="$2"; shift 2 ;;
        --gateway-api-version)  require_value "$1" "${2-}"; GATEWAY_API_VERSION="$2"; shift 2 ;;
        --kgateway-version)     require_value "$1" "${2-}"; KGATEWAY_VERSION="$2"; shift 2 ;;
        -h|--help)              show_usage 0 ;;
        *)                      fail "Unknown option: $1"; show_usage ;;
    esac
done

if [[ "$RUN_CERTIFICATES" != true && "$RUN_GATEWAY_CONTROLLER" != true && "$RUN_GATEWAY" != true ]]; then
    fail "Select at least one module: --certificates, --kgateway-controller, --gateway"
    show_usage
fi

[[ -n "$CLUSTER_DOMAIN" ]] || CLUSTER_DOMAIN="$DOMAIN"
if [[ "$WILDCARD_SET" != true ]]; then
    WILDCARD="*.${DOMAIN}"
fi

log_init "$ROOT/logs"

echo -e "${BLUE}Run:ai networking prerequisites${NC}"
echo "  directory:         $RUN_DIR"
echo "  domain:            $DOMAIN"
echo "  cluster domain:    $CLUSTER_DOMAIN"
echo "  wildcard:          ${WILDCARD:-<none>}"
echo "  inference:         ${INFERENCE_DOMAIN:-<none>}"
echo "  gateway:           ${GATEWAY_NAMESPACE}/${GATEWAY_NAME}"
echo "  log:               $LOG_FILE"
echo

run_module() {
    local module="$1"
    shift
    info "── ${module} ──"
    if ! bash "$ROOT/modules/$module.sh" "$@"; then
        die "${module} failed. See ${LOG_FILE}"
    fi
    echo
}

if [[ "$RUN_CERTIFICATES" == true ]]; then
    cert_args=(
        --ca-cert "$CA_CERT" --ca-key "$CA_KEY"
        --cp-domain "$DOMAIN" --cp-cert "$CP_CERT" --cp-key "$CP_KEY"
        --cluster-domain "$CLUSTER_DOMAIN" --cluster-cert "$CLUSTER_CERT" --cluster-key "$CLUSTER_KEY"
    )
    [[ -n "$WILDCARD" ]] && cert_args+=(--cluster-san "$WILDCARD")
    if [[ -n "$INFERENCE_DOMAIN" ]]; then
        cert_args+=(
            --inference-domain "$INFERENCE_DOMAIN"
            --inference-cert "$INFERENCE_CERT"
            --inference-key "$INFERENCE_KEY"
        )
    fi
    [[ "$FORCE" == true ]] && cert_args+=(--force)
    run_module certificates "${cert_args[@]}"
fi

if [[ "$RUN_GATEWAY_CONTROLLER" == true ]]; then
    # KGateway itself stays in kgateway-system. --gateway-namespace is the
    # namespace of the Gateway resource, which is separate.
    controller_args=()
    [[ -n "$GATEWAY_API_VERSION" ]] && controller_args+=(--gateway-api-version "$GATEWAY_API_VERSION")
    [[ -n "$KGATEWAY_VERSION" ]] && controller_args+=(--kgateway-version "$KGATEWAY_VERSION")
    run_module kgateway-controller "${controller_args[@]}"
fi

if [[ "$RUN_GATEWAY" == true ]]; then
    gateway_args=(
        --name "$GATEWAY_NAME" --namespace "$GATEWAY_NAMESPACE"
        --domain "$CLUSTER_DOMAIN" --cert "$CLUSTER_CERT" --key "$CLUSTER_KEY"
    )
    [[ -n "$GATEWAY_CLASS" ]] && gateway_args+=(--class "$GATEWAY_CLASS")
    if [[ -n "$WILDCARD" ]]; then
        gateway_args+=(--wildcard "$WILDCARD" --wildcard-cert "$CLUSTER_CERT" --wildcard-key "$CLUSTER_KEY")
    fi
    if [[ -n "$INFERENCE_DOMAIN" ]]; then
        gateway_args+=(
            --inference-domain "$INFERENCE_DOMAIN"
            --inference-cert "$INFERENCE_CERT"
            --inference-key "$INFERENCE_KEY"
        )
    fi
    run_module gateway "${gateway_args[@]}"
fi

ok "Selected networking modules finished."
info "Log: ${LOG_FILE}"
