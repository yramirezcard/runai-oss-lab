#!/usr/bin/env python3
"""Shape fake-gpu-operator for this lab.

The chart hard-codes a gcr-secret pull secret and has no node placement for
its controllers. KWOK nodes advertise large CPU and memory, so an unpinned
controller can be scheduled there and never start. This renderer removes that
pull secret, drops the zero-replica gpu-operator placeholder, and pins
Deployments and StatefulSets to a real k3d node.

The device-plugin DaemonSet stays on the lab nodes. The nvidia-dcgm-exporter
DaemonSet stays too and is pinned to workshop.runai.dev/compute=real, because
KWOK nodes also carry nvidia.com/gpu.deploy.dcgm-exporter=true and must not
run it. That exporter writes nvidia.com/gpu.count, gpu.product, and
gpu.memory on the node it runs on, which the Run:ai UI reads. The KWOK
exporter deployment is dropped: it writes nvidia.com/gpu.present=true onto
the simulated nodes, and this lab keeps those nodes hidden.
"""

import sys, yaml

def _pod_spec(doc):
    spec = doc.get("spec", {})
    template = spec.get("template", {})
    pod = template.get("spec")
    return pod if isinstance(pod, dict) else None

def _drop_private_pull_secret(pod):
    secrets = pod.get("imagePullSecrets")
    if not isinstance(secrets, list):
        return
    kept = [item for item in secrets if not (isinstance(item, dict) and item.get("name") == "gcr-secret")]
    if kept:
        pod["imagePullSecrets"] = kept
    else:
        pod.pop("imagePullSecrets", None)

def _keep(doc):
    kind = doc.get("kind")
    name = doc.get("metadata", {}).get("name") or ""
    if kind == "Deployment" and name in ("gpu-operator", "nvidia-dcgm-exporter-kwok"):
        return False
    if kind in ("ClusterPolicy", "CustomResourceDefinition"):
        return False
    if kind == "DaemonSet" and name not in ("device-plugin", "nvidia-dcgm-exporter"):
        return False
    return True

out = []
for doc in yaml.safe_load_all(sys.stdin):
    if not doc or not _keep(doc):
        continue
    kind = doc.get("kind")
    pod = _pod_spec(doc)
    if pod is not None:
        _drop_private_pull_secret(pod)
        if kind in ("Deployment", "StatefulSet") or (
            kind == "DaemonSet" and doc.get("metadata", {}).get("name") == "nvidia-dcgm-exporter"
        ):
            pod.setdefault("nodeSelector", {})["workshop.runai.dev/compute"] = "real"
    out.append(doc)
yaml.safe_dump_all(out, sys.stdout, sort_keys=False)
