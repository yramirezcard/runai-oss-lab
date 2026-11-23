#!/usr/bin/env python3
"""Render the existing installer config into a private, learner-owned workspace."""

import os, sys, pathlib, yaml

root = pathlib.Path(__file__).resolve().parents[1]
cfg = yaml.safe_load((root / "config.yaml").read_text())
cfg["controlPlane"]["domain"] = os.environ["RUNAI_DOMAIN"]
cfg["controlPlane"]["version"] = os.environ["RUNAI_VERSION"]
cfg["cluster"]["version"] = os.environ["RUNAI_VERSION"]
cfg["cluster"]["inference"]["wildcardDomain"] = "*." + os.environ["RUNAI_DOMAIN"]
cfg["prerequisites"]["gpuOperator"]["version"] = os.environ["GPU_OPERATOR_VERSION"]
affinity = {
    "nodeAffinity": {
        "requiredDuringSchedulingIgnoredDuringExecution": {
            "nodeSelectorTerms": [
                {
                    "matchExpressions": [
                        {
                            "key": "workshop.runai.dev/compute",
                            "operator": "In",
                            "values": ["real"],
                        }
                    ]
                }
            ]
        }
    }
}
for key in ["controlPlane", "cluster"]:
    cfg[key].setdefault("customHelmValues", {})["global.affinity"] = affinity
# K3s uses a nonstandard CRI socket; fractiond needs it for retroactive enforcement.
cfg["cluster"].setdefault("customHelmValues", {})[
    "kai-resource-management.kai-scheduler.gpu-fractioning.fractioningAgent.criSocketPath"
] = "/run/k3s/containerd/containerd.sock"
out = pathlib.Path(sys.argv[1])
out.write_text(yaml.safe_dump(cfg, sort_keys=False))
out.chmod(0o600)
