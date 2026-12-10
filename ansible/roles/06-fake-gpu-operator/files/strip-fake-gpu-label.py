#!/usr/bin/env python3
"""Keep fake-gpu-operator from switching the KAI binder into fake reservation mode.

Any node labeled run.ai/fake.gpu=true makes the binder start every GPU
reservation pod as `ubuntu sleep infinity`. That pod never writes
run.ai/reserve_for_gpu_index, so a fractional workload cannot bind, including
one aimed at the physical GPU. Apply this before the Run:ai installer starts
the binder. 09-runai then configures reservation on the physical GPU.
"""

import argparse
import json
import os
import subprocess
from pathlib import Path

FAKE_GPU_LABEL = "run.ai/fake.gpu"
POLICY_NAME = "strip-runai-fake-gpu-label"


def kubectl(argv, check=True):
    result = subprocess.run(["kubectl", *argv], text=True, capture_output=True)
    if check and result.returncode != 0:
        raise SystemExit(result.stderr.strip() or result.stdout.strip())
    return result


def nodes():
    result = kubectl(["get", "nodes", "-o", "json"], check=False)
    if result.returncode != 0 or not result.stdout.strip():
        return []
    try:
        return json.loads(result.stdout)["items"]
    except json.JSONDecodeError:
        return []


def strip_existing_labels():
    changed = False
    for node in nodes():
        labels = node["metadata"].get("labels") or {}
        if labels.get("workshop.runai.dev/compute") != "cpu":
            continue
        if labels.get(FAKE_GPU_LABEL) != "true":
            continue
        name = node["metadata"]["name"]
        kubectl(["label", "node", name, f"{FAKE_GPU_LABEL}-"])
        changed = True
        print(f"{name} removed {FAKE_GPU_LABEL}")
    return changed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    parser.add_argument(
        "--policy",
        default=str(Path(__file__).resolve().parent / "strip-fake-gpu-label.yaml"),
        help="MutatingAdmissionPolicy that strips the fake GPU label",
    )
    args = parser.parse_args()
    if args.kubeconfig:
        os.environ["KUBECONFIG"] = args.kubeconfig

    policy = Path(args.policy)
    if not policy.is_file():
        raise SystemExit(f"policy file not found: {policy}")

    changed = False
    before = kubectl(["get", "mutatingadmissionpolicy", POLICY_NAME], check=False)
    kubectl(["apply", "-f", str(policy)])
    if before.returncode != 0:
        changed = True
    if strip_existing_labels():
        changed = True
    print("status=changed" if changed else "status=unchanged")


if __name__ == "__main__":
    main()
