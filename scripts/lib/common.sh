#!/bin/bash
# Shared helpers for the runai-lab networking scripts.

GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

info() { echo -e "${BLUE}$*${NC}"; }
ok() { echo -e "${GREEN}$*${NC}"; }
warn() { echo -e "${YELLOW}$*${NC}"; }
fail() { echo -e "${RED}$*${NC}" >&2; }

die() {
    fail "❌ $*"
    exit 1
}

require_cmd() {
    local cmd
    for cmd in "$@"; do
        command -v "$cmd" >/dev/null 2>&1 || die "$cmd is not installed"
    done
}

# require_value FLAG VALUE  — reject a missing or flag-like argument.
require_value() {
    local flag="$1"
    local value="${2-}"
    if [[ -z "$value" || "$value" == --* ]]; then
        die "${flag} requires a value"
    fi
}

log_init() {
    local logs_dir="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/logs}"
    mkdir -p "$logs_dir"
    if [[ -z "${LOG_FILE:-}" ]]; then
        LOG_FILE="$logs_dir/networking_$(date +%Y%m%d_%H%M%S).log"
        export LOG_FILE
        echo "Networking preparation started at $(date)" >"$LOG_FILE"
    fi
}

log_command() {
    local cmd="$1"
    local description="$2"

    echo -e "\n\n==== $description ====" >>"$LOG_FILE"
    echo "Command: $cmd" >>"$LOG_FILE"
    echo "Executing at: $(date)" >>"$LOG_FILE"
    echo "Output:" >>"$LOG_FILE"

    local exit_code
    if (set -o pipefail; eval "$cmd") >>"$LOG_FILE" 2>&1; then
        echo "Status: SUCCESS" >>"$LOG_FILE"
        return 0
    else
        exit_code=$?
    fi
    echo "Status: FAILED (exit code: $exit_code)" >>"$LOG_FILE"
    return "$exit_code"
}
