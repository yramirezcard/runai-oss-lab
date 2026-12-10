"""Execute the Run:ai role with a fake installer; never touch the lab cluster."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
ANSIBLE = shutil.which('ansible-playbook')


@unittest.skipUnless(ANSIBLE, 'ansible-playbook is required for the role integration tests')
class RunaiRoleTests(unittest.TestCase):
    def execute(self, *, exit_code=0, missing_installer=False, check=False, transient=False):
        with tempfile.TemporaryDirectory(prefix='runai-role-') as temp:
            root = Path(temp)
            repo = root / 'source repo'
            workspace = root / 'learner workspace'
            repo.mkdir()
            workspace.mkdir()
            learner_home = root / 'learner-home'
            learner_home.mkdir()
            (repo / 'config.yaml').write_text('install:\n  mode: full_installation\n')
            kubeconfig = root / 'kubeconfig'
            kubeconfig.write_text('test cluster credentials')
            record = root / 'invocation.json'
            installer = workspace / 'runai-installer-linux-amd64'
            if not missing_installer:
                installer.write_text('''#!/usr/bin/python3
import json, os, pathlib, sys
args = sys.argv[1:]
if args == ['--help']:
    print('usage: runai-installer')
    sys.exit(0)
record = pathlib.Path(os.environ['FAKE_RUNAI_RECORD'])
attempt = json.loads(record.read_text())['attempt'] + 1 if record.exists() else 1
record.write_text(json.dumps({'args': args, 'cwd': os.getcwd(), 'attempt': attempt}))
failed = int(os.environ['FAKE_RUNAI_EXIT']) != 0 or (os.environ['FAKE_RUNAI_TRANSIENT'] == '1' and attempt == 1)
summary = {'outcome': 'failed' if failed else 'succeeded'}
pathlib.Path(args[args.index('--events-file') + 1]).write_text(json.dumps({'kind': 'run_completed', 'run': summary}) + '\\n')
print('fake installer completed')
if os.environ['FAKE_RUNAI_TRANSIENT'] == '1' and attempt == 1:
    print('connect: connection refused', file=sys.stderr)
    sys.exit(21)
sys.exit(int(os.environ['FAKE_RUNAI_EXIT']))
''')
                installer.chmod(0o755)
            playbook = root / 'test.yml'
            playbook.write_text(json.dumps([{
                'name': 'Run the actual installation role in isolation',
                'hosts': 'localhost', 'connection': 'local', 'gather_facts': False,
                'vars': {
                    'ansible_python_interpreter': '/usr/bin/python3',
                    'repo_root': str(repo), 'lab_workspace': str(workspace),
                    'lab_kubeconfig': str(kubeconfig),
                    'learner_home': str(learner_home),
                    'runai_url': 'https://runai.brev.cloud',
                    'runai_install_poll_interval': 1, 'runai_install_async_timeout': 30,
                    'runai_install_retry_delay': 1,
                    'training_operator_version': 'v1.9.2',
                    'runai_installer_url': '',
                    'runai_installer_sha256': '',
                },
                'roles': ['09-runai'],
            }]))
            fake_bin = root / 'fake-bin'
            fake_bin.mkdir()
            kubectl = fake_bin / 'kubectl'
            kubectl.write_text(
                '#!/bin/sh\n'
                'if [ "$1" = get ] && [ "$2" = nodes ]; then\n'
                '  printf \'%s\\n\' \'{"items":[]}\'\n'
                '  exit 0\n'
                'fi\n'
                'if [ "$1" = get ] && [ "$2" = config.kai.scheduler ]; then\n'
                '  printf \'%s\\n\' \'{"spec":{"binder":{"resourceReservation":{"runtimeClassName":"nvidia"}}}}\'\n'
                '  exit 0\n'
                'fi\n'
                'if [ "$1" = get ] && [ "$2" = deploy ] && [ "$3" = binder ]; then\n'
                '  printf \'[]\\n\'\n'
                '  exit 0\n'
                'fi\n'
                'exit 0\n'
            )
            kubectl.chmod(0o755)
            env = dict(os.environ)
            env.pop('RUNAI_INSTALLER_URL', None)
            env.pop('RUNAI_INSTALLER_SHA256', None)
            env.update({
                'PATH': f'{fake_bin}:{os.environ.get("PATH", "")}',
                'ANSIBLE_ROLES_PATH': str(ROOT / 'ansible/roles'),
                'ANSIBLE_HOME': str(root / 'ansible-home'),
                'ANSIBLE_LOCAL_TEMP': str(root / 'local-tmp'),
                'ANSIBLE_REMOTE_TMP': str(root / 'remote-tmp'),
                'ANSIBLE_ASYNC_DIR': str(root / 'async'),
                'ANSIBLE_NOCOLOR': '1',
                'RUNAI_VERSION': '3.0.26',
                'FAKE_RUNAI_RECORD': str(record),
                'FAKE_RUNAI_EXIT': str(exit_code),
                'FAKE_RUNAI_TRANSIENT': '1' if transient else '0',
            })
            result = subprocess.run([ANSIBLE, '-i', 'localhost,', str(playbook), *(['--check'] if check else [])],
                                    env=env, text=True, capture_output=True, timeout=60)
            invocation = json.loads(record.read_text()) if record.exists() else None
            diagnostics = workspace / 'runai-installer-logs'
            if invocation:
                self.assertEqual(Path(invocation['cwd']).resolve(), workspace.resolve())
                args = invocation['args']
                self.assertEqual(args[0], 'install')
                self.assertEqual(args[args.index('--config') + 1], str(repo / 'config.yaml'))
                self.assertEqual(args[args.index('--kubeconfig') + 1], str(kubeconfig))
                self.assertIn('--yes', args)
                self.assertNotIn('--skip-preflight', args)
                self.assertEqual(args[args.index('--step-timeout') + 1], '15m0s')
                self.assertEqual(args[args.index('--execution-timeout') + 1], '60m0s')
                self.assertEqual(diagnostics.stat().st_mode & 0o777, 0o700)
                self.assertTrue((diagnostics / 'status.json').exists())
                self.assertEqual(json.loads((diagnostics / 'status.json').read_text())['outcome'], 'failed' if exit_code else 'succeeded')
                self.assertTrue((diagnostics / 'events.ndjson').exists())
            return result, invocation

    def test_installs_with_explicit_paths_and_diagnostics(self):
        result, invocation = self.execute()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIsNotNone(invocation)
        self.assertIn('Run:ai installation completed', result.stdout)

    def test_installer_failure_fails_the_playbook(self):
        result, invocation = self.execute(exit_code=21)
        self.assertNotEqual(result.returncode, 0)
        self.assertIsNotNone(invocation)
        self.assertEqual(invocation['attempt'], 1)
        self.assertIn('Run:ai installation failed', result.stdout)
        self.assertNotIn('Run:ai installation completed', result.stdout)

    def test_missing_installer_fails_before_execution(self):
        result, invocation = self.execute(missing_installer=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIsNone(invocation)
        self.assertIn('Run the full bootstrap first', result.stdout)

    def test_check_mode_does_not_install(self):
        result, invocation = self.execute(check=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIsNone(invocation)
        self.assertNotIn('Run:ai installation completed', result.stdout)

    def test_transient_api_failure_is_retried(self):
        result, invocation = self.execute(transient=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(invocation['attempt'], 2)
