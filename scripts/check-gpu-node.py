#!/usr/bin/env python3
"""Wait until the physical node advertises the real GPU, then run nvidia-smi."""

import json
import os
import subprocess
import time

NODE = os.environ.get("GPU_NODE_NAME", "lab-gpu-1")
NAMESPACE = "gpu-operator"
POD = "lab-physical-smi"
IMAGE = os.environ.get(
    "GPU_SMOKE_IMAGE",
    "nvidia/cuda:12.0.0-base-ubuntu22.04",
)


def kubectl(argv, check=True):
    result = subprocess.run(["kubectl", *argv], text=True, capture_output=True)
    if check and result.returncode != 0:
        raise SystemExit(result.stderr.strip() or result.stdout.strip())
    return result


def node_gpu():
    result = kubectl(["get", "node", NODE, "-o", "json"], check=False)
    if result.returncode != 0:
        return None
    node = json.loads(result.stdout)
    labels = node["metadata"].get("labels") or {}
    gpu = (node.get("status") or {}).get("allocatable", {}).get("nvidia.com/gpu")
    return labels, gpu


def ready():
    found = node_gpu()
    if not found:
        return False
    labels, gpu = found
    try:
        count = int(gpu or "0")
    except ValueError:
        count = 0
    return (
        count >= 1
        and labels.get("workshop.runai.dev/compute") == "physical"
        and labels.get("run.ai/simulated-gpu-node-pool") in (None, "")
        and labels.get("nvidia.com/gpu.deploy.operands") != "false"
        and labels.get("nvidia.com/gpu.present") == "true"
    )


def smoke():
    kubectl(["delete", "pod", POD, "-n", NAMESPACE, "--ignore-not-found", "--wait=true"])
    manifest = f"""
apiVersion: v1
kind: Pod
metadata:
  name: {POD}
  namespace: {NAMESPACE}
spec:
  restartPolicy: Never
  runtimeClassName: nvidia
  nodeSelector:
    workshop.runai.dev/compute: physical
  containers:
    - name: smi
      image: {IMAGE}
      imagePullPolicy: IfNotPresent
      command: ["nvidia-smi", "-L"]
      resources:
        limits:
          nvidia.com/gpu: "1"
"""
    applied = subprocess.run(["kubectl", "apply", "-f", "-"], input=manifest, text=True, capture_output=True)
    if applied.returncode != 0:
        raise SystemExit(applied.stderr.strip())
    deadline = time.time() + 480
    while time.time() < deadline:
        phase = kubectl(
            ["get", "pod", POD, "-n", NAMESPACE, "-o", "jsonpath={.status.phase}"],
            check=False,
        ).stdout.strip()
        if phase == "Succeeded":
            logs = kubectl(["logs", POD, "-n", NAMESPACE]).stdout
            if "GPU" not in logs:
                raise SystemExit(f"nvidia-smi produced no GPU line:\n{logs}")
            print(logs.strip())
            kubectl(["delete", "pod", POD, "-n", NAMESPACE, "--wait=true"])
            return
        if phase == "Failed":
            logs = kubectl(["logs", POD, "-n", NAMESPACE], check=False).stdout
            describe = kubectl(["describe", "pod", POD, "-n", NAMESPACE], check=False).stdout
            raise SystemExit(f"smoke pod failed\n{logs}\n{describe[-2000:]}")
        time.sleep(5)
    describe = kubectl(["describe", "pod", POD, "-n", NAMESPACE], check=False).stdout
    raise SystemExit(f"smoke pod did not finish\n{describe[-2000:]}")


def main():
    for _ in range(360):
        if ready():
            break
        time.sleep(5)
    else:
        found = node_gpu()
        raise SystemExit(f"FAIL: {NODE} did not advertise a physical GPU: {found}")
    smoke()
    print(f"PASS: {NODE} runs nvidia-smi on the physical GPU")


if __name__ == "__main__":
    main()
