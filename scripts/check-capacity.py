#!/usr/bin/env python3
import json, subprocess, time

REAL = {"lab-control-plane", "lab-worker-1", "lab-worker-2", "lab-worker-3"}
SIMULATED = {"simulated-gpu-1", "simulated-gpu-2", "simulated-gpu-3"}

for attempt in range(60):
    nodes = json.loads(
        subprocess.check_output(["kubectl", "get", "nodes", "-o", "json"])
    )["items"]
    by_label = lambda value: [
        n
        for n in nodes
        if n["metadata"].get("labels", {}).get("workshop.runai.dev/compute") == value
    ]
    real = by_label("real")
    simulated = by_label("simulated")
    real_names = {n["metadata"]["name"] for n in real}
    simulated_names = {n["metadata"]["name"] for n in simulated}
    real_ready = all(
        n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu") == "8"
        and n["metadata"].get("labels", {}).get("run.ai/simulated-gpu-node-pool") == "lab"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.present") == "true"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.count") == "8"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.product") == "NVIDIA-H100-80GB-HBM3"
        and n["metadata"].get("labels", {}).get("nvidia.com/gpu.memory") == "81920"
        for n in real
    )
    simulated_ready = all(
        n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu") == "3"
        and n["metadata"].get("labels", {}).get("run.ai/simulated-gpu-node-pool") == "workshop"
        for n in simulated
    )
    simulated_hidden = all(
        n["metadata"].get("labels", {}).get("nvidia.com/gpu.present") == "false"
        for n in simulated
    )
    if (
        real_names == REAL
        and simulated_names == SIMULATED
        and real_ready
        and simulated_ready
        and simulated_hidden
    ):
        print(
            "PASS: four k3d nodes advertise eight GPUs each; three KWOK nodes advertise three"
        )
        break
    if attempt == 59:
        real_gpus = {
            n["metadata"]["name"]: n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu")
            for n in real
        }
        raise SystemExit(
            "FAIL: expected four lab nodes with eight GPUs and three KWOK nodes with three. "
            f"real={sorted(real_names)} gpus={real_gpus} simulated={sorted(simulated_names)}"
        )
    time.sleep(2)
