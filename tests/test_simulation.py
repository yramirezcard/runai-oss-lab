"""Check the fake-gpu-operator role and its Helm post-renderer."""
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class SimulationTests(unittest.TestCase):
    def test_post_renderer_keeps_the_device_plugin_and_drops_unused_controllers(self):
        manifest = '''
apiVersion: apps/v1
kind: Deployment
metadata: {name: gpu-operator}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: kwok-gpu-device-plugin}
spec:
  template:
    spec:
      imagePullSecrets: [{name: gcr-secret}]
      containers: []
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: nvidia-dcgm-exporter-kwok}
spec:
  template:
    spec:
      containers: []
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: status-updater}
spec:
  template:
    spec:
      imagePullSecrets: [{name: gcr-secret}]
      containers: []
---
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: device-plugin}
spec:
  template:
    spec:
      imagePullSecrets: [{name: gcr-secret}]
      nodeSelector:
        nvidia.com/gpu.deploy.device-plugin: "true"
      containers: []
---
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: nvidia-dcgm-exporter}
spec:
  template:
    spec:
      containers: []
---
apiVersion: nvidia.com/v1
kind: ClusterPolicy
metadata: {name: cluster-policy}
---
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: {name: clusterpolicies.nvidia.com}
---
apiVersion: v1
kind: Service
metadata: {name: nvidia-dcgm-exporter}
---
apiVersion: v1
kind: Service
metadata: {name: nvidia-dcgm-exporter-kwok}
'''
        result = subprocess.run(
            ['python3', str(ROOT / 'ansible/roles/06-fake-gpu-operator/files/fake-post-render.py')],
            input=manifest, text=True, capture_output=True, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        docs = list(__import__('yaml').safe_load_all(result.stdout))
        self.assertEqual(
            [doc['metadata']['name'] for doc in docs],
            ['status-updater', 'device-plugin', 'nvidia-dcgm-exporter'],
        )
        self.assertNotIn(
            'Service',
            [doc['kind'] for doc in docs],
        )
        for doc in docs:
            spec = doc['spec']['template']['spec']
            self.assertNotIn('imagePullSecrets', spec)
            self.assertEqual(spec['nodeSelector'], {'workshop.runai.dev/compute': 'cpu'})

    def test_site_installs_fake_gpu_operator_after_the_cluster_exists(self):
        text = (ROOT / 'ansible/site.yml').read_text()
        self.assertLess(text.index('03-k3d'), text.index('04-node-labels'))
        self.assertLess(text.index('04-node-labels'), text.index('05-ingress-tls-dns'))
        self.assertLess(text.index('05-ingress-tls-dns'), text.index('06-fake-gpu-operator'))
        self.assertLess(text.index('06-fake-gpu-operator'), text.index('09-runai'))
        self.assertNotIn('05-simulation', text)
        self.assertNotIn('05-networking', text)
        self.assertNotIn('kwok', text.lower())
        role = (ROOT / 'ansible/roles/06-fake-gpu-operator/tasks/main.yml').read_text()
        self.assertIn('oci://ghcr.io/run-ai/fake-gpu-operator/fake-gpu-operator', role)
        self.assertIn('files/values.yaml', role)
        self.assertNotIn('cpu_only_lab', role)
        self.assertLess(role.index('mark-fake-gpu-nodes.py'), role.index('check-capacity.py'))
        self.assertIn('files/fake-post-render.py', role)
        self.assertIn('files/check-capacity.py', role)
        self.assertIn('files/strip-fake-gpu-label.py', role)
        capacity = subprocess.run(
            ['python3', str(ROOT / 'ansible/roles/06-fake-gpu-operator/files/check-capacity.py'), '--help'],
            capture_output=True, text=True)
        self.assertEqual(capacity.returncode, 0, capacity.stderr)
        self.assertIn('--cpu-nodes', capacity.stdout)
        self.assertNotIn('configure-mixed-gpu.py', role)
        policy_dir = ROOT / 'ansible/roles/06-fake-gpu-operator/files'
        self.assertTrue((policy_dir / 'strip-fake-gpu-label.yaml').is_file())
        self.assertIn('strip-fake-gpu-label.yaml', (policy_dir / 'strip-fake-gpu-label.py').read_text())
        self.assertIn('real-pod-step-1', role)
        self.assertNotIn('ENABLE_KWOK_NODES', role)
        self.assertNotIn('simulated-gpu', role)
        values = (ROOT / 'ansible/roles/06-fake-gpu-operator/files/values.yaml').read_text()
        self.assertIn('kwokGpuDevicePlugin:\n  enabled: false', values)
        self.assertIn('kwokDraPlugin:\n  enabled: false', values)
        self.assertNotIn('workshop:', values)
        self.assertNotIn('gpuCount: 3', values)
        workers = (ROOT / 'ansible/inventory/group_vars/all.yml').read_text()
        self.assertIn('lab-worker-1', workers)
        self.assertNotIn('KWOK', workers)
        self.assertNotIn('enable_kwok_nodes', workers)
        defaults = (ROOT / 'config/defaults.env').read_text()
        self.assertNotIn('KWOK', defaults)
        self.assertNotIn('CPU_ONLY_LAB', defaults)
        workspace = (ROOT / 'ansible/roles/02-workspace/tasks/main.yml').read_text()
        self.assertNotIn('05-simulation', workspace + role)
        self.assertNotIn('kwok', workspace.lower())
        self.assertNotIn('config.yaml', role)
        self.assertNotIn('activate-simulation.sh', role)
        self.assertNotIn('--skip-crds', role)
        self.assertFalse((ROOT / 'ansible/roles/05-simulation').exists())
        self.assertFalse((ROOT / 'kwok').exists())
