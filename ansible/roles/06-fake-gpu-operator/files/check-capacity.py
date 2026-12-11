#!/usr/bin/env python3
"""Wait until the CPU nodes advertise fake-gpu-operator capacity."""

import argparse
import json
import subprocess
import time

FRACTION_READY = "gpu-fractioning.nvidia.com/Ready"


def kubectl_nodes(kubeconfig):
    command = ["kubectl", "get", "nodes", "-o", "json"]
    if kubeconfig:
        command[1:1] = ["--kubeconfig", kubeconfig]
    return json.loads(subprocess.check_output(command))["items"]


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cpu-nodes",
        required=True,
        help="comma-separated Kubernetes names of the fake-GPU nodes",
    )
    parser.add_argument(
        "--allow-node",
        action="append",
        default=[],
        help="extra node that may exist (repeatable); the physical GPU node on reruns",
    )
    parser.add_argument("--gpu-count", default="8")
    parser.add_argument("--gpu-product", default="NVIDIA-H100-80GB-HBM3")
    parser.add_argument("--gpu-memory", default="81920")
    parser.add_argument("--node-pool", default="lab")
    parser.add_argument("--kubeconfig", default="")
    parser.add_argument("--attempts", type=int, default=60)
    parser.add_argument("--delay", type=int, default=2)
    return parser.parse_args()


def cpu_ready(node, args):
    labels = node["metadata"].get("labels") or {}
    conditions = node.get("status", {}).get("conditions") or []
    allocatable = node.get("status", {}).get("allocatable") or {}
    return (
        allocatable.get("nvidia.com/gpu") == args.gpu_count
        and labels.get("run.ai/simulated-gpu-node-pool") == args.node_pool
        and labels.get("nvidia.com/gpu.present") == "true"
        and labels.get("nvidia.com/gpu.count") == args.gpu_count
        and labels.get("nvidia.com/gpu.product") == args.gpu_product
        and labels.get("nvidia.com/gpu.memory") == args.gpu_memory
        and labels.get("nvidia.com/gpu.deploy.operands") == "false"
        and any(c.get("type") == FRACTION_READY and c.get("status") == "True" for c in conditions)
    )


def main():
    args = parse_args()
    expected = {name.strip() for name in args.cpu_nodes.split(",") if name.strip()}
    if not expected:
        raise SystemExit("--cpu-nodes must list at least one node")
    allowed = expected | {name for name in args.allow_node if name}

    for attempt in range(args.attempts):
        nodes = kubectl_nodes(args.kubeconfig)
        names = {node["metadata"]["name"] for node in nodes}
        cpu_nodes = [
            node
            for node in nodes
            if (node.get("metadata") or {}).get("labels", {}).get("workshop.runai.dev/compute") == "cpu"
        ]
        cpu_names = {node["metadata"]["name"] for node in cpu_nodes}
        extra = sorted(names - allowed)
        if cpu_names == expected and all(cpu_ready(node, args) for node in cpu_nodes) and not extra:
            print(f"PASS: {len(expected)} k3d nodes advertise {args.gpu_count} GPUs each")
            return
        if attempt == args.attempts - 1:
            gpus = {
                node["metadata"]["name"]: (node.get("status") or {}).get("allocatable", {}).get("nvidia.com/gpu")
                for node in cpu_nodes
            }
            raise SystemExit(
                f"FAIL: expected {len(expected)} lab nodes with {args.gpu_count} GPUs. "
                f"cpu={sorted(cpu_names)} gpus={gpus} extra={extra}"
            )
        time.sleep(args.delay)


if __name__ == "__main__":
    main()
