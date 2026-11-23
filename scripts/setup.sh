#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || fail 'Provisioning requires an Ubuntu amd64 GPU VM. For local content and shell preview: cd web && npm ci && npm run dev'
[[ $EUID -ne 0 && $(id -un) == ubuntu ]] || fail 'Run setup as the ubuntu learner with passwordless sudo, not root.'
source /etc/os-release
[[ $ID == ubuntu && ( $VERSION_ID == 22.04 || $VERSION_ID == 24.04 ) ]] || fail 'Use Ubuntu 22.04 or 24.04.'
[[ $(nproc) -ge 24 ]] || fail 'At least 24 vCPU required; 32 recommended.'
[[ $(awk '/MemTotal/{print int($2/1024/1024)}' /proc/meminfo) -ge 60 ]] || fail 'At least 64 GB physical RAM required.'
[[ $(df -Pk "$HOME" | awk 'NR==2{print int($4/1024/1024)}') -ge 180 ]] || fail 'At least 180 GiB free disk required; provision a 250 GB disk or larger.'
command -v nvidia-smi >/dev/null || fail 'A working preinstalled H100 NVIDIA driver is required.'
[[ $(nvidia-smi --query-gpu=name --format=csv,noheader | wc -l) -eq 1 ]] || fail 'This profile expects exactly one physical GPU.'
nvidia-smi --query-gpu=name --format=csv,noheader | grep -q H100 || fail 'This workshop profile is qualified for a single H100.'
driver=$(nvidia-smi --query-gpu=driver_version --format=csv,noheader)
[[ ${driver%%.*} -ge 615 ]] || fail 'GPU memory fractioning requires driver r615 or newer. Prepare the VM driver before setup; setup will not replace a running host driver.'
command -v nvidia-ctk >/dev/null || fail 'Preinstall NVIDIA Container Toolkit >=1.20.1.'
python3 - <<'CHECK'
import re,subprocess
v=tuple(map(int,re.search(r'(\d+)\.(\d+)\.(\d+)',subprocess.check_output(['nvidia-ctk','--version'],text=True)).groups()))
assert v >= (1,20,1), 'NVIDIA Container Toolkit >=1.20.1 is required'
CHECK
sudo -n true
sudo apt-get update
sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get install -y ansible-core
ansible-playbook -i localhost, -c local "$WORKSHOP_ROOT/ansible/site.yml" -e "repo_root=$WORKSHOP_ROOT"
printf '\nWorkshop ready: %s\nRun:ai installation is a learner activity. Workspace: %s\n' "$WORKSHOP_URL" "$LAB_CWD"
