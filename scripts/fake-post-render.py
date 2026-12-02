#!/usr/bin/env python3
"""Shape fake-gpu-operator for a lab that does not install NVIDIA GPU Operator.

Drop the placeholder operator, ClusterPolicy, DaemonSets, and rendered CRDs.
Keep simulator controllers on the real node. The chart hard-codes a private
gcr-secret pull secret; public GHCR images do not need it.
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

out = []
for doc in yaml.safe_load_all(sys.stdin):
    if not doc:
        continue
    kind = doc.get("kind")
    name = doc.get("metadata", {}).get("name")
    if kind == "Deployment" and name == "gpu-operator":
        continue
    if kind in ("ClusterPolicy", "DaemonSet"):
        continue
    if kind == "CustomResourceDefinition":
        continue
    if kind in ("Deployment", "StatefulSet"):
        pod = _pod_spec(doc)
        if pod is not None:
            pod.setdefault("nodeSelector", {})["workshop.runai.dev/compute"] = "real"
            _drop_private_pull_secret(pod)
    out.append(doc)
yaml.safe_dump_all(out, sys.stdout, sort_keys=False)
