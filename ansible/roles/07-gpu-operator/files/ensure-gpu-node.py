#!/usr/bin/env python3
"""Add the k3d agent that receives the host NVIDIA GPU.

CPU agents stay on fake-gpu-operator. This agent is the only one the NVIDIA
GPU Operator should manage. k3d node create cannot attach devices or host
kernel headers, so the container is recreated with those mounts when they are
missing. The k3s data volumes are kept.
"""

import argparse
import http.client
import json
import os
import socket
import subprocess
import time
from pathlib import Path

HOST_MOUNTS = (
    ("/lib/modules", "/lib/modules"),
    ("/usr/src", "/usr/src"),
    # The k3s node image has no glibc. containerd executes the NVIDIA runtime
    # from this rootfs, and that binary needs the host dynamic linker.
    ("/lib64", "/lib64"),
    ("/lib/x86_64-linux-gnu", "/lib/x86_64-linux-gnu"),
)
NVIDIA_DEVICES = (
    "/dev/nvidia0",
    "/dev/nvidiactl",
    "/dev/nvidia-uvm",
    "/dev/nvidia-uvm-tools",
    "/dev/nvidia-modeset",
)
# The k3s image has no NVIDIA userspace and no ldconfig. The toolkit
# validator runs nvidia-smi from this rootfs, and the NVIDIA runtime hook
# clones /sbin/ldconfig when it starts a GPU container.
NVIDIA_BINARIES = (
    ("/usr/bin/nvidia-smi", "/bin/nvidia-smi"),
    ("/usr/bin/nvidia-smi", "/usr/bin/nvidia-smi"),
    ("/usr/bin/nvidia-persistenced", "/bin/nvidia-persistenced"),
    ("/usr/bin/nvidia-persistenced", "/usr/bin/nvidia-persistenced"),
    ("/usr/bin/nvidia-cuda-mps-control", "/usr/bin/nvidia-cuda-mps-control"),
    ("/usr/bin/nvidia-cuda-mps-server", "/usr/bin/nvidia-cuda-mps-server"),
    ("/sbin/ldconfig", "/sbin/ldconfig"),
    ("/sbin/ldconfig.real", "/sbin/ldconfig.real"),
    ("/usr/sbin/ldconfig", "/usr/sbin/ldconfig"),
    ("/usr/sbin/ldconfig.real", "/usr/sbin/ldconfig.real"),
)
# Labels the kubelet sets on itself when the node registers.
NODE_CLASS_LABELS = (
    "workshop.runai.dev/compute=gpu",
    "svccontroller.k3s.cattle.io/enablelb=false",
)
GPU_PRESENT_LABEL = "nvidia.com/gpu.present=true"
REGISTRATION_LABELS = NODE_CLASS_LABELS + (GPU_PRESENT_LABEL,)
DROPPED_LABEL_PREFIXES = (
    "workshop.runai.dev/compute=",
    "run.ai/simulated-gpu-node-pool=",
    "nvidia.com/gpu.deploy.operands=",
    "nvidia.com/gpu.present=",
)
REMOVED_AFTER_JOIN = (
    "run.ai/simulated-gpu-node-pool-",
    "nvidia.com/gpu.deploy.operands-",
)


class UnixHTTPConnection(http.client.HTTPConnection):
    def __init__(self, path):
        super().__init__("localhost")
        self.unix_path = path

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.connect(self.unix_path)


def docker_api(method, path, payload=None, accept=()):
    body = None if payload is None else json.dumps(payload).encode()
    headers = {"Content-Type": "application/json"} if body is not None else {}
    conn = UnixHTTPConnection("/var/run/docker.sock")
    conn.request(method, path, body=body, headers=headers)
    response = conn.getresponse()
    data = response.read()
    if response.status >= 300 and response.status not in accept:
        raise SystemExit(f"docker {method} {path} failed: {response.status} {data[:800]!r}")
    if not data:
        return None
    return json.loads(data)


def docker_inspect(container):
    return json.loads(subprocess.check_output(["docker", "inspect", container]))[0]


def run(argv):
    subprocess.run(argv, check=True)


def node_name_from_cmd(cmd):
    found = ""
    for arg in cmd or []:
        if isinstance(arg, str) and arg.startswith("--node-name="):
            found = arg.split("=", 1)[1]
    return found


def agents(cluster):
    listing = json.loads(subprocess.check_output(["k3d", "node", "list", "-o", "json"]))
    found = []
    for node in listing:
        if node.get("role") != "agent":
            continue
        if (node.get("runtimeLabels") or {}).get("k3d.cluster") != cluster:
            continue
        found.append(node["name"])
    return found


def kubernetes_name(container):
    info = docker_inspect(container)
    return node_name_from_cmd((info.get("Config") or {}).get("Cmd")), info


def find_container(cluster, node):
    for container in agents(cluster):
        name, info = kubernetes_name(container)
        if name == node:
            return container, info
    return "", None


def os_release_labels(path):
    values = {}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            values[key] = value.strip().strip('"')
    try:
        return (
            f"feature.node.kubernetes.io/system-os_release.ID={values['ID']}",
            f"feature.node.kubernetes.io/system-os_release.VERSION_ID={values['VERSION_ID']}",
        )
    except KeyError as exc:
        raise SystemExit(f"{path} is missing {exc.args[0]}") from exc


def k3s_registration_args(node):
    args = [f"--node-name={node}"]
    args.extend(f"--node-label={label}" for label in REGISTRATION_LABELS)
    args.append("--kubelet-arg=max-pods=250")
    return args


def bind_or_volume(mount):
    target = mount.get("Destination")
    if not target:
        return None
    if mount.get("Type") == "volume":
        return {
            "Type": "volume",
            "Source": mount["Name"],
            "Target": target,
            "ReadOnly": not mount.get("RW", True),
        }
    if mount.get("Type") == "bind":
        return {
            "Type": "bind",
            "Source": mount["Source"],
            "Target": target,
            "ReadOnly": not mount.get("RW", True),
        }
    return None


def missing_requirements(info):
    destinations = {mount.get("Destination") for mount in info.get("Mounts") or []}
    missing = [target for _source, target in HOST_MOUNTS if target not in destinations]
    if "/etc/os-release" not in destinations:
        missing.append("/etc/os-release")
    if "/bin/k3d-entrypoint.sh" not in destinations:
        missing.append("/bin/k3d-entrypoint.sh")
    if "/bin/nvidia-smi" not in destinations and os.path.exists("/usr/bin/nvidia-smi"):
        missing.append("/bin/nvidia-smi")
    if "/sbin/ldconfig" not in destinations and os.path.exists("/sbin/ldconfig"):
        missing.append("/sbin/ldconfig")
    if "/usr/bin/nvidia-cuda-mps-control" not in destinations and os.path.exists("/usr/bin/nvidia-cuda-mps-control"):
        missing.append("/usr/bin/nvidia-cuda-mps-control")
    devices = {device.get("PathInContainer") for device in (info.get("HostConfig") or {}).get("Devices") or []}
    # Privileged k3d nodes already see host device nodes. A recorded device is
    # enough when the node file is not visible yet.
    if "/dev/nvidia0" not in devices:
        missing.append("/dev/nvidia0")
    return missing


def mount_spec(info, os_release):
    mounts = []
    seen = set()
    for mount in info.get("Mounts") or []:
        converted = bind_or_volume(mount)
        if not converted or converted["Target"] in seen:
            continue
        mounts.append(converted)
        seen.add(converted["Target"])
    for source, target in HOST_MOUNTS:
        if target in seen:
            continue
        mounts.append({"Type": "bind", "Source": source, "Target": target, "ReadOnly": True})
        seen.add(target)
    if "/etc/os-release" not in seen:
        mounts.append({
            "Type": "bind",
            "Source": os.path.abspath(os_release),
            "Target": "/etc/os-release",
            "ReadOnly": True,
        })
        seen.add("/etc/os-release")
    for source, target in NVIDIA_BINARIES:
        if target in seen or not os.path.exists(source):
            continue
        mounts.append({"Type": "bind", "Source": source, "Target": target, "ReadOnly": True})
        seen.add(target)
    return mounts


def original_mounts(info):
    mounts = []
    for mount in info.get("Mounts") or []:
        converted = bind_or_volume(mount)
        if converted:
            mounts.append(converted)
    return mounts


def device_spec(info):
    devices = []
    seen = set()
    for device in (info.get("HostConfig") or {}).get("Devices") or []:
        path = device.get("PathInContainer")
        if not path or path in seen:
            continue
        devices.append({
            "PathOnHost": device.get("PathOnHost") or path,
            "PathInContainer": path,
            "CgroupPermissions": device.get("CgroupPermissions") or "rwm",
        })
        seen.add(path)
    for path in NVIDIA_DEVICES:
        if path in seen or not os.path.exists(path):
            continue
        devices.append({"PathOnHost": path, "PathInContainer": path, "CgroupPermissions": "rwm"})
        seen.add(path)
    return devices


def sanitize_cmd(cmd, node):
    """Drop labels copied from a CPU agent. k3s keeps the last value of a label."""
    kept = []
    for arg in cmd or []:
        if not isinstance(arg, str) or arg in kept:
            continue
        if arg.startswith("--node-name=") and arg != f"--node-name={node}":
            continue
        if arg.startswith("--node-label="):
            value = arg.split("=", 1)[1]
            if value.startswith(DROPPED_LABEL_PREFIXES):
                continue
        kept.append(arg)
    for arg in k3s_registration_args(node):
        if arg not in kept:
            kept.append(arg)
    return kept


def create_payload(info, mounts, devices, node):
    config = info["Config"]
    host = info["HostConfig"]
    networks = (info.get("NetworkSettings") or {}).get("Networks") or {}
    custom = [name for name in networks if name != "bridge"]
    network_mode = custom[0] if custom else (host.get("NetworkMode") or "bridge")
    endpoints = {}
    for name in custom or ([] if network_mode == "bridge" else [network_mode]):
        endpoints[name] = {}
    payload = {
        "Image": config["Image"],
        "Env": config.get("Env") or [],
        "Cmd": sanitize_cmd(config.get("Cmd") or [], node),
        "Labels": config.get("Labels") or {},
        "Hostname": config.get("Hostname") or "",
        "User": config.get("User") or "",
        "WorkingDir": config.get("WorkingDir") or "",
        "Tty": bool(config.get("Tty")),
        "OpenStdin": bool(config.get("OpenStdin")),
        "StdinOnce": bool(config.get("StdinOnce")),
        "AttachStdin": False,
        "AttachStdout": False,
        "AttachStderr": False,
        "ExposedPorts": config.get("ExposedPorts") or {},
        "HostConfig": {
            "Mounts": mounts,
            "Devices": devices,
            "Privileged": True,
            "RestartPolicy": host.get("RestartPolicy") or {"Name": "unless-stopped"},
            "NetworkMode": network_mode,
            "Runtime": host.get("Runtime") or "runc",
            "CgroupnsMode": host.get("CgroupnsMode") or "private",
            "LogConfig": host.get("LogConfig") or {"Type": "json-file", "Config": {}},
            "ShmSize": host.get("ShmSize") or 67108864,
        },
        "NetworkingConfig": {"EndpointsConfig": endpoints},
    }
    if config.get("Entrypoint"):
        payload["Entrypoint"] = config["Entrypoint"]
    if host.get("SecurityOpt"):
        payload["HostConfig"]["SecurityOpt"] = host["SecurityOpt"]
    return payload


def capture_entrypoints(container, cluster, entrypoint_dir):
    """k3d writes its entrypoint scripts into the container layer, not the image."""
    os.makedirs(entrypoint_dir, exist_ok=True)
    sources = [container, *[name for name in agents(cluster) if name != container]]
    for source in sources:
        result = subprocess.run(
            ["docker", "exec", source, "sh", "-c", "ls /bin/k3d-entrypoint*.sh"],
            text=True, capture_output=True,
        )
        if result.returncode != 0 or not result.stdout.strip():
            continue
        mounts = []
        for path in result.stdout.split():
            host = os.path.join(entrypoint_dir, os.path.basename(path))
            subprocess.run(["docker", "cp", f"{source}:{path}", host], check=True)
            os.chmod(host, 0o755)
            mounts.append({"Type": "bind", "Source": host, "Target": path, "ReadOnly": True})
        return mounts
    raise SystemExit("could not copy k3d entrypoint scripts from a running node")


def dedupe_mounts(mounts):
    seen = set()
    unique = []
    for mount in mounts:
        target = mount.get("Target")
        if not target or target in seen:
            continue
        seen.add(target)
        unique.append(mount)
    return unique


def recreate(container, info, node, cluster, entrypoint_dir, os_release):
    print(f"recreating {container} with host GPU devices and kernel headers")
    mounts = dedupe_mounts(mount_spec(info, os_release) + capture_entrypoints(container, cluster, entrypoint_dir))
    payload = create_payload(info, mounts, device_spec(info), node)
    docker_api("POST", f"/containers/{container}/stop?t=20", accept=(304,))
    docker_api("DELETE", f"/containers/{container}?v=false")
    # The recreated container has a new kubelet password. Drop the old node
    # record so the server accepts the new password.
    subprocess.run(
        ["kubectl", "delete", "node", node, "--ignore-not-found", "--wait=true"],
        check=True,
    )
    try:
        docker_api("POST", f"/containers/create?name={container}", payload)
        docker_api("POST", f"/containers/{container}/start")
    except SystemExit as exc:
        print(f"new {container} failed; restoring the previous container")
        print(exc)
        try:
            docker_api("DELETE", f"/containers/{container}?force=1")
        except SystemExit:
            pass
        devices = []
        for device in (info.get("HostConfig") or {}).get("Devices") or []:
            devices.append({
                "PathOnHost": device.get("PathOnHost"),
                "PathInContainer": device.get("PathInContainer"),
                "CgroupPermissions": device.get("CgroupPermissions") or "rwm",
            })
        entrypoints = [mount for mount in mounts if mount["Target"].startswith("/bin/k3d-entrypoint")]
        docker_api(
            "POST",
            f"/containers/create?name={container}",
            create_payload(info, dedupe_mounts(original_mounts(info) + entrypoints), devices, node),
        )
        docker_api("POST", f"/containers/{container}/start")
        raise SystemExit(f"kept the previous {container}; GPU mounts were not applied") from exc


def create_node(cluster, node, image):
    print(f"creating {node}")
    run(["kubectl", "delete", "node", node, "--ignore-not-found", "--wait=true"])
    command = [
        "k3d", "node", "create", node,
        "--cluster", cluster,
        "--role", "agent",
        "--image", image,
    ]
    for arg in k3s_registration_args(node):
        command.extend(["--k3s-arg", arg])
    command.extend(["--timeout", "15m", "--wait"])
    run(command)


def label_node(node, os_release):
    run([
        "kubectl", "label", "node", node,
        *NODE_CLASS_LABELS,
        *os_release_labels(os_release),
        *REMOVED_AFTER_JOIN,
        "--overwrite",
    ])


def wait_api():
    last = ""
    for _ in range(90):
        result = subprocess.run(
            ["kubectl", "get", "--raw", "/readyz"],
            text=True, capture_output=True,
        )
        if result.returncode == 0:
            return
        last = (result.stderr or result.stdout or "unreachable").strip().splitlines()
        last = last[-1] if last else "unreachable"
        time.sleep(2)
    raise SystemExit(f"Kubernetes API is not reachable: {last}")


def wait_ready(node):
    for _ in range(90):
        result = subprocess.run(
            ["kubectl", "get", "node", node, "-o", "jsonpath={.status.conditions[?(@.type=='Ready')].status}"],
            text=True, capture_output=True,
        )
        if result.returncode == 0 and result.stdout.strip() == "True":
            return
        time.sleep(2)
    raise SystemExit(f"{node} did not become Ready")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cluster", required=True)
    parser.add_argument("--node", required=True)
    parser.add_argument("--image", required=True)
    parser.add_argument("--kubeconfig", required=True)
    parser.add_argument("--os-release", required=True)
    parser.add_argument("--state-dir", default="/var/lib/runai-oss-lab")
    args = parser.parse_args()
    os.environ["KUBECONFIG"] = args.kubeconfig
    wait_api()
    os_release = str(Path(args.os_release).resolve())
    if not os.path.isfile(os_release):
        raise SystemExit(f"os-release file not found: {os_release}")
    entrypoint_dir = os.path.join(args.state_dir, "k3d-entrypoints")
    if not os.path.exists("/dev/nvidia0"):
        raise SystemExit("/dev/nvidia0 is missing. This lab needs a VM with one NVIDIA GPU.")
    if not os.path.exists("/dev/nvidia-modeset"):
        raise SystemExit("/dev/nvidia-modeset is missing. Install the NVIDIA userspace first.")
    changed = False
    container, info = find_container(args.cluster, args.node)
    if not container:
        create_node(args.cluster, args.node, args.image)
        changed = True
        container, info = find_container(args.cluster, args.node)
        if not container:
            raise SystemExit(f"{args.node} was created but k3d did not list it")
    if missing_requirements(info):
        recreate(container, info, args.node, args.cluster, entrypoint_dir, os_release)
        changed = True
        _, info = kubernetes_name(container)
        still = missing_requirements(info)
        if still:
            raise SystemExit(f"{container} is still missing {still}")
    wait_ready(args.node)
    label_node(args.node, os_release)
    print("status=changed" if changed else "status=unchanged")


if __name__ == "__main__":
    main()
