#!/usr/bin/env python3
"""Generate persistent simulated workloads; queue/namespace are explicit arguments."""

import sys, json

mode, ns, queue = sys.argv[1:]
replicas = {"borrow": 3, "reclaim": 1, "gang-blocked": 4, "gang-fit": 3, "preempt-fill": 2, "preempt-high": 1}[mode]
name = {
    "preempt-fill": "lab-preempt-train",
    "preempt-high": "lab-preempt-inference",
    "borrow": "lab-borrow",
    "reclaim": "lab-reclaim",
    "gang-blocked": "lab-gang",
    "gang-fit": "lab-gang",
}[mode]
metadata = {
    "name": name,
    "namespace": ns,
    "labels": {"workshop.runai.dev/exercise": "scheduling"},
}
template = {
    "metadata": {
        "labels": {
            "app": name,
            "runai/queue": queue,
            "kai.scheduler/queue": queue,
            "workshop.runai.dev/exercise": "scheduling",
        }
    },
    "spec": {
        "schedulerName": "runai-scheduler",
        "priorityClassName": "inference" if mode == "preempt-high" else "train",
        "nodeSelector": {"workshop.runai.dev/compute": "simulated"},
        "tolerations": [
            {
                "key": "kwok.x-k8s.io/node",
                "operator": "Equal",
                "value": "fake",
                "effect": "NoSchedule",
            }
        ],
        "containers": [
            {
                "name": "occupy",
                "image": "registry.k8s.io/pause:3.10",
                "resources": {
                    "requests": {"cpu": "100m", "memory": "64Mi"},
                    "limits": {"nvidia.com/gpu": 3},
                },
            }
        ],
    },
}
if mode.startswith("gang"):
    metadata["annotations"] = {"kai.scheduler/batch-min-member": str(replicas)}
    template["spec"]["restartPolicy"] = "Never"
    doc = {
        "apiVersion": "batch/v1",
        "kind": "Job",
        "metadata": metadata,
        "spec": {
            "parallelism": replicas,
            "completions": replicas,
            "backoffLimit": 0,
            "template": template,
        },
    }
else:
    doc = {
        "apiVersion": "apps/v1",
        "kind": "Deployment",
        "metadata": metadata,
        "spec": {
            "replicas": replicas,
            "selector": {"matchLabels": {"app": name}},
            "template": template,
        },
    }
json.dump(doc, sys.stdout)
