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
            self.assertNotIn('99-runai-oss-lab-inotify.conf', sudo_calls)
            self.assertNotIn('inotify-sysctl', sudo_calls)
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

    def teardown_all_with_nvidia_state(self, *present_markers):
        with tempfile.TemporaryDirectory(prefix='teardown-nvidia-') as temp:
            home = Path(temp)
            bindir = home / 'bin'
            bindir.mkdir()
            sudo_log = home / 'sudo.log'
            markers = ' '.join(present_markers)
            (bindir / 'sudo').write_text(
                '#!/bin/sh\n'
                'printf "%s\\n" "$*" >> "$TEARDOWN_SUDO_LOG"\n'
                f'MARKERS="{markers}"\n'
                'if [ "$1" = test ] && [ "$2" = -f ]; then\n'
                '  case "$3" in\n'
                '    */nvidia-kernel) [ -n "$MARKERS" ] && echo "$MARKERS" | grep -qw nvidia-kernel; exit $? ;;\n'
                '    */nvidia-userspace) [ -n "$MARKERS" ] && echo "$MARKERS" | grep -qw nvidia-userspace; exit $? ;;\n'
                '    *) exit 1 ;;\n'
                '  esac\n'
                'fi\n'
                'exit 0\n'
            )
            for name, body in {
                'nvidia-installer': '#!/bin/sh\necho uninstall-ran >> "$TEARDOWN_SUDO_LOG"\nexit 0\n',
                'helm': '#!/bin/sh\nexit 0\n',
                'docker': '#!/bin/sh\nexit 0\n',
                'kubectl': '#!/bin/sh\nexit 1\n',
            }.items():
                path = bindir / name
                path.write_text(body)
                path.chmod(0o755)
            (bindir / 'sudo').chmod(0o755)
            (home / 'runai-oss-labs').mkdir()
            env = dict(
                os.environ,
                HOME=str(home),
                PATH=f'{bindir}:/usr/bin:/bin',
                TEARDOWN_SUDO_LOG=str(sudo_log),
            )
            result = subprocess.run(
                ['/bin/bash', str(TEARDOWN), '--yes', '--all'],
                cwd='/tmp', env=env, text=True, capture_output=True, check=False,
            )
            log = sudo_log.read_text() if sudo_log.exists() else ''
            return result, log

    def test_all_keeps_a_replaced_kernel_module(self):
        result, log = self.teardown_all_with_nvidia_state('nvidia-kernel', 'nvidia-userspace')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('Kept the r615 NVIDIA kernel module', result.stdout)
        self.assertNotIn('Uninstalling the NVIDIA userspace', result.stdout)
        self.assertNotIn('nvidia-installer --uninstall', log)
        self.assertNotIn('uninstall-ran', log)

    def test_all_uninstalls_userspace_when_the_kernel_was_not_replaced(self):
        result, log = self.teardown_all_with_nvidia_state('nvidia-userspace')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('Uninstalling the NVIDIA userspace that setup installed.', result.stdout)
        self.assertIn('nvidia-installer --uninstall --silent', log)

    def test_all_restores_inotify_limits(self):
        with tempfile.TemporaryDirectory(prefix='teardown-inotify-') as temp:
            home = Path(temp)
            bindir = home / 'bin'
            bindir.mkdir()
            sudo_log = home / 'sudo.log'
            (bindir / 'sudo').write_text(
                '#!/bin/sh\n'
                'printf "%s\\n" "$*" >> "$TEARDOWN_SUDO_LOG"\n'
                'if [ "$1" = test ]; then\n'
                '  case "$3" in\n'
                '    */inotify-sysctl|*/inotify-sysctl.orig|/etc/sysctl.d/99-runai-oss-lab-inotify.conf)\n'
                '      exit 0 ;;\n'
                '    *) exit 1 ;;\n'
                '  esac\n'
                'fi\n'
                'exit 0\n'
            )
            for name, body in {
                'helm': '#!/bin/sh\nexit 0\n',
                'docker': '#!/bin/sh\nexit 0\n',
                'kubectl': '#!/bin/sh\nexit 1\n',
            }.items():
                path = bindir / name
                path.write_text(body)
                path.chmod(0o755)
            (bindir / 'sudo').chmod(0o755)
            (home / 'runai-oss-labs').mkdir()
            env = dict(
                os.environ,
                HOME=str(home),
                PATH=f'{bindir}:/usr/bin:/bin',
                TEARDOWN_SUDO_LOG=str(sudo_log),
            )
            result = subprocess.run(
                ['/bin/bash', str(TEARDOWN), '--yes', '--all'],
                cwd='/tmp', env=env, text=True, capture_output=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
            log = sudo_log.read_text()
            self.assertIn('rm -rf -- /etc/sysctl.d/99-runai-oss-lab-inotify.conf', log)
            self.assertIn('sysctl -p /var/lib/runai-oss-lab/inotify-sysctl.orig', log)
            self.assertIn('Restored the original inotify limits.', result.stdout)
