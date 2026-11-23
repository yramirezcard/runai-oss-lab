#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
driver=$(nvidia-smi --query-gpu=driver_version --format=csv,noheader)
[[ ${driver%%.*} -ge 615 ]] || fail 'Fractioning requires a real GPU with driver r615+.'
[[ $(stat -fc %T /sys/fs/cgroup) == cgroup2fs ]] || fail 'Fractioning requires cgroup v2.'
kubectl get runtimeclass nvidia >/dev/null
kubectl get gpufractioningconfigs.gpu-fractioning.kai.scheduler -o json | python3 -c '
import json,sys
items=json.load(sys.stdin)["items"]
assert items, "No fractioning configuration. Inspect installer GPU-fractioning feature support; see docs/compatibility.md."
for item in items:
 conditions=item.get("status",{}).get("conditions",[])
 assert any(c["type"]=="Ready" and c["status"]=="True" for c in conditions), str(conditions)
print("PASS: fractioning configuration reports Ready. CUDA probes still must verify enforcement.")'
kubectl get node -l workshop.runai.dev/compute=real -o json | python3 -c '
import json,sys
nodes=json.load(sys.stdin)["items"]
assert len(nodes)==1
assert any(c["type"]=="gpu-fractioning.nvidia.com/Ready" and c["status"]=="True" for c in nodes[0]["status"]["conditions"]), "Real node has no healthy GPU fractioning condition"
'
