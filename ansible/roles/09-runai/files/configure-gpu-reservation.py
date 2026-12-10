#!/usr/bin/env python3
"""Use real GPU reservation on the physical node after Run:ai is installed.

Reservation pods on lab-gpu-1 must run under the nvidia runtime so the
container can read the physical GPU with NVML. config.yaml already asks the
installer for that class. This script fails if the binder is still running
with --fake-gpu-nodes, which 06-fake-gpu-operator prevents by stripping
run.ai/fake.gpu before installation.
"""

import argparse
import json
import os
import subprocess
import time

RUNTIME_CLASS = "nvidia"
CONFIG_NAME = "kai-config"
CONFIG_NAMESPACE = "runai"


def kubectl(argv, check=True):
    result = subprocess.run(["kubectl", *argv], text=True, capture_output=True)
    if check and result.returncode != 0:
        raise SystemExit(result.stderr.strip() or result.stdout.strip())
    return result


def kai_config():
    result = kubectl(
        [
            "get", "config.kai.scheduler", CONFIG_NAME, "-n", CONFIG_NAMESPACE, "-o", "json",
        ],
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
    # The reservation image has to run. CDI injects the GPU when the runtime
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    parser.add_argument("--timeout", type=int, default=120)
    args = parser.parse_args()
    if args.kubeconfig:
        os.environ["KUBECONFIG"] = args.kubeconfig

    config = kai_config()
    if config is None:
        raise SystemExit(
            "kai-config is missing. Install Run:ai before configuring GPU reservation."
        )

    if binder_ready(binder_args()):
        print("status=unchanged")
        return

    if runtime_class(config) != RUNTIME_CLASS:
        patch_runtime_class()
    else:
        kubectl(
            [
                "annotate", "config.kai.scheduler", CONFIG_NAME, "-n", CONFIG_NAMESPACE,
                f"workshop.runai.dev/reconcile={int(time.time())}", "--overwrite",
            ]
        )
    deadline = time.time() + args.timeout
    while time.time() < deadline:
        if binder_ready(binder_args()):
            print("status=changed")
            return
        time.sleep(2)
    raise SystemExit("binder is still running with --fake-gpu-nodes")


if __name__ == "__main__":
    main()
