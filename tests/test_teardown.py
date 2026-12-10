"""Exercise teardown guards without changing the live cluster."""
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
TEARDOWN = ROOT / 'scripts/teardown.sh'


def _sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class TeardownTests(unittest.TestCase):
    def test_help_does_not_change_the_host(self):
        before = _sha256(Path('/etc/hosts'))
        result = subprocess.run(
            ['/bin/bash', str(TEARDOWN), '--help'],
            cwd='/tmp', text=True, capture_output=True, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('--purge-workspace', result.stdout)
        self.assertIn('--all', result.stdout)
        self.assertEqual(_sha256(Path('/etc/hosts')), before)

    def test_prompt_is_required_without_a_terminal(self):
        result = subprocess.run(
            ['/bin/bash', str(TEARDOWN)],
            cwd='/tmp', text=True, capture_output=True, stdin=subprocess.DEVNULL, check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('--yes', result.stderr)
        self.assertNotIn('Deleting k3d cluster', result.stdout)

    def test_yes_uses_sudo_for_privileged_cleanup_and_keeps_the_workspace(self):
        hosts = Path('/etc/hosts')
        unit = Path('/etc/systemd/system/runai-oss-workshop.service')
        uninstall = Path('/usr/local/bin/k3s-uninstall.sh')
        workspace = Path.home() / 'runai-oss-labs'
        bashrc = Path.home() / '.bashrc'
        kubeconfig = Path.home() / '.kube/k3s.yaml'
        before = {
            'hosts': _sha256(hosts),
            'unit': unit.exists(),
            'uninstall': uninstall.exists(),
            'workspace': workspace.exists(),
            'bashrc': _sha256(bashrc) if bashrc.exists() else None,
            'kubeconfig': _sha256(kubeconfig) if kubeconfig.exists() else None,
        }
        with tempfile.TemporaryDirectory(prefix='teardown-test-') as temp:
            home = Path(temp)
            bindir = home / 'bin'
            bindir.mkdir()
            sudo_log = home / 'sudo.log'
            (bindir / 'sudo').write_text(
                '#!/bin/sh\nprintf "%s\\n" "$*" >> "$TEARDOWN_SUDO_LOG"\nexit 0\n'
            )
            (bindir / 'kubectl').write_text('#!/bin/sh\nexit 1\n')
            for name in ('sudo', 'kubectl'):
                (bindir / name).chmod(0o755)
            (home / 'runai-oss-labs').mkdir()
            (home / '.bashrc').write_text(
                '# BEGIN Runai workshop kubeconfig\nexport KUBECONFIG="$HOME/.kube/k3s.yaml"\n'
                '# END Runai workshop kubeconfig\nkeep-this\n'
            )
            env = dict(
                os.environ,
                HOME=str(home),
                PATH=f'{bindir}:/usr/bin:/bin',
                TEARDOWN_SUDO_LOG=str(sudo_log),
            )
            result = subprocess.run(
                ['/bin/bash', str(TEARDOWN), '--yes'],
                cwd='/tmp', env=env, text=True, capture_output=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
            sudo_calls = sudo_log.read_text()
            self.assertIn('systemctl daemon-reload', sudo_calls)
            if uninstall.exists():
                self.assertIn('/usr/local/bin/k3s-uninstall.sh', sudo_calls)
            if unit.exists():
                self.assertIn('runai-oss-workshop.service', sudo_calls)
            self.assertIn('Kept workspace', result.stdout)
            self.assertIn('Use --all to remove them too', result.stdout)
            self.assertIn('keep-this', (home / '.bashrc').read_text())
            self.assertNotIn('BEGIN Runai workshop kubeconfig', (home / '.bashrc').read_text())
            self.assertTrue((home / 'runai-oss-labs').is_dir())
        self.assertEqual(_sha256(hosts), before['hosts'])
        self.assertEqual(unit.exists(), before['unit'])
        self.assertEqual(uninstall.exists(), before['uninstall'])
        self.assertEqual(workspace.exists(), before['workspace'])
        if before['bashrc'] is not None:
            self.assertEqual(_sha256(bashrc), before['bashrc'])
        if before['kubeconfig'] is not None:
            self.assertEqual(_sha256(kubeconfig), before['kubeconfig'])
