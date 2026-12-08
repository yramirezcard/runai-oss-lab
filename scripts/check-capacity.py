#!/usr/bin/env python3
import json, subprocess, time

REAL = {"lab-control-plane", "lab-worker-1", "lab-worker-2", "lab-worker-3"}
ALLOWED = REAL | {"lab-gpu-1"}

for attempt in range(60):
    nodes = json.loads(
        subprocess.check_output(["kubectl", "get", "nodes", "-o", "json"])
    )["items"]
    names = {n["metadata"]["name"] for n in nodes}
    real = [
        n
        for n in nodes
        if (n.get("metadata") or {}).get("labels", {}).get("workshop.runai.dev/compute") == "cpu"
    ]
    real_names = {n["metadata"]["name"] for n in real}
    extra = sorted(names - ALLOWED)
    real_ready = all(
        n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu") == "8"
        and n["metadata"].get("labels", {}).get("run.ai/simulated-gpu-node-pool") == "lab"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.present") == "true"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.count") == "8"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.product") == "NVIDIA-H100-80GB-HBM3"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.memory") == "81920"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.deploy.operands") == "false"
        and any(
            c.get("type") == "gpu-fractioning.nvidia.com/Ready" and c.get("status") == "True"
            for c in n.get("status", {}).get("conditions") or []
        )
        for n in real
    )
    if real_names == REAL and real_ready and not extra:
        print("PASS: four k3d nodes advertise eight GPUs each")
        break
    if attempt == 59:
        real_gpus = {
            n["metadata"]["name"]: n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu")
            for n in real
        }
        raise SystemExit(
            "FAIL: expected four lab nodes with eight GPUs. "
            f"real={sorted(real_names)} gpus={real_gpus} extra={extra}"
        )
    time.sleep(2)
