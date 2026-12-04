#!/bin/bash
# Install NVIDIA userspace 615.71.09 on the VM without touching the loaded module.
# The k3d GPU node bind-mounts /lib/x86_64-linux-gnu, so the device plugin sees
# these libraries. The GPU Operator driver container is left disabled because
# it restarts the k3d node.
set -euo pipefail

version=615.71.09
image="nvcr.io/nvidia/driver:${version}-ubuntu22.04"
runfile="NVIDIA-Linux-x86_64-${version}.run"

if [[ ! -e /dev/nvidia0 ]]; then
  echo "status=skipped"
  exit 0
fi

# CDI specs name this node. The module is loaded, but udev does not create it
# on this VM, so GPU containers fail before they start.
if [[ ! -e /dev/nvidia-modeset ]]; then
  mknod -m 666 /dev/nvidia-modeset c 195 254
fi

if command -v nvidia-smi >/dev/null 2>&1; then
  if nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | grep -qx "$version"; then
    echo "status=unchanged"
    exit 0
  fi
fi

docker pull "$image" >/dev/null
container=$(docker create "$image")
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
docker cp "$container:/drivers/${runfile}" "/tmp/${runfile}"
chmod 755 "/tmp/${runfile}"
"/tmp/${runfile}" \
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
nvidia-smi --query-gpu=driver_version,name --format=csv,noheader
echo "status=changed"
