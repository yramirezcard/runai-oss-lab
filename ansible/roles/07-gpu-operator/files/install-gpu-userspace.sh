#!/usr/bin/env bash
# Install NVIDIA userspace on the VM without touching the loaded module.
# The k3d GPU node bind-mounts /lib/x86_64-linux-gnu, so the device plugin sees
# these libraries. The GPU Operator driver container is left disabled because
# it restarts the k3d node.
set -euo pipefail

version=""
state_dir=""

while [[ $# -gt 0 ]]; do
    case "$1" in
        --version)
            if [[ -z ${2-} || $2 == --* ]]; then
                printf 'ERROR: --version requires a value\n' >&2
                exit 2
            fi
            version="$2"
            shift 2
            ;;
        --state-dir)
            if [[ -z ${2-} || $2 == --* ]]; then
                printf 'ERROR: --state-dir requires a value\n' >&2
                exit 2
            fi
            state_dir="$2"
            shift 2
            ;;
        *)
            printf 'ERROR: Unknown option: %s\n' "$1" >&2
            exit 2
            ;;
    esac
done

if [[ -z $version ]]; then
    printf 'ERROR: --version is required\n' >&2
    exit 2
fi

if [[ ! -e /dev/nvidia0 ]]; then
    printf 'ERROR: /dev/nvidia0 is missing. This lab needs a VM with one NVIDIA GPU.\n' >&2
    exit 1
fi

# CDI specs name this node. The module is loaded, but udev does not create it
# on this VM, so GPU containers fail before they start.
if [[ ! -e /dev/nvidia-modeset ]]; then
    mknod -m 666 /dev/nvidia-modeset c 195 254
fi

image="nvcr.io/nvidia/driver:${version}-ubuntu22.04"
runfile="NVIDIA-Linux-x86_64-${version}.run"

if command -v nvidia-smi >/dev/null 2>&1; then
    if nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | grep -qx "$version"; then
        echo "status=unchanged"
        exit 0
    fi
fi

work="$(mktemp -d)"
container=""
cleanup() {
    if [[ -n $container ]]; then
        docker rm -f "$container" >/dev/null 2>&1 || true
        docker image rm "$image" >/dev/null 2>&1 || true
    fi
    rm -rf "$work"
}
trap cleanup EXIT

docker pull "$image" >/dev/null
container="$(docker create "$image")"
docker cp "$container:/drivers/${runfile}" "$work/${runfile}"
chmod 755 "$work/${runfile}"
"$work/${runfile}" \
    --silent \
    --accept-license \
    --no-kernel-module \
    --no-nouveau-check \
    --no-nvidia-modprobe \
    --no-rpms \
    --no-backup \
    --no-check-for-alternate-installs \
    --no-libglx-indirect \
    --no-install-libglvnd
if [[ -n $state_dir ]]; then
    mkdir -p "$state_dir"
    printf '%s\n' "$version" >"$state_dir/nvidia-userspace"
fi
nvidia-smi --query-gpu=driver_version,name --format=csv,noheader
echo "status=changed"
