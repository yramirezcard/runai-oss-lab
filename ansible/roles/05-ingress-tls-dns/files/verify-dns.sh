#!/usr/bin/env bash
# Confirm CoreDNS answers the Run:ai domain with the Gateway IPv4 address.
# k3d keeps the pod network inside the node containers, so a ClusterIP query
# can fail from the host. In that case this script port-forwards kube-dns.
set -euo pipefail

domain=""
ip=""
coredns_namespace="kube-system"

while [[ $# -gt 0 ]]; do
    case "$1" in
        --domain) domain="$2"; shift 2 ;;
        --ip) ip="$2"; shift 2 ;;
        *) printf 'ERROR: Unknown option: %s\n' "$1" >&2; exit 2 ;;
    esac
done

[[ -n $domain && -n $ip ]] || { printf 'ERROR: --domain and --ip are required.\n' >&2; exit 2; }

valid_ipv4() {
    local candidate="$1" octet
    [[ $candidate =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]] || return 1
    for octet in "${BASH_REMATCH[@]:1}"; do
        ((10#$octet <= 255)) || return 1
    done
}

valid_ipv4 "$ip" || { printf 'ERROR: --ip must be an IPv4 address (got %s).\n' "$ip" >&2; exit 1; }
command -v dig >/dev/null 2>&1 || { printf 'ERROR: dig is not installed.\n' >&2; exit 1; }
command -v kubectl >/dev/null 2>&1 || { printf 'ERROR: kubectl is not installed.\n' >&2; exit 1; }

dns_service_ip="$(kubectl get svc kube-dns -n "$coredns_namespace" -o jsonpath='{.spec.clusterIP}')"
[[ -n $dns_service_ip ]] || { printf 'ERROR: kube-dns has no ClusterIP.\n' >&2; exit 1; }

dns_forward_pid=""
dns_direct_ok="unknown"
stop_dns_forward() {
    if [[ -n ${dns_forward_pid} ]]; then
        kill "$dns_forward_pid" >/dev/null 2>&1 || true
        wait "$dns_forward_pid" 2>/dev/null || true
        dns_forward_pid=""
    fi
}
trap stop_dns_forward EXIT

ensure_dns_forward() {
    if [[ -n $dns_forward_pid ]] && kill -0 "$dns_forward_pid" >/dev/null 2>&1; then
        return 0
    fi
    kubectl port-forward -n "$coredns_namespace" svc/kube-dns 1053:53 >/dev/null 2>&1 &
    dns_forward_pid=$!
    sleep 1
}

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

attempt=1
answer=""
while (( attempt <= 10 )); do
    answer="$(query_a "$domain" | tail -n 1 || true)"
    [[ $answer == "$ip" ]] && break
    sleep 2
    attempt=$((attempt + 1))
done
[[ $answer == "$ip" ]] || { printf 'ERROR: CoreDNS answered %s for %s, expected %s.\n' "${answer:-nothing}" "$domain" "$ip" >&2; exit 1; }

wildcard_name="ingress-tls-dns-check.${domain}"
wildcard_answer="$(query_a "$wildcard_name" | tail -n 1 || true)"
[[ $wildcard_answer == "$ip" ]] || { printf 'ERROR: CoreDNS answered %s for %s, expected %s.\n' "${wildcard_answer:-nothing}" "$wildcard_name" "$ip" >&2; exit 1; }

aaaa_status="$(query_status AAAA "$domain")"
[[ $aaaa_status == "NOERROR" ]] || { printf 'ERROR: AAAA lookup for %s returned %s; expected NOERROR so a missing IPv6 record is not cached as NXDOMAIN.\n' "$domain" "${aaaa_status:-no status}" >&2; exit 1; }

printf 'CoreDNS publishes %s and *.%s -> %s\n' "$domain" "$domain" "$ip"
