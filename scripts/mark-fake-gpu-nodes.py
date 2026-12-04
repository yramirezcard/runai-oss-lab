#!/usr/bin/env python3
"""Tell Run:ai that the fake GPU nodes are schedulable.

Run:ai marks a node Missing Prerequisites when nvidia.com/gpu.present=true
and gpu-fractioning.nvidia.com/Ready is not True. The fractioning daemons
run only on the physical node. The CPU nodes keep fake-gpu-operator, so this
records the condition the UI reads. It does not start fractiond there.
"""

import argparse
import datetime
import json
import os
import subprocess

CONDITION = "gpu-fractioning.nvidia.com/Ready"
REASON = "FakeGpuOperator"
MESSAGE = (
    "CPU node advertises fake GPUs. GPU fractioning runs on the physical node."
)


def kubectl(argv, check=True):
    result = subprocess.run(["kubectl", *argv], text=True, capture_output=True)
    if check and result.returncode != 0:
        raise SystemExit(result.stderr.strip() or result.stdout.strip())
    return result


def ready(node):
    for condition in node.get("status", {}).get("conditions") or []:
        if condition.get("type") == CONDITION and condition.get("status") == "True":
            return True
    return False


def patch(name):
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    body = {
        "status": {
            "conditions": [
                {
                    "type": CONDITION,
                    "status": "True",
                    "reason": REASON,
                    "message": MESSAGE,
                    "lastHeartbeatTime": now,
                    "lastTransitionTime": now,
                }
            ]
        }
    }
    result = kubectl(
        [
            "patch",
            "node",
            name,
            "--subresource=status",
            "--type=strategic",
            "-p",
            json.dumps(body),
        ]
    )
    return result.stdout.strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    args = parser.parse_args()
    if args.kubeconfig:
        os.environ["KUBECONFIG"] = args.kubeconfig
    nodes = json.loads(kubectl(["get", "nodes", "-o", "json"]).stdout)["items"]
    changed = False
    for node in nodes:
        labels = node["metadata"].get("labels") or {}
        if labels.get("workshop.runai.dev/compute") != "real":
            continue
        if labels.get("nvidia.com/gpu.present") != "true":
            continue
        name = node["metadata"]["name"]
        if ready(node):
            print(f"{name} status=unchanged")
            continue
        patch(name)
        changed = True
        print(f"{name} status=changed")
    if not changed:
        print("status=unchanged")


if __name__ == "__main__":
    main()
