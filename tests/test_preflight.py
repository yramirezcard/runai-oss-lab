"""Run the actual preflight with controlled host capabilities, without provisioning."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipIf(os.geteuid() == 0, 'Preflight must run as a non-root learner')
class PreflightTests(unittest.TestCase):
    def run_preflight(self, *, cpus=24, free_gib=180, cgroup='cgroup2fs', sudo_rc=0,
                      gpu=True, module=True,
                      module_text='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09\n'):
        with tempfile.TemporaryDirectory() as temp:
            bindir = Path(temp)
            probes = bindir / 'gpu-probes'
            device = bindir / 'nvidia0'
            version = bindir / 'nvidia-version'
            if gpu:
                device.touch()
            if module:
                version.write_text(module_text)
            commands = {
                'uname': 'case "$1" in -s) echo Linux;; -m) echo x86_64;; esac',
                'id': 'echo ubuntu',
                'nproc': f'echo {cpus}',
                'df': f"printf 'Filesystem 1024-blocks Used Available Capacity Mounted\\nmock 999999999 0 {free_gib * 1024 * 1024} 0%% /\\n'",
                'awk': 'case "$1" in *MemTotal*) echo 64;; *) exec /usr/bin/awk "$@";; esac',
                'stat': f'echo {cgroup}',
                'sudo': f'exit {sudo_rc}',
            }
            # Make unexpected NVIDIA probes observable even on a GPU development VM.
            for name in ('nvidia-smi', 'nvidia-ctk'):
                commands[name] = f'touch "{probes}"; exit 99'
            for name, body in commands.items():
                path = bindir / name
                path.write_text('#!/bin/sh\n' + body + '\n')
                path.chmod(0o755)
            env = dict(os.environ, PATH=f'{bindir}:/usr/bin:/bin',
                       NVIDIA_DEVICE=str(device), NVIDIA_DRIVER_VERSION_FILE=str(version))
            # Supply a supported OS without depending on the test runner's distro.
            wrapper = '''source() {
              if [[ $1 == /etc/os-release ]]; then ID=ubuntu; VERSION_ID=24.04;
              else builtin source "$@"; fi
            }
            source "$1"
            '''
            result = subprocess.run(
                ['/bin/bash', '-c', wrapper, str(ROOT / 'scripts/00-preflight.sh'), str(ROOT / 'scripts/00-preflight.sh')],
                env=env, text=True, capture_output=True,
            )
            self.assertFalse(probes.exists(), 'Preflight probed an NVIDIA prerequisite')
            return result

    def test_gpu_host_without_nvidia_userspace_passes(self):
        result = self.run_preflight()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('NVIDIA kernel module', result.stdout)

    def test_gpu_host_with_an_older_kernel_module_passes(self):
        result = self.run_preflight(
            module_text='NVRM version: NVIDIA UNIX x86_64 Kernel Module  550.127.05\n')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('550.127.05', result.stdout)

    def test_host_without_a_gpu_is_rejected(self):
        result = self.run_preflight(gpu=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('No NVIDIA GPU found', result.stderr)

    def test_gpu_without_a_loaded_kernel_module_is_rejected(self):
        result = self.run_preflight(module=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('kernel module is not loaded', result.stderr)

    def test_platform_cpu_minimum_is_still_enforced(self):
        result = self.run_preflight(cpus=8)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('24 vCPU', result.stderr)

    def test_platform_disk_minimum_is_still_enforced(self):
        result = self.run_preflight(free_gib=100)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('180 GiB', result.stderr)

    def test_cgroup_v2_is_still_required(self):
        result = self.run_preflight(cgroup='tmpfs')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('cgroup v2', result.stderr)

    def test_unattended_sudo_is_still_required(self):
        self.assertNotEqual(self.run_preflight(sudo_rc=1).returncode, 0)
