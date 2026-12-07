#!/usr/bin/env python3
"""Restart the physical k3d node after the NVIDIA runtime drop-in is written.

The toolkit leaves 99-nvidia.toml in K3s's containerd drop-in directory and
does not signal containerd, because a SIGHUP shuts the embedded daemon down.
K3s imports that directory the next time the node starts. Until then the
nvidia RuntimeClass cannot create a pod sandbox and the device plugin never
advertises nvidia.com/gpu.
"""

import argparse
import os
import subprocess
import time

DROP_IN = "/var/lib/rancher/k3s/agent/etc/containerd/config-v3.toml.d/99-nvidia.toml"
CONFIG = "/var/lib/rancher/k3s/agent/etc/containerd/config.toml"
RUNTIME = "runtimes.nvidia"


def run(argv, check=True):
    result = subprocess.run(argv, text=True, capture_output=True)
    if check and result.returncode != 0:
        detail = (result.stderr or result.stdout).strip()
        raise SystemExit(detail or f"command failed: {' '.join(argv)}")
    return result


def container_for(node):
    name = f"k3d-{node}-0"
    if run(["docker", "inspect", name], check=False).returncode != 0:
        raise SystemExit(f"k3d container {name} was not found")
    return name


def file_contains(container, path, needle):
    result = run(["docker", "exec", container, "grep", "-q", needle, path], check=False)
    return result.returncode == 0


def file_exists(container, path):
    result = run(["docker", "exec", container, "test", "-f", path], check=False)
    return result.returncode == 0


def wait_ready(node, kubeconfig):
    kubectl = ["kubectl"]
    if kubeconfig:
        kubectl.extend(["--kubeconfig", kubeconfig])
    for _ in range(90):
        result = run(
            kubectl + ["get", "node", node, "-o", "jsonpath={.status.conditions[?(@.type=='Ready')].status}"],
            check=False,
        )
        if result.returncode == 0 and result.stdout.strip() == "True":
            return
        time.sleep(2)
    raise SystemExit(f"{node} did not become Ready after the runtime reload")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", default=os.environ.get("GPU_NODE_NAME", "lab-gpu-1"))
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    args = parser.parse_args()
    container = container_for(args.node)
    if file_contains(container, CONFIG, RUNTIME):
        print("status=unchanged")
        return
    if not file_exists(container, DROP_IN):
        raise SystemExit(f"{container} has no NVIDIA runtime drop-in at {DROP_IN}")
    print(f"restarting {container} so K3s imports the NVIDIA runtime")
    run(["docker", "restart", container])
    wait_ready(args.node, args.kubeconfig)
    if not file_contains(container, CONFIG, RUNTIME):
        raise SystemExit(f"{container} restarted but {CONFIG} still has no {RUNTIME}")
    print("status=changed")


if __name__ == "__main__":
    main()
