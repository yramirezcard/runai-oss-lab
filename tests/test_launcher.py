"""Exercise the setup entry point without installing packages or provisioning."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class LauncherTests(unittest.TestCase):
    def launch(self, *args, preflight_rc=0, ansible_rc=0, unit_state='dead', env_extra=None):
        with tempfile.TemporaryDirectory(prefix='workshop launch ') as temp:
            work = Path(temp)
            scripts = work / 'repo/scripts'
            (scripts / 'lib').mkdir(parents=True)
            (work / 'repo/config').mkdir()
            shutil.copy2(ROOT / 'scripts/brev-setup.sh', scripts / 'brev-setup.sh')
            (scripts / 'lib/workshop.sh').write_text('''WORKSHOP_ROOT="$MOCK_WORK/repo"
source "$WORKSHOP_ROOT/config/defaults.env"
fail() { printf 'ERROR: %s\\n' "$*" >&2; exit 1; }
''')
            (work / 'repo/config/defaults.env').write_text(''': "${WORKSHOP_PORT:=3000}"
: "${LAB_CWD:=$MOCK_WORK/labs}"
: "${RUNAI_URL:=https://runai.example}"
''')
            (scripts / '00-preflight.sh').write_text(
                f'echo preflight-output\necho preflight-error >&2\nexit {preflight_rc}\n'
            )
            bindir = work / 'bin'
            bindir.mkdir()
            commands = {
                'sudo': 'echo "$*" >> "$MOCK_WORK/sudo-calls"',
                'systemctl': f'echo {unit_state}',
                'ansible-playbook': f'''/usr/bin/python3 -c 'import json,sys; print(json.dumps(sys.argv[1:]))' "$@" > "$MOCK_WORK/ansible-args"
echo ansible-output
echo 'FAILED - RETRYING: [localhost]: wait (3 retries left).'
exit {ansible_rc}''',
            }
            for name, body in commands.items():
                path = bindir / name
                path.write_text('#!/bin/sh\n' + body + '\n')
                path.chmod(0o755)
            env = dict(os.environ, HOME=temp, MOCK_WORK=temp, PATH=f'{bindir}:/usr/bin:/bin')
            env.pop('LAB_SETUP_UNIT', None)
            env.update(env_extra or {})
            result = subprocess.run(
                ['/bin/bash', str(scripts / 'brev-setup.sh'), *args], cwd=work,
                env=env, text=True, capture_output=True,
            )
            log = (work / 'setup.log').read_text()
            sudo_calls = (work / 'sudo-calls').read_text() if (work / 'sudo-calls').exists() else ''
            ansible_args = json.loads((work / 'ansible-args').read_text()) if (work / 'ansible-args').exists() else None
            return result, log, sudo_calls, ansible_args

    def test_runs_from_another_directory_and_forwards_arguments(self):
        result, log, sudo_calls, args = self.launch('--tags', 'workshop', '--extra-vars', 'message=two words')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(args[-4:], ['--tags', 'workshop', '--extra-vars', 'message=two words'])
        self.assertIn('apt-get update', sudo_calls)
        self.assertIn('apt-get install -y ansible-core', sudo_calls)
        self.assertIn('preflight-error', log)
        self.assertIn('ansible-output', log)
        self.assertIn('Requested setup roles completed', log)
        self.assertEqual(result.stdout, log)

    def test_default_run_hands_runai_roles_to_a_systemd_unit(self):
        result, log, sudo_calls, args = self.launch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(args[-2:], ['--tags', 'host,tooling,workspace,k3d,node-labels,ingress-tls-dns,'
                                     'fake-gpu-operator,gpu-operator,workshop'])
        unit_call = next(line for line in sudo_calls.splitlines() if line.startswith('systemd-run'))
        self.assertIn('--unit=runai-oss-setup', unit_call)
        self.assertIn('--setenv=RUNAI_URL=https://runai.example', unit_call)
        self.assertIn('--setenv=LAB_SETUP_UNIT=runai-oss-setup', unit_call)
        self.assertTrue(unit_call.endswith('scripts/brev-setup.sh --tags runai,runai-cli,workload-preload'))
        self.assertIn('Base setup completed', log)
        self.assertNotIn('Requested setup roles completed', log)

    def test_refuses_to_start_while_runai_unit_is_running(self):
        result, log, sudo_calls, args = self.launch(unit_state='running')
        self.assertEqual(result.returncode, 1)
        self.assertIn('still running in runai-oss-setup', log)
        self.assertEqual(sudo_calls, '')
        self.assertIsNone(args)

    def test_runai_unit_runs_its_roles_in_the_foreground(self):
        result, log, sudo_calls, args = self.launch(
            '--tags', 'runai,runai-cli,workload-preload', unit_state='running',
            env_extra={'LAB_SETUP_UNIT': 'runai-oss-setup'},
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(args[-2:], ['--tags', 'runai,runai-cli,workload-preload'])
        self.assertNotIn('systemd-run', sudo_calls)
        self.assertIn('Requested setup roles completed', log)

    def test_retry_lines_lose_the_failed_prefix(self):
        result, log, _, _ = self.launch('--tags', 'runai')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('RETRYING: [localhost]: wait', log)
        self.assertNotIn('FAILED - RETRYING', log)

    def test_preflight_failure_stops_before_package_installation(self):
        result, log, sudo_calls, args = self.launch(preflight_rc=23)
        self.assertEqual(result.returncode, 23)
        self.assertIn('preflight-error', log)
        self.assertEqual(sudo_calls, '')
        self.assertIsNone(args)
        self.assertNotIn('Requested setup roles completed', log)

    def test_ansible_failure_propagates_through_logging(self):
        result, log, _, _ = self.launch(ansible_rc=7)
        self.assertEqual(result.returncode, 7)
        self.assertIn('ansible-output', log)
        self.assertNotIn('Requested setup roles completed', log)

    def test_help_does_not_provision(self):
        result, log, sudo_calls, args = self.launch('--help')
        self.assertEqual(result.returncode, 0)
        self.assertIn('Usage:', log)
        self.assertNotIn('preflight-output', log)
        self.assertEqual(sudo_calls, '')
        self.assertIsNone(args)
