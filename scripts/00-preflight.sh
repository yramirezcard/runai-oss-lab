#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || fail 'Provisioning requires an Ubuntu amd64 VM. For local content and shell preview: cd web && npm ci && npm run dev'
[[ $EUID -ne 0 && $(id -un) == ubuntu ]] || fail 'Run setup as the ubuntu learner with passwordless sudo, not root.'
source /etc/os-release
[[ $ID == ubuntu && ( $VERSION_ID == 22.04 || $VERSION_ID == 24.04 ) ]] || fail 'Use Ubuntu 22.04 or 24.04.'
[[ $(nproc) -ge 24 ]] || fail 'At least 24 vCPU required; 32 recommended.'
[[ $(awk '/MemTotal/{print int($2/1024/1024)}' /proc/meminfo) -ge 60 ]] || fail 'At least 64 GB physical RAM required.'
[[ $(df -Pk "$HOME" | awk 'NR==2{print int($4/1024/1024)}') -ge 180 ]] || fail 'At least 180 GiB free disk required; provision a 250 GB disk or larger.'
# This lab does not install the NVIDIA GPU Operator. Simulated capacity comes
# from fake-gpu-operator on the k3d workers. CPU-only hosts need no NVIDIA utilities.
printf 'GPU checks deferred: CPU-only hosts are supported; fake-gpu-operator advertises simulated GPUs.\n'
[[ $(stat -fc %T /sys/fs/cgroup) == cgroup2fs ]] || fail 'This workshop requires cgroup v2.'
sudo -n true
