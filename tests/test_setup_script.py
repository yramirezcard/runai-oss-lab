"""Exercise the Brev console wrapper without talking to systemd."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SetupScriptTests(unittest.TestCase):
    def run_wrapper(self, setup_sub='dead', status_sub='dead', workshop_sub='dead',
                    systemd_run_rc=0):
        with tempfile.TemporaryDirectory(prefix='brev wrapper ') as temp:
            work = Path(temp)
            home = work / 'home/ubuntu'
            repo = home / 'runai-oss-lab'
            (repo / 'scripts').mkdir(parents=True)
            (repo / 'scripts/brev-setup.sh').write_text('#!/bin/bash\necho should-not-run\n')
            (repo / 'scripts/brev-setup.sh').chmod(0o755)
            (repo / 'scripts/setup-status.py').write_text('print("status")\n')
            shutil.copy2(ROOT / 'brev/setup-script.sh', work / 'setup-script.sh')
            bindir = work / 'bin'
            bindir.mkdir()
            (bindir / 'systemctl').write_text(
                f'''#!/bin/sh
for arg in "$@"; do
  case "$arg" in
    runai-oss-setup-status) printf '%s\\n' '{status_sub}'; exit 0 ;;
    runai-oss-workshop) printf '%s\\n' '{workshop_sub}'; exit 0 ;;
    runai-oss-setup) printf '%s\\n' '{setup_sub}'; exit 0 ;;
  esac
done
printf 'dead\\n'
'''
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
            (bindir / 'python3').write_text('#!/bin/sh\nexit 0\n')
            for name in ('systemctl', 'sudo', 'python3'):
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
        self.assertIn('--unit=runai-oss-setup-status', sudo_calls)
        self.assertIn('--unit=runai-oss-setup', sudo_calls)
        self.assertIn('setup-status.py', sudo_calls)
        self.assertIn('scripts/brev-setup.sh', sudo_calls)
        self.assertIn('Open the :3000 tunnel', result.stdout)
        self.assertNotIn('should-not-run', result.stdout)

    def test_leaves_a_running_unit_alone(self):
        result, sudo_calls, _ = self.run_wrapper(setup_sub='running', status_sub='running')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('already running', result.stdout)
        self.assertNotIn('systemd-run', sudo_calls)

    def test_leaves_a_completed_unit_alone(self):
        result, sudo_calls, _ = self.run_wrapper(setup_sub='exited', workshop_sub='running')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('already completed', result.stdout)
        self.assertNotIn('systemd-run', sudo_calls)

    def test_systemd_run_failure_is_a_wrapper_error(self):
        result, sudo_calls, _ = self.run_wrapper(systemd_run_rc=1)
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn('systemd-run', sudo_calls)


class SetupStatusTests(unittest.TestCase):
    def test_print_renders_in_progress_page(self):
        with tempfile.TemporaryDirectory(prefix='setup status ') as temp:
            home = Path(temp)
            (home / 'setup.log').write_text('Installing host packages\n')
            bindir = home / 'bin'
            bindir.mkdir()
            (bindir / 'systemctl').write_text("#!/bin/sh\nprintf '%s\\n' running\n")
            (bindir / 'systemctl').chmod(0o755)
            result = subprocess.run(
                ['/usr/bin/python3', str(ROOT / 'scripts/setup-status.py'), '--print'],
                env={**os.environ, 'HOME': str(home), 'PATH': f'{bindir}:/usr/bin:/bin'},
                text=True, capture_output=True, check=True,
            )
            self.assertIn('Setup in progress', result.stdout)
            self.assertIn('refresh', result.stdout)
            self.assertIn('Installing host packages', result.stdout)
            self.assertIn('running', result.stdout)

    def test_print_renders_failed_page(self):
        with tempfile.TemporaryDirectory(prefix='setup status ') as temp:
            home = Path(temp)
            (home / 'setup.log').write_text('TASK [00-host] fatal\n')
            bindir = home / 'bin'
            bindir.mkdir()
            (bindir / 'systemctl').write_text("#!/bin/sh\nprintf '%s\\n' failed\n")
            (bindir / 'systemctl').chmod(0o755)
            result = subprocess.run(
                ['/usr/bin/python3', str(ROOT / 'scripts/setup-status.py'), '--print'],
                env={**os.environ, 'HOME': str(home), 'PATH': f'{bindir}:/usr/bin:/bin'},
                text=True, capture_output=True, check=True,
            )
            self.assertIn('Setup failed', result.stdout)
            self.assertIn('TASK [00-host] fatal', result.stdout)
