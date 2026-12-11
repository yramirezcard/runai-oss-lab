#!/usr/bin/env python3
"""Create the workshop node pools, projects, and sample workloads.

Learners have not signed in, so no application client id or secret exists.
The installer stores the platform admin username on the tenants-manager
ConfigMap and the password in a runai-backend Secret. This script exchanges
that password for an access token and submits the control-plane API.

The thirteen sample trainings are listed below. Their GPU totals map
onto the fake-gpu quotas by size:

  project 1,  4 GPU  -> llm
  project 2, 12 GPU  -> image-generation
  project 3, 10 GPU  -> voice-to-text
  project 4,  4 GPU  -> text-to-voice

interns keeps one GPU on the real-gpu pool and runs a 0.5 GPU workspace so
the physical GPU is used for the fractioning lesson while half a GPU stays
free. Projects receive quota only on that one pool and use the same pool as
defaultNodePools: the training projects default to fake-gpu, and interns
defaults to real-gpu. GPU limit -1 with a positive over-quota weight allows
over-quota. The control plane still stores a zero-GPU row for every other
pool, including default. Each workload also names its pool.
"""

import argparse
import base64
import json
import os
import ssl
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

LABEL_KEY = "workshop.runai.dev/compute"
BACKEND_NAMESPACE = "runai-backend"
ADMIN_CONFIGMAP = "runai-backend-tenants-manager"
ADMIN_SECRET = "runai-backend-gen-tenants-manager"
IMAGE = "runai.jfrog.io/demo/quickstart-demo"
UTILIZATION = "86-96"
WORKSPACE_ENVIRONMENT = "jupyter-scipy"

NODE_POOLS = (
    {"name": "fake-gpu", "label_value": "cpu"},
    {"name": "real-gpu", "label_value": "gpu"},
)

PROJECTS = (
    {"name": "image-generation", "pool": "fake-gpu", "gpu": 12},
    {"name": "llm", "pool": "fake-gpu", "gpu": 4},
    {"name": "text-to-voice", "pool": "fake-gpu", "gpu": 6},
    {"name": "voice-to-text", "pool": "fake-gpu", "gpu": 10},
    {"name": "interns", "pool": "real-gpu", "gpu": 1},
)

WORKLOADS = (
    {"name": "sdxl-finetune", "project": "image-generation", "gpu": 8},
    {"name": "image-upscaler", "project": "image-generation", "gpu": 4},
    {"name": "keyword-spotting", "project": "voice-to-text", "gpu": 1},
    {"name": "llama-sft", "project": "llm", "gpu": 4},
    {"name": "whisper-finetune", "project": "voice-to-text", "gpu": 2},
    {"name": "asr-multilingual", "project": "voice-to-text", "gpu": 2},
    {"name": "asr-noisy-audio", "project": "voice-to-text", "gpu": 2},
    {"name": "speaker-diarization", "project": "voice-to-text", "gpu": 1},
    {"name": "tts-vocoder", "project": "text-to-voice", "gpu": 1},
    {"name": "asr-accent-adapt", "project": "voice-to-text", "gpu": 2},
    {"name": "tts-voice-clone", "project": "text-to-voice", "gpu": 1},
    {"name": "tts-prosody", "project": "text-to-voice", "gpu": 1},
    {"name": "tts-multispeaker", "project": "text-to-voice", "gpu": 1},
    {
        "name": "dev-workspace",
        "project": "interns",
        "gpu": 0.5,
        "kind": "workspace",
        "environment": WORKSPACE_ENVIRONMENT,
    },
)


class ApiError(RuntimeError):
    def __init__(self, method, path, status, body):
        self.method = method
        self.path = path
        self.status = status
        self.body = body
        super().__init__(f"{method} {path} -> {status}: {_short(body)}")


def _short(body):
    text = body if isinstance(body, str) else json.dumps(body, default=str)
    text = text.replace("\n", " ")
    return text[:500]


def gpu_quota(deserved):
    """Unlimited limit plus a positive weight is over-quota allowed."""
    weight = min(max(int(deserved), 1), 20)
    return {"deserved": deserved, "limit": -1, "overQuotaWeight": weight}


def project_resources(pool):
    return [
        {
            "nodePool": {"id": str(pool["id"]), "name": pool["name"]},
            "gpu": gpu_quota(pool["gpu"]),
        }
    ]


def merged_resources(current, pool):
    """Keep every stored pool row. Replace only the selected pool's GPU quota.

    A project update must resend the zero-GPU rows the control plane adds for
    the other pools. Sending the selected pool alone conflicts with those rows.
    """
    resources = []
    found = False
    for resource in (current or {}).get("resources") or []:
        item = {"nodePool": resource.get("nodePool"), "gpu": dict(resource.get("gpu") or {})}
        if resource.get("rank"):
            item["rank"] = resource["rank"]
        name = (resource.get("nodePool") or {}).get("name")
        if name == pool["name"]:
            item["gpu"] = gpu_quota(pool["gpu"])
            found = True
        elif _number(item["gpu"].get("deserved")) not in (None, 0.0):
            item["gpu"] = {"deserved": 0, "overQuotaWeight": 0.01}
        resources.append(item)
    if not found:
        resources.extend(project_resources(pool))
    return resources


def project_defaults(desired):
    """The project's default pool is the pool its workloads run in."""
    return [desired["pool"]]


def project_is_current(project, desired):
    """Quota lives on one pool. The API keeps zero-GPU rows for every other pool."""
    if (project.get("defaultNodePools") or []) != project_defaults(desired):
        return False
    active = []
    for resource in project.get("resources") or []:
        gpu = resource.get("gpu") or {}
        if _number(gpu.get("deserved")) in (None, 0.0):
            continue
        active.append(resource)
    if len(active) != 1:
        return False
    resource = active[0]
    node_pool = resource.get("nodePool") or {}
    if node_pool.get("name") != desired["pool"]:
        return False
    gpu = resource.get("gpu") or {}
    if _number(gpu.get("deserved")) != _number(desired["gpu"]):
        return False
    if not _overquota_allowed(gpu):
        return False
    return True


def _overquota_allowed(gpu):
    limit = gpu.get("limit")
    unlimited = limit is None or _number(limit) < 0
    weight = gpu.get("overQuotaWeight")
    return unlimited and weight is not None and _number(weight) > 0


def _number(value):
    return None if value is None else float(value)


def workload_kind(workload):
    return workload.get("kind", "training")


def workload_body(workload, project_id, cluster_id, pool_name):
    return {
        "name": workload["name"],
        "projectId": str(project_id),
        "clusterId": cluster_id,
        "spec": {
            "annotations": [
                {"name": "run.ai/simulated-gpu-utilization", "value": UTILIZATION}
            ],
            "image": IMAGE,
            "compute": {
                "gpuDevicesRequest": workload["gpu"],
                "cpuCoreRequest": 0.1,
            },
            "nodePools": [pool_name],
        },
    }


def exposed_urls(environment):
    urls = []
    for connection in (environment.get("spec") or {}).get("connections") or []:
        info = connection.get("internalToolInfo") or {}
        port = info.get("containerPort")
        if not port:
            continue
        if info.get("connectionType") not in (None, "ExternalUrl"):
            continue
        urls.append(
            {
                "container": port,
                "toolName": connection.get("name") or "Jupyter",
                "toolType": info.get("toolType") or "jupyter-notebook",
            }
        )
    return urls


def workspace_body(workload, project_id, cluster_id, pool_name, environment):
    meta = environment.get("meta") or {}
    spec = environment.get("spec") or {}
    body = {
        "name": workload["name"],
        "projectId": str(project_id),
        "clusterId": cluster_id,
        "assets": {
            "environment": {
                "id": meta["id"],
                "name": meta["name"],
            }
        },
        "spec": {
            "image": spec["image"],
            "imagePullPolicy": spec.get("imagePullPolicy") or "IfNotPresent",
            "compute": {
                "gpuDevicesRequest": 1,
                "gpuRequestType": "portion",
                "gpuPortionRequest": workload["gpu"],
                "cpuCoreRequest": 0.1,
            },
            "nodePools": [pool_name],
        },
    }
    if spec.get("command"):
        body["spec"]["command"] = spec["command"]
    if spec.get("args"):
        body["spec"]["args"] = spec["args"]
    urls = exposed_urls(environment)
    if urls:
        body["spec"]["exposedUrls"] = urls
    return body


def environment_asset(client, name):
    query = urllib.parse.urlencode({"name": name})
    payload = client.call("GET", f"/api/v1/asset/environment?{query}")
    if not isinstance(payload, dict):
        raise SystemExit(f"environment {name} was not returned by /api/v1/asset/environment")
    for entry in payload.get("entries") or []:
        meta = entry.get("meta") or {}
        spec = entry.get("spec") or {}
        if meta.get("name") != name:
            continue
        if not meta.get("id") or not spec.get("image"):
            raise SystemExit(f"environment {name} is incomplete")
        return entry
    raise SystemExit(f"environment {name} was not returned by /api/v1/asset/environment")


def pool_nodes(pool):
    names = []
    for node in (pool.get("status") or {}).get("nodes") or []:
        if isinstance(node, str):
            names.append(node)
        elif isinstance(node, dict) and node.get("name"):
            names.append(node["name"])
    return set(names)


def labeled_nodes(nodes, label_value):
    matched = set()
    for node in nodes:
        labels = (node.get("metadata") or {}).get("labels") or {}
        if labels.get(LABEL_KEY) == label_value:
            matched.add(node["metadata"]["name"])
    return matched


class RunAI:
    def __init__(self, base_url, username, password, ca_file=None):
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.token = None
        self.expires_at = 0
        if ca_file:
            self.ssl_context = ssl.create_default_context(cafile=ca_file)
        else:
            self.ssl_context = ssl.create_default_context()

    def login(self):
        status, body = self._request(
            "POST",
            "/api/v1/token",
            {"grantType": "password", "username": self.username, "password": self.password},
            token=None,
        )
        if status != 200 or not isinstance(body, dict) or not body.get("accessToken"):
            raise ApiError("POST", "/api/v1/token", status, _redact(body))
        self.token = body["accessToken"]
        self.expires_at = time.time() + float(body.get("expiresIn") or 300) - 30

    def call(self, method, path, body=None, ok=(200, 201, 202)):
        last_error = None
        for attempt in range(5):
            try:
                if path != "/api/v1/token" and (not self.token or time.time() >= self.expires_at):
                    self.login()
                status, payload = self._request(method, path, body, token=self.token)
            except urllib.error.URLError as exc:
                last_error = exc
                time.sleep(2)
                continue
            if status == 401 and path != "/api/v1/token":
                self.token = None
                continue
            if status in (502, 503, 504):
                last_error = ApiError(method, path, status, payload)
                time.sleep(2)
                continue
            if status not in ok:
                raise ApiError(method, path, status, payload)
            return payload
        if last_error:
            raise last_error
        raise ApiError(method, path, 0, "no response")

    def _request(self, method, path, body, token):
        data = None if body is None else json.dumps(body).encode()
        headers = {"Accept": "application/json"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        if token:
            headers["Authorization"] = "Bearer " + token
        request = urllib.request.Request(
            self.base_url + path, data=data, headers=headers, method=method
        )
        try:
            with urllib.request.urlopen(request, context=self.ssl_context, timeout=60) as response:
                return response.status, _decode(response.read())
        except urllib.error.HTTPError as exc:
            return exc.code, _decode(exc.read())

    def list_collection(self, path, key):
        items = []
        offset = 0
        while True:
            query = urllib.parse.urlencode({"limit": 200, "offset": offset})
            payload = self.call("GET", f"{path}?{query}")
            if not isinstance(payload, dict) or key not in payload:
                raise ApiError("GET", path, 200, payload)
            batch = payload[key] or []
            items.extend(batch)
            nxt = payload.get("next")
            if not batch or nxt is None or nxt == offset or len(batch) < 200:
                return items
            offset = nxt


def _decode(raw):
    if not raw:
        return None
    text = raw.decode(errors="replace")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return text[:500]


def _redact(body):
    if not isinstance(body, dict):
        return body
    hidden = dict(body)
    for key in ("accessToken", "refreshToken", "idToken", "password"):
        if key in hidden:
            hidden[key] = "***"
    return hidden


def kubectl(argv, kubeconfig=""):
    command = ["kubectl"]
    if kubeconfig:
        command.extend(["--kubeconfig", kubeconfig])
    command.extend(argv)
    result = subprocess.run(command, text=True, capture_output=True)
    if result.returncode != 0:
        detail = (result.stderr or result.stdout).strip()
        raise SystemExit(detail or f"kubectl failed: {' '.join(argv)}")
    return result.stdout


def load_admin_credentials(kubeconfig):
    username = kubectl(
        [
            "-n",
            BACKEND_NAMESPACE,
            "get",
            "configmap",
            ADMIN_CONFIGMAP,
            "-o",
            "jsonpath={.data.ADMIN_USERNAME}",
        ],
        kubeconfig,
    ).strip()
    encoded = kubectl(
        [
            "-n",
            BACKEND_NAMESPACE,
            "get",
            "secret",
            ADMIN_SECRET,
            "-o",
            "jsonpath={.data.ADMIN_PASSWORD}",
        ],
        kubeconfig,
    ).strip()
    if not username or not encoded:
        raise SystemExit(
            "Run:ai admin username or password is missing. "
            f"Expected {ADMIN_CONFIGMAP} ADMIN_USERNAME and {ADMIN_SECRET} ADMIN_PASSWORD "
            f"in namespace {BACKEND_NAMESPACE}."
        )
    return username, base64.b64decode(encoded).decode()


def cluster_nodes(kubeconfig):
    payload = json.loads(kubectl(["get", "nodes", "-o", "json"], kubeconfig))
    return payload.get("items") or []


def wait_until(description, attempts, delay, probe):
    last = "not ready"
    for attempt in range(1, attempts + 1):
        ready, last = probe()
        if ready:
            return last
        print(f"waiting for {description} ({attempt}/{attempts}): {last}")
        if attempt < attempts:
            time.sleep(delay)
    raise SystemExit(f"timed out waiting for {description}: {last}")


def wait_for_api(client, attempts, delay):
    def probe():
        try:
            client.login()
        except (ApiError, urllib.error.URLError, TimeoutError, OSError) as exc:
            return False, str(exc)
        return True, "ready"

    wait_until("Run:ai API login", attempts, delay, probe)


def select_cluster(client, name):
    clusters = client.call("GET", "/api/v1/clusters")
    if isinstance(clusters, dict):
        clusters = clusters.get("clusters") or clusters.get("items") or []
    if name:
        for cluster in clusters:
            if cluster.get("name") == name:
                return cluster
        raise SystemExit(f"cluster {name} was not returned by /api/v1/clusters")
    if len(clusters) == 1:
        return clusters[0]
    found = ", ".join(cluster.get("name", "") for cluster in clusters) or "none"
    raise SystemExit(f"pass --cluster-name; clusters: {found}")


def ensure_node_pools(client, cluster_id):
    desired = {item["name"] for item in NODE_POOLS}
    by_name = {
        pool["name"]: pool
        for pool in client.list_collection("/api/v1/node-pools", "nodepools")
        if pool.get("clusterId") == cluster_id and pool.get("name") in desired
    }
    ensured = {}
    for spec in NODE_POOLS:
        current = by_name.get(spec["name"])
        created = False
        if current is None:
            try:
                current = client.call(
                    "POST",
                    "/api/v1/node-pools",
                    {
                        "name": spec["name"],
                        "labelKey": LABEL_KEY,
                        "labelValue": spec["label_value"],
                        "clusterId": cluster_id,
                    },
                    ok=(200, 201),
                )
                created = True
            except ApiError as exc:
                if exc.status not in (400, 409):
                    raise
                matched = [
                    pool
                    for pool in client.list_collection("/api/v1/node-pools", "nodepools")
                    if pool.get("clusterId") == cluster_id and pool.get("name") == spec["name"]
                ]
                if not matched:
                    raise
                current = matched[0]
        if (
            current.get("labelKey") != LABEL_KEY
            or current.get("labelValue") != spec["label_value"]
        ):
            current = client.call(
                "PATCH",
                f"/api/v1/node-pools/{current['id']}",
                {"labelKey": LABEL_KEY, "labelValue": spec["label_value"]},
            )
            action = "updated"
        elif created:
            action = "created"
        else:
            action = "unchanged"
        print(f"{spec['name']} action={action} label={LABEL_KEY}={spec['label_value']}")
        ensured[spec["name"]] = current
    return ensured


def wait_for_membership(client, cluster_id, kubeconfig, attempts, delay):
    def probe():
        nodes = cluster_nodes(kubeconfig)
        pools = {
            pool["name"]: pool
            for pool in client.list_collection("/api/v1/node-pools", "nodepools")
            if pool.get("clusterId") == cluster_id
        }
        problems = []
        wanted = {}
        for spec in NODE_POOLS:
            expected_nodes = labeled_nodes(nodes, spec["label_value"])
            wanted[spec["name"]] = expected_nodes
            pool = pools.get(spec["name"])
            if pool is None:
                problems.append(f"{spec['name']} missing")
                continue
            if pool.get("labelKey") != LABEL_KEY or pool.get("labelValue") != spec["label_value"]:
                problems.append(
                    f"{spec['name']} label {pool.get('labelKey')}={pool.get('labelValue')}"
                )
            present = pool_nodes(pool)
            missing = expected_nodes - present
            extra = present - expected_nodes
            if missing:
                problems.append(f"{spec['name']} missing nodes {', '.join(sorted(missing))}")
            if extra:
                problems.append(f"{spec['name']} extra nodes {', '.join(sorted(extra))}")
        if problems:
            return False, "; ".join(problems)
        return True, wanted

    return wait_until("node pool membership", attempts, delay, probe)


def default_department(client, cluster_id, attempts, delay):
    def probe():
        departments = client.list_collection("/api/v1/org-unit/departments", "departments")
        for department in departments:
            if department.get("name") == "default" and department.get("clusterId") == cluster_id:
                return True, department
        return False, "default department not listed"

    return wait_until("default department", attempts, delay, probe)


def ensure_projects(client, cluster_id, department_id, pools):
    existing = {
        project["name"]: project
        for project in client.list_collection("/api/v1/org-unit/projects", "projects")
        if project.get("clusterId") == cluster_id
    }
    ensured = {}
    for spec in PROJECTS:
        pool = dict(pools[spec["pool"]])
        pool["gpu"] = spec["gpu"]
        current = existing.get(spec["name"])
        resources = merged_resources(current, pool)
        defaults = project_defaults(spec)
        if current is None:
            current = client.call(
                "POST",
                "/api/v1/org-unit/projects",
                {
                    "name": spec["name"],
                    "clusterId": cluster_id,
                    "parentId": str(department_id),
                    "defaultNodePools": defaults,
                    "enforceRunaiScheduler": True,
                    "resources": resources,
                },
                ok=(200, 201),
            )
            print(
                f"{spec['name']} action=created pool={spec['pool']} "
                f"gpu={spec['gpu']} overquota=allowed defaultNodePools={defaults[0]}"
            )
        elif not project_is_current(current, spec):
            current = client.call(
                "PUT",
                f"/api/v1/org-unit/projects/{current['id']}",
                {
                    "defaultNodePools": defaults,
                    "enforceRunaiScheduler": True,
                    "resources": resources,
                },
            )
            print(
                f"{spec['name']} action=updated pool={spec['pool']} "
                f"gpu={spec['gpu']} overquota=allowed defaultNodePools={defaults[0]}"
            )
        else:
            print(
                f"{spec['name']} action=unchanged pool={spec['pool']} "
                f"gpu={spec['gpu']} overquota=allowed defaultNodePools={defaults[0]}"
            )
        ensured[spec["name"]] = current
    return ensured


def wait_for_projects(client, projects, attempts, delay):
    ids = {name: str(project["id"]) for name, project in projects.items()}

    def probe():
        listed = {
            str(project["id"]): project
            for project in client.list_collection("/api/v1/org-unit/projects", "projects")
        }
        problems = []
        for name, project_id in ids.items():
            project = listed.get(project_id)
            if project is None:
                problems.append(f"{name} missing")
                continue
            phase = (project.get("status") or {}).get("phase")
            if phase != "Ready":
                message = (project.get("status") or {}).get("phaseMessage") or phase
                problems.append(f"{name} {message}")
        if problems:
            return False, "; ".join(problems)
        return True, "ready"

    wait_until("projects Ready", attempts, delay, probe)


def gpu_request(workload):
    resources = workload.get("workloadRequestedResources") or {}
    gpu = resources.get("gpu") or {}
    if gpu.get("request") is not None:
        return gpu["request"]
    compute = (workload.get("spec") or {}).get("compute") or {}
    portion = compute.get("gpuPortionRequest")
    devices = compute.get("gpuDevicesRequest")
    if portion is not None:
        return (devices or 1) * portion
    return devices


def requested_pools(workload):
    if workload.get("requestedNodePools") is not None:
        return workload["requestedNodePools"]
    return (workload.get("spec") or {}).get("nodePools")


def workload_path(kind):
    if kind == "workspace":
        return "/api/v1/workloads/workspaces"
    if kind == "training":
        return "/api/v1/workloads/trainings"
    raise SystemExit(f"unsupported workload kind {kind}")


def create_workload(client, spec, body):
    path = workload_path(workload_kind(spec))
    try:
        return client.call("POST", path, body, ok=(200, 201, 202))
    except ApiError as exc:
        if workload_kind(spec) == "workspace" and "assets" in body and exc.status == 400:
            fallback = dict(body)
            fallback.pop("assets", None)
            return client.call("POST", path, fallback, ok=(200, 201, 202))
        raise


def ensure_workloads(client, cluster_id, projects, pools_by_project, environments):
    listed = client.list_collection("/api/v1/workloads", "workloads")
    by_name = {workload.get("name"): workload for workload in listed}
    for spec in WORKLOADS:
        project = projects[spec["project"]]
        kind = workload_kind(spec)
        current = by_name.get(spec["name"])
        if current is not None:
            project_id = str(current.get("projectId") or "")
            if project_id and project_id != str(project["id"]):
                raise SystemExit(
                    f"workload {spec['name']} belongs to project {project_id}, "
                    f"expected {project['id']}"
                )
            print(
                f"{spec['name']} action=unchanged kind={kind} "
                f"project={spec['project']} gpu={spec['gpu']}"
            )
            continue
        pool_name = pools_by_project[spec["project"]]
        if kind == "workspace":
            body = workspace_body(
                spec, project["id"], cluster_id, pool_name, environments[spec["environment"]]
            )
        else:
            body = workload_body(spec, project["id"], cluster_id, pool_name)
        create_workload(client, spec, body)
        print(
            f"{spec['name']} action=created kind={kind} "
            f"project={spec['project']} gpu={spec['gpu']}"
        )


def workload_is_ready(spec, workload):
    """Trainings may finish. The workspace must stay Running for the lab."""
    phase = workload.get("phase")
    if workload_kind(spec) == "workspace":
        return phase == "Running"
    return phase in ("Running", "Completed")


def wait_for_running(client, attempts, delay):
    specs = {spec["name"]: spec for spec in WORKLOADS}

    def probe():
        listed = {
            workload.get("name"): workload
            for workload in client.list_collection("/api/v1/workloads", "workloads")
        }
        problems = []
        for name, spec in sorted(specs.items()):
            workload = listed.get(name)
            if workload is None:
                problems.append(f"{name} missing")
                continue
            if not workload_is_ready(spec, workload):
                problems.append(f"{name} {workload.get('phase')}")
        if problems:
            return False, "; ".join(problems)
        return True, "ready"

    wait_until("sample workloads ready", attempts, delay, probe)


def workload_record(client, workload, kind="training"):
    if gpu_request(workload) is not None and requested_pools(workload) is not None:
        return workload
    workload_id = workload.get("id")
    if not workload_id:
        return workload
    detail = client.call("GET", f"{workload_path(kind)}/{workload_id}")
    if isinstance(detail, dict) and detail.get("spec"):
        merged = dict(workload)
        merged["spec"] = detail["spec"]
        return merged
    return workload


def verify(client, cluster_id, kubeconfig):
    problems = []
    pools = {
        pool["name"]: pool
        for pool in client.list_collection("/api/v1/node-pools", "nodepools")
        if pool.get("clusterId") == cluster_id
    }
    nodes = cluster_nodes(kubeconfig)
    for spec in NODE_POOLS:
        pool = pools.get(spec["name"])
        if pool is None:
            problems.append(f"node pool {spec['name']} missing")
            continue
        if pool.get("labelKey") != LABEL_KEY or pool.get("labelValue") != spec["label_value"]:
            problems.append(
                f"node pool {spec['name']} label is "
                f"{pool.get('labelKey')}={pool.get('labelValue')}"
            )
        expected = labeled_nodes(nodes, spec["label_value"])
        present = pool_nodes(pool)
        if present != expected:
            problems.append(
                f"node pool {spec['name']} nodes {sorted(present)} != {sorted(expected)}"
            )
    projects = {
        project["name"]: project
        for project in client.list_collection("/api/v1/org-unit/projects", "projects")
        if project.get("clusterId") == cluster_id
    }
    for spec in PROJECTS:
        project = projects.get(spec["name"])
        if project is None:
            problems.append(f"project {spec['name']} missing")
            continue
        if not project_is_current(project, spec):
            problems.append(
                f"project {spec['name']} quota mismatch "
                f"defaults={project.get('defaultNodePools')} "
                f"resources={_short(project.get('resources'))}"
            )
        phase = (project.get("status") or {}).get("phase")
        if phase != "Ready":
            problems.append(f"project {spec['name']} phase {phase}")
    workloads = {
        workload.get("name"): workload
        for workload in client.list_collection("/api/v1/workloads", "workloads")
    }
    environments = {}
    for spec in WORKLOADS:
        if workload_kind(spec) != "workspace":
            continue
        name = spec["environment"]
        if name not in environments:
            environments[name] = environment_asset(client, name)
    for spec in WORKLOADS:
        kind = workload_kind(spec)
        workload = workloads.get(spec["name"])
        project = projects.get(spec["project"])
        if workload is None:
            problems.append(f"workload {spec['name']} missing")
            continue
        workload = workload_record(client, workload, kind)
        if project and str(workload.get("projectId")) != str(project.get("id")):
            problems.append(f"workload {spec['name']} project {workload.get('projectId')}")
        listed_type = (workload.get("type") or "").lower()
        if listed_type and listed_type != kind:
            problems.append(f"workload {spec['name']} type {workload.get('type')}")
        requested = gpu_request(workload)
        if requested is None or _number(requested) != _number(spec["gpu"]):
            problems.append(f"workload {spec['name']} gpu {requested}")
        expected_pool = next(item["pool"] for item in PROJECTS if item["name"] == spec["project"])
        node_pools = requested_pools(workload)
        if node_pools != [expected_pool]:
            problems.append(f"workload {spec['name']} nodePools {node_pools}")
        images = workload.get("images") or []
        if kind == "workspace":
            expected_image = (environments[spec["environment"]].get("spec") or {}).get("image")
        else:
            expected_image = IMAGE
        if images and expected_image not in images:
            problems.append(f"workload {spec['name']} images {images}")
    if problems:
        raise SystemExit("preload verification failed: " + "; ".join(problems))


def run(args):
    username, password = load_admin_credentials(args.kubeconfig)
    client = RunAI(args.url, username, password, ca_file=args.ca_file or None)
    wait_for_api(client, args.attempts, args.delay)
    print(f"authenticated as {username}")
    cluster = select_cluster(client, args.cluster_name)
    cluster_id = cluster["uuid"]
    print(f"cluster {cluster['name']} id={cluster_id}")
    pools = ensure_node_pools(client, cluster_id)
    membership = wait_for_membership(
        client, cluster_id, args.kubeconfig, args.attempts, args.delay
    )
    for name, nodes in membership.items():
        print(f"{name} nodes={','.join(sorted(nodes)) or 'none'}")
    department = default_department(client, cluster_id, args.attempts, args.delay)
    projects = ensure_projects(client, cluster_id, department["id"], pools)
    wait_for_projects(client, projects, args.attempts, args.delay)
    fresh = {
        project["name"]: project
        for project in client.list_collection("/api/v1/org-unit/projects", "projects")
        if project.get("clusterId") == cluster_id and project["name"] in projects
    }
    pools_by_project = {spec["name"]: spec["pool"] for spec in PROJECTS}
    environments = {}
    for spec in WORKLOADS:
        if workload_kind(spec) != "workspace":
            continue
        name = spec["environment"]
        if name in environments:
            continue
        environments[name] = environment_asset(client, name)
        image = environments[name]["spec"]["image"]
        print(f"{name} action=found kind=environment image={image}")
    ensure_workloads(client, cluster_id, fresh, pools_by_project, environments)
    wait_for_running(client, max(args.attempts, 90), args.delay)
    verify(client, cluster_id, args.kubeconfig)
    print(
        f"preload status=ok pools={len(NODE_POOLS)} "
        f"projects={len(PROJECTS)} workloads={len(WORKLOADS)}"
    )


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=os.environ.get("RUNAI_URL", ""))
    parser.add_argument("--ca-file", default="")
    parser.add_argument("--kubeconfig", default=os.environ.get("KUBECONFIG", ""))
    parser.add_argument("--cluster-name", default="")
    parser.add_argument("--attempts", type=int, default=36)
    parser.add_argument("--delay", type=int, default=5)
    args = parser.parse_args(argv)
    if not args.url:
        parser.error("--url or RUNAI_URL is required")
    if args.ca_file and not os.path.isfile(args.ca_file):
        parser.error(f"CA file not found: {args.ca_file}")
    return args


def main(argv=None):
    run(parse_args(argv))


if __name__ == "__main__":
    main()
