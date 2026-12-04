#!/usr/bin/env python3
"""Split fractional GPUs from fake GPUs.

Any node labeled run.ai/fake.gpu=true makes the KAI binder start every GPU
reservation pod as `ubuntu sleep infinity`. That pod never writes
run.ai/reserve_for_gpu_index, so a fractional workload cannot bind, including
one aimed at the physical GPU. The CPU nodes keep fake-gpu-operator through
the device plugin and the fake-gpu node pool. They must not carry that label.

The physical node keeps the real GPU Operator. Reservation pods on that node
use the nvidia runtime class so the reservation container can read the L4
with NVML.
"""

import argparse
import json
import os
import subprocess
import time
from pathlib import Path

FAKE_GPU_LABEL = "run.ai/fake.gpu"
RUNTIME_CLASS = "nvidia"
CONFIG_NAME = "kai-config"
CONFIG_NAMESPACE = "runai"


def kubectl(argv, check=True):
    result = subprocess.run(["kubectl", *argv], text=True, capture_output=True)
    if check and result.returncode != 0:
        raise SystemExit(result.stderr.strip() or result.stdout.strip())
    return result


def nodes():
    result = kubectl(["get", "nodes", "-o", "json"], check=False)
    if result.returncode != 0 or not result.stdout.strip():
        return []
    try:
        return json.loads(result.stdout)["items"]
    except json.JSONDecodeError:
        return []


def strip_fake_gpu_label(changed):
    for node in nodes():
        labels = node["metadata"].get("labels") or {}
        if labels.get("workshop.runai.dev/compute") != "real":
            continue
        if labels.get(FAKE_GPU_LABEL) != "true":
            continue
        name = node["metadata"]["name"]
        kubectl(["label", "node", name, f"{FAKE_GPU_LABEL}-"])
        changed = True
        print(f"{name} removed {FAKE_GPU_LABEL}")
    return changed


def kai_config():
    result = kubectl(
        ["get", "config.kai.scheduler", CONFIG_NAME, "-n", CONFIG_NAMESPACE, "-o", "json"],
        check=False,
    )
    if result.returncode != 0 or not result.stdout.strip():
        return None
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return None


def runtime_class(config):
    binder = (config.get("spec") or {}).get("binder") or {}
    reservation = binder.get("resourceReservation") or {}
    return reservation.get("runtimeClassName") or ""


def binder_args():
    result = kubectl(
        [
            "get", "deploy", "binder", "-n", CONFIG_NAMESPACE,
            "-o", "jsonpath={.spec.template.spec.containers[0].args}",
        ],
        check=False,
    )
    if result.returncode != 0 or not result.stdout.strip():
        return []
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return []


def binder_ready(args):
    # The reservation image has to run. CDI injects the L4 when the runtime
    # class is left empty, so the fake-node switch is the condition that matters.
    return "--fake-gpu-nodes" not in args


def patch_runtime_class():
    patch = {
        "spec": {
            "binder": {
                "resourceReservation": {
                    "runtimeClassName": RUNTIME_CLASS,
                }
            }
        }
    }
    kubectl(
        [
            "patch", "config.kai.scheduler", CONFIG_NAME, "-n", CONFIG_NAMESPACE,
            "--type=merge", "-p", json.dumps(patch),
        ]
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    parser.add_argument("--timeout", type=int, default=120)
    args = parser.parse_args()
    if args.kubeconfig:
        os.environ["KUBECONFIG"] = args.kubeconfig

    found = nodes()
    if not found:
        print("status=unchanged")
        return

    policy = (
        Path(__file__).resolve().parents[1]
        / "ansible/roles/08-runai/files/strip-fake-gpu-label.yaml"
    )
    changed = False
    if policy.exists():
        before = kubectl(["get", "mutatingadmissionpolicy", "strip-runai-fake-gpu-label"], check=False)
        kubectl(["apply", "-f", str(policy)])
        if before.returncode != 0:
            changed = True
    changed = strip_fake_gpu_label(changed)
    config = kai_config()
    if config is None:
        print("status=changed" if changed else "status=unchanged")
        return

    if not binder_ready(binder_args()):
        if runtime_class(config) != RUNTIME_CLASS:
            patch_runtime_class()
        else:
            kubectl(
                [
                    "annotate", "config.kai.scheduler", CONFIG_NAME, "-n", CONFIG_NAMESPACE,
                    f"workshop.runai.dev/reconcile={int(time.time())}", "--overwrite",
                ]
            )
        changed = True
        deadline = time.time() + args.timeout
        while time.time() < deadline:
            if binder_ready(binder_args()):
                break
            time.sleep(2)
        else:
            raise SystemExit("binder is still running with --fake-gpu-nodes")

    print("status=changed" if changed else "status=unchanged")


if __name__ == "__main__":
    main()
