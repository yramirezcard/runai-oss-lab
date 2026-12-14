"""Exercise the Brev console wrapper without talking to systemd."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SetupScriptTests(unittest.TestCase):
    def run_wrapper(self, unit_state='dead', systemd_run_rc=0):
        with tempfile.TemporaryDirectory(prefix='brev wrapper ') as temp:
            work = Path(temp)
            home = work / 'home/ubuntu'
            repo = home / 'runai-oss-lab'
            (repo / 'scripts').mkdir(parents=True)
            (repo / 'scripts/brev-setup.sh').write_text('#!/bin/bash\necho should-not-run\n')
            (repo / 'scripts/brev-setup.sh').chmod(0o755)
            shutil.copy2(ROOT / 'brev/setup-script.sh', work / 'setup-script.sh')
            bindir = work / 'bin'
            bindir.mkdir()
            (bindir / 'systemctl').write_text(
                f'#!/bin/sh\necho {unit_state}\n'
            )
            (bindir / 'sudo').write_text(
                f'''#!/bin/sh
echo "$*" >> "{work / 'sudo-calls'}"
if [ "$1" = systemd-run ]; then
  exit {systemd_run_rc}
fi
exit 0
'''
            )
            for name in ('systemctl', 'sudo'):
                (bindir / name).chmod(0o755)
            env = dict(os.environ, HOME=str(home), PATH=f'{bindir}:/usr/bin:/bin', USER='root')
            result = subprocess.run(
                ['/bin/bash', str(work / 'setup-script.sh')],
                cwd=work, env=env, text=True, capture_output=True,
            )
            sudo_calls = (work / 'sudo-calls').read_text() if (work / 'sudo-calls').exists() else ''
            envfile = (repo / '.env').read_text() if (repo / '.env').exists() else ''
            return result, sudo_calls, envfile

    def test_starts_setup_without_waiting_and_exits_zero(self):
        result, sudo_calls, envfile = self.run_wrapper()
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('RUNAI_DOMAIN=', envfile)
        self.assertIn('--no-block', sudo_calls)
        self.assertIn('--unit=runai-oss-setup', sudo_calls)
        self.assertIn('--property=Type=exec', sudo_calls)
        self.assertIn('--property=RemainAfterExit=yes', sudo_calls)
        self.assertIn('scripts/brev-setup.sh', sudo_calls)
        self.assertIn('Brev Build success means the VM is up', result.stdout)
        self.assertNotIn('should-not-run', result.stdout)

    def test_leaves_a_running_unit_alone(self):
        result, sudo_calls, _ = self.run_wrapper(unit_state='running')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('already running', result.stdout)
        self.assertNotIn('systemd-run', sudo_calls)

    def test_leaves_a_completed_unit_alone(self):
        result, sudo_calls, _ = self.run_wrapper(unit_state='exited')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('already completed', result.stdout)
        self.assertNotIn('systemd-run', sudo_calls)

    def test_systemd_run_failure_is_a_wrapper_error(self):
        result, sudo_calls, _ = self.run_wrapper(systemd_run_rc=1)
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn('systemd-run failed', result.stdout)
        self.assertIn('systemd-run', sudo_calls)
