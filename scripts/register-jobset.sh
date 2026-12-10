#!/usr/bin/env bash
# Register JobSet with this lab's Run:ai control plane.
# The sample category and priority IDs in jobset-workload-type.json are
# replaced with this cluster's Train category and low priority.
set -euo pipefail

spec="$(cd "$(dirname "$0")" && pwd)/jobset-workload-type.json"
login_file="${HOME}/.runai-lab-login"

runai_api() {
    curl --fail-with-body --silent --show-error \
        -H "Authorization: Bearer ${token}" \
        -H 'Accept: application/json' \
        "$@"
}

[[ -f "$spec" ]] || { printf 'ERROR: %s is missing.\n' "$spec" >&2; exit 1; }

if [[ ! -f "$login_file" ]]; then
    username="$(kubectl get configmap runai-backend-tenants-manager -n runai-backend -o jsonpath='{.data.ADMIN_USERNAME}')"
    password="$(kubectl get secret runai-backend-gen-tenants-manager -n runai-backend -o jsonpath='{.data.ADMIN_PASSWORD}' | base64 -d)"
    umask 077
    printf 'USERNAME=%q\nPASSWORD=%q\n' "$username" "$password" > "$login_file"
    chmod 600 "$login_file"
fi
# shellcheck disable=SC1090
source "$login_file"
runai login user -u "$USERNAME" -p "$PASSWORD"

: "${RUNAI_URL:?Set RUNAI_URL to the lab Run:ai URL}"
token="$(
    curl --fail-with-body --silent --show-error \
        --request POST "${RUNAI_URL}/api/v1/token" \
        -H 'Content-Type: application/json' \
        -H 'Accept: application/json' \
        --data "$(jq -n --arg u "$USERNAME" --arg p "$PASSWORD" '{grantType:"password", username:$u, password:$p}')" \
        | jq -er '.accessToken'
)"

category_id="$(runai_api "${RUNAI_URL}/api/v1/workload-categories?limit=50" | jq -er '.categories[] | select(.name=="Train") | .id')"
priority_id="$(runai_api "${RUNAI_URL}/api/v1/workload-priorities?limit=50" | jq -er '.priorities[] | select(.name=="low") | .id')"
printf 'Train category: %s\nlow priority: %s\n' "$category_id" "$priority_id"

if runai workload-type list | awk '$1=="JobSet" { found=1 } END { exit found ? 0 : 1 }'; then
    echo "JobSet is already registered."
else
    submit="$(mktemp)"
    jq --arg categoryId "$category_id" --arg priorityId "$priority_id" \
        '.categoryId=$categoryId | .priorityId=$priorityId' \
        "$spec" > "$submit"
    runai_api --request POST \
        -H 'Content-Type: application/json' \
        --data-binary @"$submit" \
        "${RUNAI_URL}/api/v1/workload-types" \
        | jq '{name, group, id, categoryName, priorityName, preemptibility}'
    rm -f "$submit"
    echo "Registered JobSet."
fi

runai workload-type describe JobSet
