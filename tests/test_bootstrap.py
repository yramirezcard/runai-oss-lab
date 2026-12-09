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

    def test_launcher_resolves_its_location_and_propagates_failure(self):
        repo = self.fixture()
        shutil.copy2(ROOT / 'scripts/brev-setup.sh', repo / 'scripts/brev-setup.sh')
        (repo / 'scripts/setup.sh').write_text('#!/bin/bash\nprintf "setup arg=%s\\n" "$1"\nexit 23\n')
        fake_home = self.base / 'learner'
        fake_home.mkdir()
        result = subprocess.run(
            ['bash', str(repo / 'scripts/brev-setup.sh'), 'argument with spaces'],
            cwd=self.base, env={**os.environ, 'HOME': str(fake_home)},
            capture_output=True, text=True)
        self.assertEqual(result.returncode, 23, result.stdout + result.stderr)
        self.assertIn('setup arg=argument with spaces', result.stdout)
        self.assertIn('setup arg=argument with spaces', (fake_home / 'setup.log').read_text())

    @unittest.skipUnless(shutil.which('ansible-playbook'), 'ansible-playbook is not installed')
    def test_k3s_rejects_unowned_clusters_and_version_changes(self):
        # Exercise the actual role's guard before it can reach privileged tasks.
        workspace = self.base / 'cluster-workspace'
        workspace.mkdir()
        fake_bin = self.base / 'bin'
        fake_bin.mkdir()
        fake_k3s = fake_bin / 'k3s'
        fake_k3s.write_text('#!/bin/sh\necho "k3s version v0.0.1+k3s1 (test)"\n')
        fake_k3s.chmod(0o755)
        play = self.base / 'ownership.yml'
        play.write_text(json.dumps([{
            'hosts': 'localhost', 'gather_facts': False,
            'vars': {'repo_root': str(ROOT), 'lab_workspace': str(workspace),
                     'k3s_version': 'v0.0.2+k3s1'},
            'tasks': [{'ansible.builtin.include_role': {
                'name': str(ROOT / 'ansible/roles/01-k3s')}}],
        }]))
        env = {**os.environ, 'PATH': str(fake_bin) + os.pathsep + os.environ['PATH'],
               'ANSIBLE_LOCAL_TEMP': str(self.base / 'ansible-local'),
               'ANSIBLE_REMOTE_TEMP': str(self.base / 'ansible-remote'),
               'ANSIBLE_HOME': str(self.base / 'ansible-home')}
        for owned in [False, True]:
            with self.subTest(owned=owned):
                if owned:
                    (workspace / '.bootstrap-owner').write_text(str(ROOT) + '\n')
                result = subprocess.run(
                    ['ansible-playbook', '-i', 'localhost,', '-c', 'local', str(play),
                     '-e', json.dumps({'ansible_python_interpreter': shutil.which('python3')})],
                    env=env, capture_output=True, text=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('Existing K3s must belong to this checkout', result.stdout)
                self.assertNotIn('TASK [01-k3s : Ensure K3s is enabled', result.stdout)
                self.assertIn('changed=0', result.stdout)

    @unittest.skipUnless(shutil.which('ansible-playbook'), 'ansible-playbook is not installed')
    def test_workspace_rerun_preserves_learner_changes(self):
        workspace = self.base / 'learner workspace'
        play = self.base / 'workspace.yml'
        play.write_text(json.dumps([{
            'name': 'Test staging only', 'hosts': 'localhost', 'gather_facts': False,
            'vars': {'repo_root': str(ROOT), 'lab_workspace': str(workspace)},
            'tasks': [{'ansible.builtin.include_role': {
                'name': str(ROOT / 'ansible/roles/03-workspace')}}],
        }]))
        env = {**os.environ, 'LAB_CWD': str(workspace),
               'ANSIBLE_LOCAL_TEMP': str(self.base / 'ansible-local'),
               'ANSIBLE_REMOTE_TEMP': str(self.base / 'ansible-remote'),
               'ANSIBLE_HOME': str(self.base / 'ansible-home')}
        command = ['bash', '-eu', '-c',
                   'source "$1/scripts/lib/workshop.sh"; exec ansible-playbook '
                   '-i localhost, -c local "$2" -e "$3"',
                   'test', str(ROOT), str(play),
                   json.dumps({'ansible_python_interpreter': shutil.which('python3')})]
        for run in range(2):
            result = subprocess.run(command, env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            if run == 0:
                self.assertFalse((workspace / 'config.yaml').exists())
                self.assertTrue(os.access(workspace / 'labs/activate-simulation.sh', os.X_OK))
                (workspace / 'kwok/nodes.yaml').write_text('# learner nodes\n')
            else:
                self.assertFalse((workspace / 'config.yaml').exists())
                self.assertEqual((workspace / 'kwok/nodes.yaml').read_text(), '# learner nodes\n')
                self.assertIn('changed=0', result.stdout)
        self.assertEqual((workspace / '.workshop-repo').read_text().strip(), str(ROOT))


if __name__ == '__main__':
    unittest.main()
