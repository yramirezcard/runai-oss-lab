#!/bin/bash
# Issue the self-signed certificates the Run:ai installer expects on disk.
# The installer does not generate them when a Gateway terminates TLS.
# Every name and path is a flag; this script does not read config.yaml.

set -euo pipefail

MODULE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../lib/common.sh
source "$MODULE_DIR/../lib/common.sh"

CA_CERT=""
CA_KEY=""
CP_DOMAIN=""
CP_CERT=""
CP_KEY=""
CLUSTER_DOMAIN=""
CLUSTER_CERT=""
CLUSTER_KEY=""
CLUSTER_SANS=()
INFERENCE_DOMAIN=""
INFERENCE_CERT=""
INFERENCE_KEY=""
FORCE=false

show_usage() {
    echo -e "${BLUE}Usage: $0 [OPTIONS]${NC}"
    echo "Issue a local CA and the leaf certificates passed in."
    echo
    echo "Options:"
    echo "  --ca-cert PATH            Local CA certificate to write or reuse"
    echo "  --ca-key PATH             Local CA private key"
    echo "  --cp-domain FQDN          Control-plane name on the certificate"
    echo "  --cp-cert PATH            Control-plane certificate"
    echo "  --cp-key PATH             Control-plane private key"
    echo "  --cluster-domain FQDN     Cluster name on the certificate"
    echo "  --cluster-cert PATH       Cluster certificate"
    echo "  --cluster-key PATH        Cluster private key"
    echo "  --cluster-san DNS         Extra SAN on the cluster certificate (repeatable)"
    echo "  --inference-domain FQDN   Optional inference wildcard, with the two flags below"
    echo "  --inference-cert PATH"
    echo "  --inference-key PATH"
    echo "  --force                   Replace certificates even when they already match"
    echo "  -h, --help"
    exit "${1:-1}"
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --ca-cert)          require_value "$1" "${2-}"; CA_CERT="$2"; shift 2 ;;
        --ca-key)           require_value "$1" "${2-}"; CA_KEY="$2"; shift 2 ;;
        --cp-domain)        require_value "$1" "${2-}"; CP_DOMAIN="$2"; shift 2 ;;
        --cp-cert)          require_value "$1" "${2-}"; CP_CERT="$2"; shift 2 ;;
        --cp-key)           require_value "$1" "${2-}"; CP_KEY="$2"; shift 2 ;;
        --cluster-domain)   require_value "$1" "${2-}"; CLUSTER_DOMAIN="$2"; shift 2 ;;
        --cluster-cert)     require_value "$1" "${2-}"; CLUSTER_CERT="$2"; shift 2 ;;
        --cluster-key)      require_value "$1" "${2-}"; CLUSTER_KEY="$2"; shift 2 ;;
        --cluster-san)      require_value "$1" "${2-}"; CLUSTER_SANS+=("$2"); shift 2 ;;
        --inference-domain) require_value "$1" "${2-}"; INFERENCE_DOMAIN="$2"; shift 2 ;;
        --inference-cert)   require_value "$1" "${2-}"; INFERENCE_CERT="$2"; shift 2 ;;
        --inference-key)    require_value "$1" "${2-}"; INFERENCE_KEY="$2"; shift 2 ;;
        --force)            FORCE=true; shift ;;
        -h|--help)          show_usage 0 ;;
        *)                  fail "Unknown option: $1"; show_usage ;;
    esac
done

missing=()
[[ -n "$CA_CERT" ]]        || missing+=(--ca-cert)
[[ -n "$CA_KEY" ]]         || missing+=(--ca-key)
[[ -n "$CP_DOMAIN" ]]      || missing+=(--cp-domain)
[[ -n "$CP_CERT" ]]        || missing+=(--cp-cert)
[[ -n "$CP_KEY" ]]         || missing+=(--cp-key)
[[ -n "$CLUSTER_DOMAIN" ]] || missing+=(--cluster-domain)
[[ -n "$CLUSTER_CERT" ]]   || missing+=(--cluster-cert)
[[ -n "$CLUSTER_KEY" ]]    || missing+=(--cluster-key)
if [[ ${#missing[@]} -gt 0 ]]; then
    fail "Missing required options: ${missing[*]}"
    show_usage
fi
if [[ -n "$INFERENCE_DOMAIN" || -n "$INFERENCE_CERT" || -n "$INFERENCE_KEY" ]]; then
    if [[ -z "$INFERENCE_DOMAIN" || -z "$INFERENCE_CERT" || -z "$INFERENCE_KEY" ]]; then
        die "--inference-domain, --inference-cert, and --inference-key must be set together"
    fi
fi

log_init
require_cmd openssl

info "Issuing certificates"
info "  control plane: ${CP_CERT} (${CP_DOMAIN})"
info "  cluster:       ${CLUSTER_CERT} (${CLUSTER_DOMAIN})"

cert_is_current() {
    local cert="$1"
    local key="$2"
    shift 2

    [[ "$FORCE" == true ]] && return 1
    [[ -f "$cert" && -f "$key" ]] || return 1
    openssl x509 -in "$cert" -noout -checkend 0 >/dev/null 2>&1 || return 1

    local cert_pub key_pub sans san
    cert_pub="$(openssl x509 -in "$cert" -noout -pubkey 2>/dev/null || true)"
    key_pub="$(openssl pkey -in "$key" -pubout 2>/dev/null || true)"
    [[ -n "$cert_pub" && "$cert_pub" == "$key_pub" ]] || return 1

    sans="$(openssl x509 -in "$cert" -noout -ext subjectAltName 2>/dev/null || true)"
    for san in "$@"; do
        grep -F -q "DNS:${san}" <<<"$sans" || return 1
    done
    return 0
}

ensure_ca() {
    if [[ "$FORCE" != true && -f "$CA_CERT" && -f "$CA_KEY" ]]; then
        if openssl x509 -in "$CA_CERT" -noout -checkend 0 >/dev/null 2>&1; then
            ok "✅ Reusing local CA ${CA_CERT}"
            return 0
        fi
    fi

    info "Generating local CA ${CA_CERT}"
    mkdir -p "$(dirname "$CA_CERT")"
    if ! log_command "openssl genrsa -out $(printf %q "$CA_KEY") 4096" "Generate local CA key"; then
        die "failed to generate the local CA key"
    fi
    if ! log_command "openssl req -x509 -new -nodes -key $(printf %q "$CA_KEY") -sha256 -days 825 -out $(printf %q "$CA_CERT") -subj /CN=runai-lab-local-ca" "Generate local CA certificate"; then
        die "failed to generate the local CA certificate"
    fi
    chmod 600 "$CA_KEY"
    ok "✅ Local CA written to ${CA_CERT}"
}

issue_leaf() {
    local cert="$1"
    local key="$2"
    local cn="$3"
    shift 3
    local -a sans=("$@")

    if cert_is_current "$cert" "$key" "${sans[@]}"; then
        ok "✅ Certificate already matches, leaving ${cert}"
        return 0
    fi

    local work san_csv san ext
    work="$(mktemp -d)"
    ext="${work}/san.cnf"
    san_csv=""
    for san in "${sans[@]}"; do
        [[ -n "$san_csv" ]] && san_csv+=","
        san_csv+="DNS:${san}"
    done
    cat >"$ext" <<EOF
subjectAltName = ${san_csv}
extendedKeyUsage = serverAuth
keyUsage = digitalSignature, keyEncipherment
basicConstraints = CA:FALSE
EOF

    info "Issuing ${cert} for ${san_csv}"
    mkdir -p "$(dirname "$cert")" "$(dirname "$key")"
    local qkey qcert qca qcakey qcsr qext qsubj
    qkey="$(printf %q "$key")"
    qcert="$(printf %q "$cert")"
    qca="$(printf %q "$CA_CERT")"
    qcakey="$(printf %q "$CA_KEY")"
    qcsr="$(printf %q "${work}/leaf.csr")"
    qext="$(printf %q "$ext")"
    qsubj="$(printf %q "/CN=${cn}")"
    if ! log_command "openssl genrsa -out ${qkey} 2048 && openssl req -new -key ${qkey} -out ${qcsr} -subj ${qsubj} && openssl x509 -req -in ${qcsr} -CA ${qca} -CAkey ${qcakey} -CAcreateserial -out ${qcert} -days 825 -sha256 -extfile ${qext}" "Issue leaf certificate ${cert}"; then
        rm -rf "$work"
        die "failed to issue ${cert}"
    fi
    chmod 600 "$key"
    rm -rf "$work"

    if ! openssl verify -CAfile "$CA_CERT" "$cert" >>"$LOG_FILE" 2>&1; then
        die "issued certificate does not verify against ${CA_CERT}: ${cert}"
    fi
    ok "✅ Wrote ${cert}"
}

ensure_ca
issue_leaf "$CP_CERT" "$CP_KEY" "$CP_DOMAIN" "$CP_DOMAIN"

cluster_names=("$CLUSTER_DOMAIN")
if [[ ${#CLUSTER_SANS[@]} -gt 0 ]]; then
    cluster_names+=("${CLUSTER_SANS[@]}")
fi
issue_leaf "$CLUSTER_CERT" "$CLUSTER_KEY" "$CLUSTER_DOMAIN" "${cluster_names[@]}"

if [[ -n "$INFERENCE_DOMAIN" ]]; then
    issue_leaf "$INFERENCE_CERT" "$INFERENCE_KEY" "$INFERENCE_DOMAIN" "$INFERENCE_DOMAIN"
fi

echo
ok "Certificates are ready. Trust the lab CA: ${CA_CERT}"
info "Log: ${LOG_FILE}"
