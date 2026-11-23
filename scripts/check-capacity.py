#!/usr/bin/env python3
import json, subprocess, time

for attempt in range(60):
    nodes = json.loads(
        subprocess.check_output(["kubectl", "get", "nodes", "-o", "json"])
    )["items"]
    fake = [n for n in nodes if n["metadata"].get("labels", {}).get("type") == "kwok"]
    real = [
        n
        for n in nodes
        if n["metadata"].get("labels", {}).get("workshop.runai.dev/compute") == "real"
    ]
    if (
        len(fake) == 3
        and all(
            n.get("status", {}).get("allocatable", {}).get("nvidia.com/gpu") == "3"
            for n in fake
        )
        and len(real) == 1
    ):
        assert all(
            n["metadata"]["labels"].get("nvidia.com/gpu.present") == "false"
            for n in fake
        ), "Fake node physical GPU label changed; inspect simulator labeling"
        print(
            "PASS: one real node and three KWOK nodes × three simulated GPUs = nine simulated GPUs"
        )
        break
    if attempt == 59:
        raise SystemExit(
            "FAIL: expected three fake nodes, each advertising three GPUs. Inspect lab-simulation controllers."
        )
    time.sleep(2)
