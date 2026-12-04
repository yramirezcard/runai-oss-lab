#!/usr/bin/env python3
"""Make the k3d agents match the three real worker names.

Creates any missing agent, then deletes agents whose Kubernetes node name is
not one of those workers. KWOK nodes are not k3d containers and are left alone.
"""

import argparse
import json
import os
import subprocess
import sys


def run(argv):
    subprocess.run(argv, check=True)


def name_from_args(args):
    # k3d copies the source node's flags, then appends --k3s-arg. k3s uses the
    # last --node-name, so the copied name must not win.
    found = ""
    for arg in args or []:
        if isinstance(arg, str) and arg.startswith("--node-name="):
            found = arg.split("=", 1)[1]
    return found


def node_name(node):
    # k3d's Node.Cmd has no JSON tag, and node list leaves extraArgs empty.
    # The container command is the copy that still contains --node-name.
    found = name_from_args(node.get("Cmd") or node.get("cmd"))
    if found:
        return found
    found = name_from_args(node.get("extraArgs") or node.get("Args"))
    if found:
        return found
    container = node.get("name") or ""
    if not container:
        return ""
    raw = subprocess.check_output(
        ["docker", "inspect", "--format", "{{json .Config.Cmd}}", container],
        text=True,
    )
    return name_from_args(json.loads(raw))


def cluster_nodes(cluster, roles):
    listing = json.loads(subprocess.check_output(["k3d", "node", "list", "-o", "json"]))
    selected = []
    for node in listing:
        if node.get("role") not in roles:
            continue
        if (node.get("runtimeLabels") or {}).get("k3d.cluster") != cluster:
            continue
        selected.append(node)
    return selected


def agents(cluster):
    return cluster_nodes(cluster, {"agent"})


def require_api(kubeconfig):
    if not os.path.isfile(kubeconfig):
        raise SystemExit(f"kubeconfig not found: {kubeconfig}")
    subprocess.run(
        ["kubectl", "--kubeconfig", kubeconfig, "--request-timeout=10s", "get", "--raw=/readyz"],
        check=True,
    )


def claimed_names(nodes):
    claimed = {}
    for node in nodes:
        name = node_name(node)
        if not name:
            raise SystemExit(f"{node['name']} has no --node-name; refusing to continue")
        if name in claimed:
            raise SystemExit(
                f"{node['name']} and {claimed[name]} both claim Kubernetes node {name}; refusing to delete"
            )
        claimed[name] = node["name"]
    return claimed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cluster", required=True)
    parser.add_argument("--image", required=True)
    parser.add_argument("--kubeconfig", required=True)
    parser.add_argument("--worker", action="append", required=True)
    parser.add_argument("--keep", action="append", default=[])
    args = parser.parse_args()
    os.environ["KUBECONFIG"] = args.kubeconfig
    wanted = list(dict.fromkeys(args.worker))
    keep = set(args.keep)
    changed = False
    require_api(args.kubeconfig)

    present = claimed_names(agents(args.cluster))
    for worker in wanted:
        if present.get(worker):
            continue
        print(f"creating {worker}")
        # The previous kubelet password stays in the datastore until the node
        # object is gone. Delete it before the new container registers.
        run([
            "kubectl", "--kubeconfig", args.kubeconfig, "delete", "node", worker,
            "--ignore-not-found", "--wait=true",
        ])
        run(
            [
                "k3d",
                "node",
                "create",
                worker,
                "--cluster",
                args.cluster,
                "--role",
                "agent",
                "--image",
                args.image,
                "--k3s-arg",
                f"--node-name={worker}",
                "--k3s-arg",
                "--node-label=workshop.runai.dev/compute=real",
                "--k3s-arg",
                "--node-label=svccontroller.k3s.cattle.io/enablelb=false",
                "--k3s-arg",
                "--node-label=nvidia.com/gpu.present=true",
                "--k3s-arg",
                "--node-label=run.ai/simulated-gpu-node-pool=lab",
                "--k3s-arg",
                "--node-label=nvidia.com/gpu.deploy.operands=false",
                "--k3s-arg",
                "--kubelet-arg=max-pods=250",
                "--timeout",
                "15m",
                "--wait",
            ]
        )
        changed = True

    require_api(args.kubeconfig)
    claimed = claimed_names(agents(args.cluster))
    for name, container in claimed.items():
        if name in wanted or name in keep:
            continue
        print(f"deleting {container} ({name})")
        run(["k3d", "node", "delete", container])
        changed = True

    kept = set(claimed_names(cluster_nodes(args.cluster, {"server", "agent"})))
    listed = json.loads(subprocess.check_output(
        ["kubectl", "--kubeconfig", args.kubeconfig, "get", "nodes", "-o", "json"],
        text=True,
    ))
    for item in listed["items"]:
        meta = item["metadata"]
        name = meta["name"]
        if name in kept:
            continue
        annotations = meta.get("annotations") or {}
        labels = meta.get("labels") or {}
        if annotations.get("kwok.x-k8s.io/node") == "fake" or labels.get("type") == "kwok":
            continue
        print(f"deleting stale node {name}")
        run(["kubectl", "--kubeconfig", args.kubeconfig, "delete", "node", name, "--wait=true"])
        changed = True

    print("status=changed" if changed else "status=unchanged")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        print(f"command failed: {exc.cmd}", file=sys.stderr)
        raise SystemExit(exc.returncode)
