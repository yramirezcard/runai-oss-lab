"""Exercise the Brev console wrapper without talking to systemd."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SetupScriptTests(unittest.TestCase):
    def run_wrapper(self, *, identity='ubuntu', setup_body='#!/bin/bash\necho setup-ran\n',
                    create_repo=True):
        with tempfile.TemporaryDirectory(prefix='brev wrapper ') as temp:
            work = Path(temp)
            home = work / 'home/ubuntu'
            repo = home / 'runai-oss-lab'
            if create_repo:
                (repo / 'scripts').mkdir(parents=True)
                (repo / 'scripts/brev-setup.sh').write_text(setup_body)
                (repo / 'scripts/brev-setup.sh').chmod(0o755)
            else:
                home.mkdir(parents=True)
            shutil.copy2(ROOT / 'brev/setup-script.sh', work / 'setup-script.sh')
            bindir = work / 'bin'
            bindir.mkdir()
            (bindir / 'id').write_text(
                '#!/bin/sh\n'
                'if [ "$1" = -un ]; then printf "%s\\n" "$MOCK_ID_UN"; exit 0; fi\n'
                'exec /usr/bin/id "$@"\n'
            )
            (bindir / 'sudo').write_text(
                f'''#!/bin/sh
echo "$*" >> "{work / 'sudo-calls'}"
for arg in "$@"; do
  case "$arg" in
    *brev-setup.sh)
      exec "$arg"
      ;;
  esac
done
exit 0
'''
            )
            for name in ('id', 'sudo'):
                (bindir / name).chmod(0o755)
            env = dict(
                os.environ,
                HOME=str(home),
                PATH=f'{bindir}:/usr/bin:/bin',
                USER=identity,
                MOCK_ID_UN=identity,
            )
            result = subprocess.run(
                ['/bin/bash', str(work / 'setup-script.sh')],
                cwd=work, env=env, text=True, capture_output=True,
            )
            sudo_calls = (work / 'sudo-calls').read_text() if (work / 'sudo-calls').exists() else ''
            envfile = (repo / '.env').read_text() if (repo / '.env').exists() else ''
            return result, sudo_calls, envfile

    def test_runs_setup_in_the_foreground_and_treats_success_as_ready(self):
        result, sudo_calls, envfile = self.run_wrapper()
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('RUNAI_DOMAIN=', envfile)
        self.assertIn('setup-ran', result.stdout)
        self.assertIn('brev-setup.sh exit code: 0', result.stdout)
        self.assertIn('cluster + course up', result.stdout)
        self.assertIn(':3000', result.stdout)
        self.assertNotIn('systemd-run', sudo_calls)
        self.assertNotIn('should-not-run', result.stdout)

    def test_drops_to_ubuntu_when_the_oneshot_is_not_the_learner(self):
        result, sudo_calls, _ = self.run_wrapper(identity='root')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('setup-ran', result.stdout)
        self.assertIn('-u ubuntu', sudo_calls)
        self.assertIn('scripts/brev-setup.sh', sudo_calls)
        self.assertNotIn('systemd-run', sudo_calls)
        self.assertNotIn('--no-block', sudo_calls)

    def test_propagates_setup_failure(self):
        result, _, _ = self.run_wrapper(setup_body='#!/bin/bash\necho setup-broke\nexit 9\n')
        self.assertEqual(result.returncode, 9, result.stdout)
        self.assertIn('setup-broke', result.stdout)
        self.assertIn('failed (rc=9)', result.stdout)

    def test_missing_repo_is_a_wrapper_error(self):
        result, sudo_calls, envfile = self.run_wrapper(create_repo=False)
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn('not found', result.stdout)
        self.assertEqual(sudo_calls, '')
        self.assertEqual(envfile, '')
