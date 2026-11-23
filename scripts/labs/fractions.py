#!/usr/bin/env python3
import json, sys

ns, queue, name, mode, image = sys.argv[1:]
doc = {
    "apiVersion": "v1",
    "kind": "Pod",
    "metadata": {
        "name": name,
        "namespace": ns,
        "labels": {
            "runai/queue": queue,
            "kai.scheduler/queue": queue,
            "workshop.runai.dev/exercise": "fractions",
        },
        "annotations": {
            "nvidia.com/container.probe.gpu-memory.request": "2Gi",
            "nvidia.com/container.probe.gpu-memory.limit": "2Gi",
        },
    },
    "spec": {
        "schedulerName": "runai-scheduler",
        "runtimeClassName": "nvidia",
        "nodeSelector": {"workshop.runai.dev/compute": "real"},
        "restartPolicy": "Never",
        "containers": [
            {
                "name": "probe",
                "image": image,
                "command": [
                    "bash",
                    "-ec",
                    "nvcc /src/probe.cu -o /tmp/probe && exec /tmp/probe "
                    + ("overflow" if mode == "overflow" else ""),
                ],
                "resources": {
                    "requests": {"cpu": "500m", "memory": "512Mi"},
                    "limits": {"memory": "2Gi"},
                },
                "volumeMounts": [
                    {"name": "source", "mountPath": "/src", "readOnly": True}
                ],
            }
        ],
        "volumes": [{"name": "source", "configMap": {"name": "lab-cuda-probe"}}],
    },
}
json.dump(doc, sys.stdout)
