"""Local bootstrap checks. No test installs host packages or creates a cluster."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class BootstrapTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='runai-bootstrap-')
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)

    def fixture(self):
        repo = self.base / 'checkout with spaces'
        (repo / 'scripts/lib').mkdir(parents=True)
        (repo / 'config').mkdir()
        for relative in ['scripts/lib/workshop.sh', 'config/defaults.env']:
            shutil.copy2(ROOT / relative, repo / relative)
        return repo

    def ansible_env(self):
        return {**os.environ,
                'ANSIBLE_LOCAL_TEMP': str(self.base / 'ansible-local'),
                'ANSIBLE_REMOTE_TEMP': str(self.base / 'ansible-remote'),
                'ANSIBLE_HOME': str(self.base / 'ansible-home')}

    def test_launch_environment_overrides_dotenv_and_defaults(self):
        repo = self.fixture()
        (repo / '.env').write_text('WORKSHOP_PORT=4100\nRUNAI_DOMAIN=file.example\n')
        env = {k: v for k, v in os.environ.items()
               if k not in {'WORKSHOP_PORT', 'RUNAI_DOMAIN', 'RUNAI_URL'}}
        env['WORKSHOP_PORT'] = '4200'
        result = subprocess.run(
            ['bash', '-eu', '-c', 'source "$1/scripts/lib/workshop.sh"; '
             'printf "%s\\n" "$WORKSHOP_PORT" "$RUNAI_DOMAIN" "$RUNAI_URL" "$KUBECONFIG"',
             'test', str(repo)], env=env, check=True, capture_output=True, text=True)
        lines = result.stdout.splitlines()
        self.assertEqual(lines[:3], ['4200', 'file.example', 'https://file.example'])
        self.assertTrue(lines[3].endswith('/.kube/k3s.yaml'))

    def test_every_role_has_exactly_one_tag(self):
        text = (ROOT / 'ansible/site.yml').read_text()
        roles = sorted(p.name for p in (ROOT / 'ansible/roles').iterdir() if p.is_dir())
        for role in roles:
            with self.subTest(role=role):
                tag = role.split('-', 1)[1]
                self.assertIn(f'{{role: {role}, tags: [{tag}]}}', text)
        self.assertNotIn('simulation', text)
        self.assertNotIn('05-networking', text)

    def test_helpers_live_in_the_roles_that_call_them(self):
        self.assertFalse((ROOT / 'scripts/networking.sh').exists())
        self.assertFalse((ROOT / 'scripts/in-cluster-dns.sh').exists())
        self.assertFalse((ROOT / 'scripts/lib/common.sh').exists())
        self.assertFalse((ROOT / 'scripts/modules').exists())
        self.assertFalse((ROOT / 'scripts/fake-post-render.py').exists())
        self.assertFalse((ROOT / 'scripts/mark-fake-gpu-nodes.py').exists())
        self.assertFalse((ROOT / 'scripts/ensure-gpu-node.py').exists())
        self.assertFalse((ROOT / 'scripts/install-gpu-userspace.sh').exists())
        self.assertFalse((ROOT / 'scripts/reload-gpu-runtime.py').exists())
        self.assertFalse((ROOT / 'scripts/check-gpu-node.py').exists())
        self.assertFalse((ROOT / 'scripts/configure-mixed-gpu.py').exists())
        self.assertFalse((ROOT / 'scripts/manifests').exists())
        self.assertFalse((ROOT / 'scripts/check-capacity.py').exists())
        self.assertFalse((ROOT / 'scripts/prepare-installer.sh').exists())
        self.assertFalse((ROOT / 'scripts/preload-workloads.py').exists())
        self.assertTrue((ROOT / 'ansible/roles/05-ingress-tls-dns/tasks/main.yml').is_file())
        self.assertTrue((ROOT / 'ansible/roles/06-fake-gpu-operator/files/fake-post-render.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/06-fake-gpu-operator/files/mark-fake-gpu-nodes.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/06-fake-gpu-operator/files/strip-fake-gpu-label.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/06-fake-gpu-operator/files/strip-fake-gpu-label.yaml').is_file())
        self.assertTrue((ROOT / 'ansible/roles/06-fake-gpu-operator/files/check-capacity.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/09-runai/files/configure-gpu-reservation.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/09-runai/tasks/stage-installer.yml').is_file())
        self.assertTrue((ROOT / 'ansible/roles/11-workload-preload/files/preload-workloads.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/07-gpu-operator/files/ensure-gpu-node.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/07-gpu-operator/files/install-gpu-userspace.sh').is_file())
        gpu = (ROOT / 'ansible/roles/07-gpu-operator/tasks/main.yml').read_text()
        self.assertIn('nvidia_driver_version', gpu)
        self.assertNotIn('reload-gpu-runtime.py', gpu)
        self.assertNotIn('check-gpu-node.py', gpu)
        fake = (ROOT / 'ansible/roles/06-fake-gpu-operator/tasks/main.yml').read_text()
        self.assertIn('strip-fake-gpu-label.py', fake)
        self.assertNotIn('configure-mixed-gpu.py', fake)
        self.assertIn('files/check-capacity.py', fake)
        self.assertLess(fake.index('mark-fake-gpu-nodes.py'), fake.index('check-capacity.py'))
        runai = (ROOT / 'ansible/roles/09-runai/tasks/main.yml').read_text()
        self.assertIn('configure-gpu-reservation.py', runai)
        self.assertIn('stage-installer.yml', runai)
        self.assertNotIn('prepare-installer.sh', runai)
        self.assertNotIn('configure-mixed-gpu.py', runai)
        self.assertNotIn('strip-fake-gpu-label.py', runai)
        self.assertIn('mark-fake-gpu-nodes.py', runai)

    def test_gpu_userspace_requires_the_driver_version(self):
        script = ROOT / 'ansible/roles/07-gpu-operator/files/install-gpu-userspace.sh'
        missing = subprocess.run(['bash', str(script)], capture_output=True, text=True)
        self.assertEqual(missing.returncode, 2)
        self.assertIn('--version is required', missing.stderr)
        incomplete = subprocess.run(['bash', str(script), '--version'], capture_output=True, text=True)
        self.assertEqual(incomplete.returncode, 2)

    def test_jobset_workload_type_sits_beside_its_script(self):
        self.assertTrue((ROOT / 'scripts/jobset-workload-type.json').is_file())
        self.assertFalse((ROOT / 'jobset-workload-type.json').exists())
        script = (ROOT / 'scripts/register-jobset.sh').read_text()
        self.assertIn('$(cd "$(dirname "$0")" && pwd)/jobset-workload-type.json', script)

    @unittest.skipUnless(shutil.which('ansible-playbook'), 'ansible-playbook is not installed')
    def test_k3d_rejects_clusters_owned_by_another_checkout(self):
        workspace = self.base / 'cluster-workspace'
        workspace.mkdir()
        fake_bin = self.base / 'bin'
        fake_bin.mkdir()
        (fake_bin / 'k3d').write_text(
            '#!/bin/sh\n'
            'echo \'[{"name":"runai-oss-lab","serversCount":1,"serversRunning":1}]\'\n'
        )
        # Ansible's sudo become passes options before the command; drop them.
        (fake_bin / 'sudo').write_text(
            '#!/bin/sh\n'
            'while [ $# -gt 0 ] && { [ "${1#-}" != "$1" ] || [ "$1" = root ]; }; do shift; done\n'
            'exec "$@"\n'
        )
        for name in ('k3d', 'sudo'):
            (fake_bin / name).chmod(0o755)
        (workspace / '.bootstrap-owner').write_text('/some/other/checkout\n')
        play = self.base / 'ownership.yml'
        play.write_text(json.dumps([{
            'hosts': 'localhost', 'gather_facts': False,
            'vars': {'repo_root': str(ROOT), 'lab_workspace': str(workspace),
                     'k3s_version': 'v0.0.2+k3s1', 'k3s_image_tag': 'v0.0.2-k3s1',
                     'k3d_version': 'v0.0.1', 'k3d_cluster_name': 'runai-oss-lab',
                     'k3d_servers': 1, 'k3d_agents': 3,
                     'k3d_worker_nodes': ['lab-worker-1', 'lab-worker-2', 'lab-worker-3']},
            'tasks': [{'ansible.builtin.include_role': {
                'name': str(ROOT / 'ansible/roles/03-k3d')}}],
        }]))
        env = {**self.ansible_env(),
               'PATH': str(fake_bin) + os.pathsep + os.environ['PATH'],
               'ANSIBLE_BECOME_EXE': str(fake_bin / 'sudo')}
        result = subprocess.run(
            ['ansible-playbook', '-i', 'localhost,', '-c', 'local', str(play),
             '-e', json.dumps({'ansible_python_interpreter': shutil.which('python3')})],
            env=env, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Existing k3d cluster must belong to this checkout', result.stdout)
        self.assertNotIn('TASK [03-k3d : Create the four-node k3d cluster]', result.stdout)

    @unittest.skipUnless(shutil.which('ansible-playbook'), 'ansible-playbook is not installed')
    def test_workspace_stages_lab_assets_and_reruns_cleanly(self):
        workspace = self.base / 'learner workspace'
        play = self.base / 'workspace.yml'
        play.write_text(json.dumps([{
            'name': 'Test staging only', 'hosts': 'localhost', 'gather_facts': False,
            'vars': {'repo_root': str(ROOT), 'lab_workspace': str(workspace)},
            'tasks': [{'ansible.builtin.include_role': {
                'name': str(ROOT / 'ansible/roles/02-workspace')}}],
        }]))
        command = ['ansible-playbook', '-i', 'localhost,', '-c', 'local', str(play),
                   '-e', json.dumps({'ansible_python_interpreter': shutil.which('python3')})]
        for run in range(2):
            result = subprocess.run(command, env=self.ansible_env(), capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            if run == 1:
                self.assertIn('changed=0', result.stdout)
        self.assertTrue(os.access(workspace / 'scripts/register-jobset.sh', os.X_OK))
        self.assertTrue((workspace / 'scripts/jobset-workload-type.json').is_file())
        self.assertEqual((workspace / '.workshop-repo').read_text().strip(), str(ROOT))


if __name__ == '__main__':
    unittest.main()
