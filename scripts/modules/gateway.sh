#!/bin/bash
# Create the Gateway the Run:ai installer attaches HTTPRoutes to.
# TLS secrets are created in the Gateway namespace. Listeners are opt-in:
# the domain listener is required, and wildcard / inference listeners are
# added only when those flags are set.

set -euo pipefail

MODULE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../lib/common.sh
source "$MODULE_DIR/../lib/common.sh"

NAME=""
NAMESPACE=""
CLASS=""
DOMAIN=""
CERT=""
KEY=""
WILDCARD=""
WILDCARD_CERT=""
WILDCARD_KEY=""
INFERENCE_DOMAIN=""
INFERENCE_CERT=""
INFERENCE_KEY=""

DOMAIN_SECRET="runai-cluster-domain-tls-secret"
WILDCARD_SECRET="runai-cluster-domain-star-tls-secret"
INFERENCE_SECRET="runai-cluster-inference-tls-secret"

show_usage() {
    echo -e "${BLUE}Usage: $0 [OPTIONS]${NC}"
    echo "Create a Gateway and the TLS secrets its listeners reference."
    echo
    echo "Options:"
    echo "  --name NAME                  Gateway name"
    echo "  --namespace NAMESPACE        Gateway namespace"
    echo "  --class NAME                 GatewayClass (default: discover one)"
    echo "  --domain FQDN                Hostname of the required HTTPS listener"
    echo "  --cert PATH                  Certificate for that listener"
    echo "  --key PATH                   Private key for that listener"
    echo "  --wildcard FQDN              Optional wildcard listener, with the two flags below"
    echo "  --wildcard-cert PATH"
    echo "  --wildcard-key PATH"
    echo "  --inference-domain FQDN      Optional inference listener, with the two flags below"
    echo "  --inference-cert PATH"
    echo "  --inference-key PATH"
    echo "  -h, --help"
    exit "${1:-1}"
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --name)              require_value "$1" "${2-}"; NAME="$2"; shift 2 ;;
        --namespace)         require_value "$1" "${2-}"; NAMESPACE="$2"; shift 2 ;;
        --class)             require_value "$1" "${2-}"; CLASS="$2"; shift 2 ;;
        --domain)            require_value "$1" "${2-}"; DOMAIN="$2"; shift 2 ;;
        --cert)              require_value "$1" "${2-}"; CERT="$2"; shift 2 ;;
        --key)               require_value "$1" "${2-}"; KEY="$2"; shift 2 ;;
        --wildcard)          require_value "$1" "${2-}"; WILDCARD="$2"; shift 2 ;;
        --wildcard-cert)     require_value "$1" "${2-}"; WILDCARD_CERT="$2"; shift 2 ;;
        --wildcard-key)      require_value "$1" "${2-}"; WILDCARD_KEY="$2"; shift 2 ;;
        --inference-domain)  require_value "$1" "${2-}"; INFERENCE_DOMAIN="$2"; shift 2 ;;
        --inference-cert)    require_value "$1" "${2-}"; INFERENCE_CERT="$2"; shift 2 ;;
        --inference-key)     require_value "$1" "${2-}"; INFERENCE_KEY="$2"; shift 2 ;;
        -h|--help)           show_usage 0 ;;
        *)                   fail "Unknown option: $1"; show_usage ;;
    esac
done

missing=()
[[ -n "$NAME" ]]      || missing+=(--name)
[[ -n "$NAMESPACE" ]] || missing+=(--namespace)
[[ -n "$DOMAIN" ]]    || missing+=(--domain)
[[ -n "$CERT" ]]      || missing+=(--cert)
[[ -n "$KEY" ]]       || missing+=(--key)
if [[ ${#missing[@]} -gt 0 ]]; then
    fail "Missing required options: ${missing[*]}"
    show_usage
fi
if [[ -n "$WILDCARD" || -n "$WILDCARD_CERT" || -n "$WILDCARD_KEY" ]]; then
    if [[ -z "$WILDCARD" || -z "$WILDCARD_CERT" || -z "$WILDCARD_KEY" ]]; then
        die "--wildcard, --wildcard-cert, and --wildcard-key must be set together"
    fi
fi
if [[ -n "$INFERENCE_DOMAIN" || -n "$INFERENCE_CERT" || -n "$INFERENCE_KEY" ]]; then
    if [[ -z "$INFERENCE_DOMAIN" || -z "$INFERENCE_CERT" || -z "$INFERENCE_KEY" ]]; then
        die "--inference-domain, --inference-cert, and --inference-key must be set together"
    fi
fi

log_init
require_cmd kubectl
[[ -f "$CERT" && -f "$KEY" ]] || die "certificate or key not found (${CERT})"

select_gateway_class() {
    if [[ -n "$CLASS" ]]; then
        echo "$CLASS"
        return 0
    fi
    local classes
    classes="$(kubectl get gatewayclass -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' 2>/dev/null || true)"
    [[ -n "$classes" ]] || die "no GatewayClass found. Run modules/kgateway-controller first, or pass --class."
    if grep -qx "kgateway" <<<"$classes"; then
        echo "kgateway"
        return 0
    fi
    head -n 1 <<<"$classes"
}

apply_tls_secret() {
    local secret="$1"
    local cert="$2"
    local key="$3"
    [[ -f "$cert" && -f "$key" ]] || die "TLS material for secret ${secret} is missing (${cert})"
    info "Applying TLS secret ${NAMESPACE}/${secret}"
    if ! log_command "kubectl create secret tls $(printf %q "$secret") --namespace $(printf %q "$NAMESPACE") --cert $(printf %q "$cert") --key $(printf %q "$key") --dry-run=client -o yaml | kubectl apply -f -" "Apply TLS secret ${secret}"; then
        die "failed to apply TLS secret ${secret}"
    fi
}

listener_block() {
    local listener_name="$1"
    local hostname="$2"
    local secret="$3"
    cat <<EOF
  - name: ${listener_name}
    protocol: HTTPS
    port: 443
    hostname: "${hostname}"
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        name: ${secret}
    allowedRoutes:
      namespaces:
        from: All
EOF
}

CLASS="$(select_gateway_class)"
info "Using GatewayClass ${CLASS} for ${NAMESPACE}/${NAME}"

if ! kubectl get namespace "$NAMESPACE" >/dev/null 2>&1; then
    info "Creating namespace ${NAMESPACE}"
    if ! log_command "kubectl create namespace $(printf %q "$NAMESPACE")" "Create gateway namespace"; then
        die "failed to create namespace ${NAMESPACE}"
    fi
fi

apply_tls_secret "$DOMAIN_SECRET" "$CERT" "$KEY"
listeners="$(listener_block https-cluster-domain "$DOMAIN" "$DOMAIN_SECRET")"

if [[ -n "$WILDCARD" ]]; then
    apply_tls_secret "$WILDCARD_SECRET" "$WILDCARD_CERT" "$WILDCARD_KEY"
    listeners+=$'\n'"$(listener_block https-workloads "$WILDCARD" "$WILDCARD_SECRET")"
fi

if [[ -n "$INFERENCE_DOMAIN" ]]; then
    if [[ -n "$WILDCARD" && "$INFERENCE_DOMAIN" == "$WILDCARD" ]]; then
        warn "⚠️ Inference hostname ${INFERENCE_DOMAIN} matches the wildcard listener. One listener covers both."
    else
        apply_tls_secret "$INFERENCE_SECRET" "$INFERENCE_CERT" "$INFERENCE_KEY"
        listeners+=$'\n'"$(listener_block https-inference "$INFERENCE_DOMAIN" "$INFERENCE_SECRET")"
    fi
fi

manifest="$(mktemp)"
cat >"$manifest" <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: ${NAME}
  namespace: ${NAMESPACE}
spec:
  gatewayClassName: ${CLASS}
  listeners:
${listeners}
EOF

info "Applying Gateway ${NAMESPACE}/${NAME}"
cp "$manifest" "$(dirname "$LOG_FILE")/gateway-${NAME}.yaml"
if ! log_command "kubectl apply -f $(printf %q "$manifest")" "Apply Gateway ${NAME}"; then
    rm -f "$manifest"
    die "failed to apply the Gateway. Manifest kept at $(dirname "$LOG_FILE")/gateway-${NAME}.yaml"
fi
rm -f "$manifest"

info "Waiting for the Gateway to be programmed"
if ! kubectl wait --for=condition=Programmed "gateway/${NAME}" -n "$NAMESPACE" --timeout=180s >>"$LOG_FILE" 2>&1; then
    kubectl get gateway "$NAME" -n "$NAMESPACE" -o yaml >>"$LOG_FILE" 2>&1 || true
    die "Gateway ${NAMESPACE}/${NAME} is not Programmed. See ${LOG_FILE}"
fi

address="$(kubectl get gateway "$NAME" -n "$NAMESPACE" -o jsonpath='{.status.addresses[0].value}' 2>/dev/null || true)"
ok "✅ Gateway ${NAMESPACE}/${NAME} is programmed"
if [[ -n "$address" ]]; then
    info "Address: ${address}"
    info "Point ${DOMAIN} at that address before sending traffic."
else
    warn "⚠️ The Gateway has no address yet. Check that a load balancer can assign one."
fi
info "Log: ${LOG_FILE}"
