#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
mkdir -p "$LAB_CWD"
installer="$LAB_CWD/runai-installer-linux-amd64"
if [[ ! -x "$installer" ]]; then
 if [[ -x "$WORKSHOP_ROOT/runai-installer-linux-amd64" ]]; then
  cp "$WORKSHOP_ROOT/runai-installer-linux-amd64" "$installer"
 else
  temp=$(mktemp)
  trap 'rm -f "$temp"' EXIT
  curl -fL --retry 3 "$RUNAI_INSTALLER_URL" -o "$temp" || fail "Installer download unavailable for $RUNAI_VERSION. Stage the official binary in the checkout or set RUNAI_INSTALLER_URL. Do not substitute a different release silently."
  install -m 700 "$temp" "$installer"
 fi
fi
if [[ -n ${RUNAI_INSTALLER_SHA256:-} ]]; then
 printf '%s  %s\n' "$RUNAI_INSTALLER_SHA256" "$installer" | sha256sum -c -
fi
"$installer" --help
