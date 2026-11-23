#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
for namespace in runai-backend runai; do
 count=$(kubectl get deployment -n "$namespace" -o json | jq '.items|length')
 [[ $count -gt 0 ]] || fail "No platform deployments in $namespace; inspect installer output."
 kubectl rollout status deployment -n "$namespace" --timeout=300s
done
kubectl get pods -A -o wide
kubectl get httproute -A
# Never claim readiness from a successful TLS handshake alone.
code=$(curl --silent --show-error --cacert ca.crt -o /dev/null -w '%{http_code}' "https://$RUNAI_DOMAIN/")
[[ $code == 200 || $code == 302 || $code == 301 || $code == 303 || $code == 307 ]] || fail "Run:ai UI returned HTTP $code"
curl -fsS "http://127.0.0.1:$WORKSHOP_PORT/" >/dev/null
printf 'PASS: local workshop HTTP and Run:ai HTTPS routes respond. Verify both external browser URLs separately.\n'
