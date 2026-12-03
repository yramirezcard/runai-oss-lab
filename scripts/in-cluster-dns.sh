#!/bin/bash
# Publish the Run:ai domain on this host and inside the cluster.
#
# runai.brev.cloud has no public DNS record. Run:ai still uses that name for the
# control plane, the cluster, and host-routed workloads. Processes on the node
# read /etc/hosts. Pods ask CoreDNS and never see /etc/hosts, so both have to
# carry the same address.
#
# The address is the Gateway status address. On this cluster that is the node
# IP k3s ServiceLB publishes on the Gateway's LoadBalancer Service. K3s owns
# the CoreDNS Corefile and will overwrite edits to it, so the zone is added
# through the coredns-custom ConfigMap:
# https://docs.k3s.io/advanced#coredns-custom-configuration-imports

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"

DOMAIN="runai.brev.cloud"
GATEWAY_NAME="runai-gateway"
GATEWAY_NAMESPACE="runai"
IP=""
EXACT=false
HOSTS_FILE="/etc/hosts"
MARKER="# runai-oss-lab:in-cluster-dns"
COREDNS_NAMESPACE="kube-system"
COREDNS_CONFIGMAP="coredns-custom"

show_usage() {
    echo -e "${BLUE}Usage: $0 [OPTIONS]${NC}"
    echo "Map the Run:ai domain to the Gateway address in /etc/hosts and CoreDNS."
    echo
    echo "Options:"
    echo "  --domain FQDN                Name to publish (default: runai.brev.cloud)"
    echo "  --gateway-name NAME          Gateway to read the address from (default: runai-gateway)"
    echo "  --gateway-namespace NS       Gateway namespace (default: runai)"
    echo "  --ip ADDRESS                 Use this address instead of the Gateway status address"
    echo "  --exact                      Publish only the domain. The default also publishes"
    echo "                               *.<domain> in CoreDNS, for the wildcard Gateway listener."
    echo "                               /etc/hosts has no wildcard syntax, so it always lists the"
    echo "                               domain itself."
    echo "  -h, --help"
    echo
    echo "Examples:"
    echo "  sudo $0"
    echo "  $0 --domain runai.brev.cloud --gateway-name runai-gateway --gateway-namespace runai"
    exit "${1:-1}"
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --domain)              require_value "$1" "${2-}"; DOMAIN="$2"; shift 2 ;;
        --gateway-name)        require_value "$1" "${2-}"; GATEWAY_NAME="$2"; shift 2 ;;
        --gateway-namespace)   require_value "$1" "${2-}"; GATEWAY_NAMESPACE="$2"; shift 2 ;;
        --ip)                  require_value "$1" "${2-}"; IP="$2"; shift 2 ;;
        --exact)               EXACT=true; shift ;;
        -h|--help)             show_usage 0 ;;
        *)                     fail "Unknown option: $1"; show_usage ;;
    esac
done

valid_dns_label() {
    [[ "$1" =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]]
}

valid_domain() {
    [[ "$1" =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]]
}

valid_ipv4() {
    local ip="$1" octet
    [[ "$ip" =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]] || return 1
    for octet in "${BASH_REMATCH[@]:1}"; do
        ((10#$octet <= 255)) || return 1
    done
}

valid_domain "$DOMAIN" || die "--domain must be a DNS name (got ${DOMAIN})"
valid_dns_label "$GATEWAY_NAME" || die "--gateway-name must be a DNS label"
valid_dns_label "$GATEWAY_NAMESPACE" || die "--gateway-namespace must be a DNS label"
if [[ -n "$IP" ]]; then
    valid_ipv4 "$IP" || die "--ip must be an IPv4 address (got ${IP})"
fi

if [[ "$EUID" -ne 0 ]]; then
    sudo -n true 2>/dev/null || die "Editing ${HOSTS_FILE} requires root. Re-run with sudo."
fi

if [[ -z "${KUBECONFIG:-}" && -f "${HOME}/.kube/k3s.yaml" ]]; then
    export KUBECONFIG="${HOME}/.kube/k3s.yaml"
fi

log_init "$SCRIPT_DIR/logs"
require_cmd kubectl dig

info "Run:ai in-cluster DNS"
info "  domain:  ${DOMAIN}"
info "  gateway: ${GATEWAY_NAMESPACE}/${GATEWAY_NAME}"
info "  log:     ${LOG_FILE}"

# list_path reads a Service list (label selector). object_path reads one Service
# by name when the Gateway proxy is not labeled the way current kgateway releases are.
gateway_service_value() {
    local list_path="$1"
    local object_path="$2"
    local value=""
    value="$(kubectl get svc -n "$GATEWAY_NAMESPACE" \
        -l "gateway.networking.k8s.io/gateway-name=${GATEWAY_NAME}" \
        -o "jsonpath=${list_path}" 2>/dev/null || true)"
    if [[ -z "$value" ]]; then
        value="$(kubectl get svc "$GATEWAY_NAME" -n "$GATEWAY_NAMESPACE" \
            -o "jsonpath=${object_path}" 2>/dev/null || true)"
    fi
    printf '%s' "$value"
}

read_gateway_address() {
    local address_rows address_type address_value
    IP=""
    IP_SOURCE=""
    address_rows="$(kubectl get gateway "$GATEWAY_NAME" -n "$GATEWAY_NAMESPACE" \
        -o jsonpath='{range .status.addresses[*]}{.type}{"\t"}{.value}{"\n"}{end}' 2>/dev/null || true)"
    while IFS=$'\t' read -r address_type address_value; do
        [[ "$address_type" == "IPAddress" && -n "$address_value" ]] || continue
        IP="$address_value"
        IP_SOURCE="Gateway status address"
        return 0
    done <<<"$address_rows"
    IP="$(gateway_service_value '{.items[0].status.loadBalancer.ingress[0].ip}' '{.status.loadBalancer.ingress[0].ip}')"
    if [[ -n $IP ]]; then
        IP_SOURCE="Gateway Service load balancer address"
    fi
}

if [[ -z "$IP" ]]; then
    if ! kubectl get gateway "$GATEWAY_NAME" -n "$GATEWAY_NAMESPACE" >/dev/null 2>&1; then
        die "Gateway ${GATEWAY_NAMESPACE}/${GATEWAY_NAME} was not found. Create it with scripts/networking --gateway, or pass --ip."
    fi
    # ServiceLB publishes a node address a moment after the Gateway Service exists.
    # A ClusterIP is not reachable from the host when the pod network stays inside k3d.
    attempt=1
    while (( attempt <= 30 )); do
        read_gateway_address
        [[ -n $IP ]] && break
        sleep 2
        attempt=$((attempt + 1))
    done
    [[ -n "$IP" ]] || die "Gateway ${GATEWAY_NAMESPACE}/${GATEWAY_NAME} has no external address. Pass --ip, or wait until the Gateway is programmed."
else
    IP_SOURCE="--ip"
fi

valid_ipv4 "$IP" || die "Gateway address ${IP} is not an IPv4 address. Pass --ip."
info "Address: ${IP} (${IP_SOURCE})"

update_hosts() {
    local current="$1"
    local updated="$2"
    local domain="$3"
    local ip="$4"
    awk -v domain="$domain" -v marker="$MARKER" '
        index($0, marker) { next }
        {
            for (i = 2; i <= NF; i++) {
                if (substr($i, 1, 1) == "#") break
                if ($i == domain) next
            }
            print
        }
    ' "$current" >"$updated"
    printf '%s\t%s\t%s\n' "$ip" "$domain" "$MARKER" >>"$updated"
}

hosts_tmp="$(mktemp)"
hosts_current="$(mktemp)"
if [[ -r "$HOSTS_FILE" ]]; then
    cp "$HOSTS_FILE" "$hosts_current"
else
    sudo cat "$HOSTS_FILE" >"$hosts_current"
fi
update_hosts "$hosts_current" "$hosts_tmp" "$DOMAIN" "$IP"
if cmp -s "$hosts_current" "$hosts_tmp"; then
    info "${HOSTS_FILE} already maps ${DOMAIN} to ${IP}"
else
    previous="$(awk -v domain="$DOMAIN" -v marker="$MARKER" '
        index($0, marker) { print; next }
        {
            for (i = 2; i <= NF; i++) if ($i == domain) print
        }
    ' "$hosts_current" || true)"
    if [[ -n "$previous" ]]; then
        info "Replacing the existing ${HOSTS_FILE} entry for ${DOMAIN}"
    fi
    info "Writing ${DOMAIN} -> ${IP} to ${HOSTS_FILE}"
    # install forces mode 644. cp would keep mktemp's 600, and glibc then
    # skips an unreadable hosts file and uses public DNS instead.
    if [[ "$EUID" -eq 0 ]]; then
        install -m 644 "$hosts_tmp" "${HOSTS_FILE}.in-cluster-dns"
        mv "${HOSTS_FILE}.in-cluster-dns" "$HOSTS_FILE"
    else
        sudo install -m 644 "$hosts_tmp" "${HOSTS_FILE}.in-cluster-dns"
        sudo mv "${HOSTS_FILE}.in-cluster-dns" "$HOSTS_FILE"
    fi
fi
rm -f "$hosts_tmp" "$hosts_current"
if [[ "$EUID" -eq 0 ]]; then
    chmod 644 "$HOSTS_FILE"
else
    sudo chmod 644 "$HOSTS_FILE"
fi

# ahostsv4 stays on the IPv4 hosts entry. `getent hosts` can print a public
# AAAA first when resolvers still have the Cloudflare answer for this name.
if command -v nscd >/dev/null 2>&1; then
    sudo nscd -i hosts >/dev/null 2>&1 || true
fi
resolved="$(getent ahostsv4 "$DOMAIN" | awk '{print $1; exit}')"
[[ "$resolved" == "$IP" ]] || die "${HOSTS_FILE} lookup for ${DOMAIN} returned ${resolved:-nothing}, expected ${IP}"

dns_forward_pid=""
dns_direct_ok="unknown"
stop_dns_forward() {
    if [[ -n ${dns_forward_pid} ]]; then
        kill "$dns_forward_pid" >/dev/null 2>&1 || true
        wait "$dns_forward_pid" 2>/dev/null || true
        dns_forward_pid=""
    fi
}

ensure_dns_forward() {
    if [[ -n $dns_forward_pid ]] && kill -0 "$dns_forward_pid" >/dev/null 2>&1; then
        return 0
    fi
    # k3d keeps the pod network inside the node containers, so the host cannot
    # always reach kube-dns. Port-forward uses the API and speaks DNS over TCP.
    kubectl port-forward -n "$COREDNS_NAMESPACE" svc/kube-dns 1053:53 >/dev/null 2>&1 &
    dns_forward_pid=$!
    sleep 1
}

zone_dir="$(mktemp -d)"
trap 'stop_dns_forward; rm -rf "$zone_dir"' EXIT
serial="$(date +%s)"
{
    printf '%s\n' "; Gateway ${GATEWAY_NAMESPACE}/${GATEWAY_NAME}. Managed by in-cluster-dns.sh."
    printf '%s\n' "\$ORIGIN ${DOMAIN}."
    printf '%s\n' "\$TTL 30"
    printf '%s\n' "@ IN SOA ns.${DOMAIN}. hostmaster.${DOMAIN}. ${serial} 7200 3600 1209600 30"
    printf '%s\n' "@ IN NS ns.${DOMAIN}."
    printf '%s\n' "@ IN A ${IP}"
    printf '%s\n' "ns.${DOMAIN}. IN A ${IP}"
    if [[ "$EXACT" != true ]]; then
        printf '%s\n' "* IN A ${IP}"
    fi
} >"${zone_dir}/db.runai"

cat >"${zone_dir}/runai.server" <<EOF
${DOMAIN}:53 {
    errors
    file /etc/coredns/custom/db.runai ${DOMAIN} {
        reload 10s
    }
}
EOF

info "Applying CoreDNS zone for ${DOMAIN}"
if ! log_command "kubectl create configmap $(printf %q "$COREDNS_CONFIGMAP") --namespace $(printf %q "$COREDNS_NAMESPACE") --from-file=$(printf %q "${zone_dir}/runai.server") --from-file=$(printf %q "${zone_dir}/db.runai") --dry-run=client -o yaml | kubectl apply -f -" "Apply CoreDNS zone ${DOMAIN}"; then
    die "failed to apply ConfigMap ${COREDNS_NAMESPACE}/${COREDNS_CONFIGMAP}. See ${LOG_FILE}"
fi

# Deleting the pod reloads the imported zone without editing the Deployment
# k3s reconciles. A new pod mounts the ConfigMap that was just applied.
info "Reloading CoreDNS"
if ! log_command "kubectl delete pod -n $(printf %q "$COREDNS_NAMESPACE") -l k8s-app=kube-dns --wait=true" "Reload CoreDNS"; then
    die "failed to reload CoreDNS. See ${LOG_FILE}"
fi
if ! kubectl rollout status deployment/coredns -n "$COREDNS_NAMESPACE" --timeout=120s >>"$LOG_FILE" 2>&1; then
    kubectl logs -n "$COREDNS_NAMESPACE" -l k8s-app=kube-dns --tail=80 >>"$LOG_FILE" 2>&1 || true
    die "CoreDNS did not become ready. See ${LOG_FILE}"
fi

dns_service_ip="$(kubectl get svc kube-dns -n "$COREDNS_NAMESPACE" -o jsonpath='{.spec.clusterIP}')"
[[ -n "$dns_service_ip" ]] || die "kube-dns has no ClusterIP"

query_a() {
    local name="$1" answer=""
    if [[ $dns_direct_ok != false ]]; then
        answer="$(dig +short +time=2 +tries=1 A "$name" "@${dns_service_ip}" | tail -n 1 || true)"
        if valid_ipv4 "$answer"; then
            dns_direct_ok=true
            printf '%s\n' "$answer"
            return 0
        fi
        dns_direct_ok=false
    fi
    ensure_dns_forward
    local attempt
    for attempt in 1 2 3 4 5 6 7 8 9 10; do
        answer="$(dig +tcp +short +time=2 +tries=1 A "$name" @127.0.0.1 -p 1053 | tail -n 1 || true)"
        valid_ipv4 "$answer" && break
        answer=""
        sleep 1
    done
    printf '%s\n' "$answer"
}

query_status() {
    local qtype="$1" name="$2" status=""
    if [[ $dns_direct_ok != false ]]; then
        status="$(dig +time=2 +tries=1 +noall +comments "$qtype" "$name" "@${dns_service_ip}" | sed -n 's/.*status: \([A-Z]*\).*/\1/p' | head -n 1 || true)"
        if [[ -n $status ]]; then
            dns_direct_ok=true
            printf '%s\n' "$status"
            return 0
        fi
        dns_direct_ok=false
    fi
    ensure_dns_forward
    status="$(dig +tcp +time=2 +tries=1 +noall +comments "$qtype" "$name" @127.0.0.1 -p 1053 | sed -n 's/.*status: \([A-Z]*\).*/\1/p' | head -n 1 || true)"
    printf '%s\n' "$status"
}

require_cmd dig
info "Checking CoreDNS at ${dns_service_ip}"
attempt=1
answer=""
while (( attempt <= 10 )); do
    answer="$(query_a "$DOMAIN" | tail -n 1 || true)"
    [[ "$answer" == "$IP" ]] && break
    sleep 2
    attempt=$((attempt + 1))
done
[[ "$answer" == "$IP" ]] || die "CoreDNS answered ${answer:-nothing} for ${DOMAIN}, expected ${IP}. See ${LOG_FILE}"

if [[ "$EXACT" != true ]]; then
    wildcard_name="in-cluster-dns-check.${DOMAIN}"
    wildcard_answer="$(query_a "$wildcard_name" | tail -n 1 || true)"
    [[ "$wildcard_answer" == "$IP" ]] || die "CoreDNS answered ${wildcard_answer:-nothing} for ${wildcard_name}, expected ${IP}"
fi

aaaa_status="$(query_status AAAA "$DOMAIN")"
[[ "$aaaa_status" == "NOERROR" ]] || die "AAAA lookup for ${DOMAIN} returned ${aaaa_status:-no status}; expected NOERROR so a missing IPv6 record is not cached as NXDOMAIN"

ok "✅ ${DOMAIN} resolves to ${IP} on this host and in CoreDNS"
if [[ "$EXACT" == true ]]; then
    info "CoreDNS publishes ${DOMAIN} only."
else
    info "CoreDNS also publishes *.${DOMAIN} -> ${IP}. /etc/hosts lists ${DOMAIN} only."
fi
info "Log: ${LOG_FILE}"
