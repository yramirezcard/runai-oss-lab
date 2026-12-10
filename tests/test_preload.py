"""Check preload specs without calling Run:ai."""
import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

SPEC = importlib.util.spec_from_file_location(
    "preload_workloads", ROOT / "ansible/roles/11-workload-preload/files/preload-workloads.py"
)
preload = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(preload)

gpu_quota = preload.gpu_quota
labeled_nodes = preload.labeled_nodes
merged_resources = preload.merged_resources
pool_nodes = preload.pool_nodes
project_is_current = preload.project_is_current
workload_body = preload.workload_body
NODE_POOLS = preload.NODE_POOLS
PROJECTS = preload.PROJECTS
WORKLOADS = preload.WORKLOADS
IMAGE = preload.IMAGE
LABEL_KEY = preload.LABEL_KEY
UTILIZATION = preload.UTILIZATION

EXPECTED_WORKLOADS = (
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
)


class PreloadSpecTests(unittest.TestCase):
    def test_sample_trainings_stay_on_their_projects(self):
        self.assertEqual(WORKLOADS, EXPECTED_WORKLOADS)
        self.assertEqual(IMAGE, "runai.jfrog.io/demo/quickstart-demo")
        self.assertEqual(UTILIZATION, "86-96")

    def test_project_quotas_cover_the_trainings_without_the_default_pool(self):
        quotas = {project["name"]: project for project in PROJECTS}
        used = {}
        for workload in WORKLOADS:
            used[workload["project"]] = used.get(workload["project"], 0) + workload["gpu"]
        self.assertEqual(used["image-generation"], 12)
        self.assertEqual(used["llm"], 4)
        self.assertEqual(used["voice-to-text"], 10)
        self.assertLessEqual(used["text-to-voice"], quotas["text-to-voice"]["gpu"])
        self.assertEqual(quotas["interns"]["pool"], "real-gpu")
        self.assertEqual(quotas["interns"]["gpu"], 1)
        self.assertNotIn("interns", used)
        for project in PROJECTS:
            if project["name"] != "interns":
                self.assertEqual(project["pool"], "fake-gpu")
            self.assertNotEqual(project["pool"], "default")

    def test_overquota_is_unlimited_and_weighted(self):
        quota = gpu_quota(12)
        self.assertEqual(quota["deserved"], 12)
        self.assertLess(quota["limit"], 0)
        self.assertGreater(quota["overQuotaWeight"], 0)
        self.assertLessEqual(quota["overQuotaWeight"], 20)

    def test_project_update_keeps_the_other_pool_rows(self):
        current = {
            "resources": [
                {
                    "nodePool": {"id": "100002", "name": "real-gpu"},
                    "gpu": {"deserved": 0, "overQuotaWeight": 0.01},
                    "rank": "MediumLow",
                },
                {
                    "nodePool": {"id": "100001", "name": "fake-gpu"},
                    "gpu": {"deserved": 4, "limit": -1, "overQuotaWeight": 4},
                    "rank": "MediumLow",
                },
            ]
        }
        resources = merged_resources(current, {"id": "100001", "name": "fake-gpu", "gpu": 4})
        self.assertEqual(
            [(item["nodePool"]["name"], item["gpu"]["deserved"]) for item in resources],
            [("real-gpu", 0), ("fake-gpu", 4)],
        )
        self.assertEqual(resources[1]["gpu"]["limit"], -1)
        created = merged_resources(None, {"id": "9", "name": "real-gpu", "gpu": 1})
        self.assertEqual(created[0]["nodePool"]["name"], "real-gpu")
        self.assertEqual(created[0]["gpu"]["deserved"], 1)

    def test_project_match_requires_its_pool_as_the_default(self):
        desired = {"pool": "fake-gpu", "gpu": 12}
        current = {
            "defaultNodePools": ["fake-gpu"],
            "resources": [
                {
                    "nodePool": {"id": "1", "name": "fake-gpu"},
                    "gpu": {"deserved": 12, "limit": -1, "overQuotaWeight": 12},
                }
            ],
        }
        self.assertTrue(project_is_current(current, desired))
        current["resources"] = [
            {"nodePool": {"name": "default"}, "gpu": {"deserved": 0, "overQuotaWeight": 0.01}},
            {"nodePool": {"name": "real-gpu"}, "gpu": {"deserved": 0, "overQuotaWeight": 0.01}},
            {
                "nodePool": {"name": "fake-gpu"},
                "gpu": {"deserved": 12, "limit": -1, "overQuotaWeight": 12},
            },
        ]
        self.assertTrue(project_is_current(current, desired))
        current["defaultNodePools"] = ["default"]
        self.assertFalse(project_is_current(current, desired))
        current["defaultNodePools"] = []
        self.assertFalse(project_is_current(current, desired))
        current["defaultNodePools"] = ["fake-gpu"]
        current["resources"].append(
            {"nodePool": {"name": "default"}, "gpu": {"deserved": 1, "limit": -1, "overQuotaWeight": 1}}
        )
        self.assertFalse(project_is_current(current, desired))
        current["resources"] = [
            {
                "nodePool": {"name": "fake-gpu"},
                "gpu": {"deserved": 12, "limit": 12, "overQuotaWeight": 12},
            }
        ]
        self.assertFalse(project_is_current(current, desired))
        interns = {
            "defaultNodePools": ["real-gpu"],
            "resources": [
                {
                    "nodePool": {"name": "real-gpu"},
                    "gpu": {"deserved": 1, "limit": -1, "overQuotaWeight": 1},
                }
            ],
        }
        self.assertTrue(project_is_current(interns, {"pool": "real-gpu", "gpu": 1}))
        interns["defaultNodePools"] = ["fake-gpu"]
        self.assertFalse(project_is_current(interns, {"pool": "real-gpu", "gpu": 1}))

    def test_training_uses_the_legacy_image_and_names_its_pool(self):
        body = workload_body(
            {"name": "sdxl-finetune", "project": "image-generation", "gpu": 8},
            "4500002",
            "cluster-1",
            "fake-gpu",
        )
        self.assertEqual(body["spec"]["image"], IMAGE)
        self.assertEqual(body["spec"]["compute"]["gpuDevicesRequest"], 8)
        self.assertEqual(body["spec"]["compute"]["cpuCoreRequest"], 0.1)
        self.assertEqual(
            body["spec"]["annotations"],
            [{"name": "run.ai/simulated-gpu-utilization", "value": UTILIZATION}],
        )
        self.assertEqual(body["spec"]["nodePools"], ["fake-gpu"])

    def test_pool_membership_uses_the_compute_label(self):
        nodes = [
            {"metadata": {"name": "lab-worker-1", "labels": {LABEL_KEY: "cpu"}}},
            {"metadata": {"name": "lab-gpu-1", "labels": {LABEL_KEY: "gpu"}}},
            {"metadata": {"name": "other", "labels": {}}},
        ]
        self.assertEqual(labeled_nodes(nodes, "cpu"), {"lab-worker-1"})
        self.assertEqual(labeled_nodes(nodes, "gpu"), {"lab-gpu-1"})
        self.assertEqual(
            pool_nodes({"status": {"nodes": ["lab-worker-1", {"name": "lab-worker-2"}]}}),
            {"lab-worker-1", "lab-worker-2"},
        )
        self.assertEqual([pool["label_value"] for pool in NODE_POOLS], ["cpu", "gpu"])

    def test_site_runs_preload_after_the_platform_install(self):
        text = (ROOT / "ansible/site.yml").read_text()
        self.assertLess(text.index("09-runai"), text.index("11-workload-preload"))
        role = (ROOT / "ansible/roles/11-workload-preload/tasks/main.yml").read_text()
        self.assertIn("files/preload-workloads.py", role)
        self.assertIn("not ansible_check_mode", role)
