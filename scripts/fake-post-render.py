#!/usr/bin/env python3
"""Keep the simulator separate from the installer-owned NVIDIA operator."""

import sys, yaml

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
        doc["spec"]["template"]["spec"].setdefault("nodeSelector", {})[
            "workshop.runai.dev/compute"
        ] = "real"
    out.append(doc)
yaml.safe_dump_all(out, sys.stdout, sort_keys=False)
