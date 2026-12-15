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
        self.assertIn('Install the NVIDIA driver on the host', gpu)
        self.assertIn('nvidia_runtime_drop_in', gpu)
        self.assertGreater(gpu.index('until: nvidia_drop_in.rc == 0'), gpu.index('Install the GPU Operator'))
        confirm = gpu.split('Confirm K3s imported the NVIDIA runtime', 1)[1]
        self.assertIn('crictl', confirm)
        self.assertIn('until: nvidia_runtime_name in', confirm)
        self.assertNotIn('nvidia_containerd_config', confirm.split('- name:', 1)[0])
        defaults = (ROOT / 'ansible/roles/07-gpu-operator/defaults/main.yml').read_text()
        self.assertIn('nvidia_runtime_name: nvidia-container-runtime', defaults)
        self.assertNotIn('reload-gpu-runtime.py', gpu)
        self.assertNotIn('check-gpu-node.py', gpu)
        installer = (ROOT / 'ansible/roles/07-gpu-operator/files/install-gpu-userspace.sh').read_text()
        self.assertIn('--kernel-module-type=open', installer)
        self.assertIn('--no-drm', installer)
        self.assertIn('linux-headers-', installer)
        self.assertIn('CONFIG_CC_VERSION_TEXT', installer)
        self.assertIn('cc-bin', installer)
        self.assertNotIn('--compiler', installer)
        self.assertIn('hidden-nvidia-modules', installer)
        self.assertIn('fuser -k', installer)
        self.assertIn('nvidia_nvlink', installer)
        self.assertIn('nvidia-cdi-refresh.path', installer)
        unmask = installer.split('unmask_nvidia_services()')[1].split('}', 1)[0]
        self.assertNotIn('nvidia-cdi-refresh', unmask)
        self.assertTrue((ROOT / 'ansible/roles/00-host/files/mask-nvidia-cdi-refresh.py').is_file())
        self.assertTrue((ROOT / 'ansible/roles/00-host/files/raise-inotify-limits.py').is_file())
        self.assertTrue((ROOT / 'scripts/setup-status.py').is_file())
        workshop_unit = (ROOT / 'ansible/roles/08-workshop/templates/workshop.service.j2').read_text()
        self.assertIn('Conflicts=runai-oss-setup-status.service', workshop_unit)
        host = (ROOT / 'ansible/roles/00-host/tasks/main.yml').read_text()
        self.assertIn('mask-nvidia-cdi-refresh.py', host)
        self.assertIn('raise-inotify-limits.py', host)
        self.assertNotIn("'build-essential'", host)
        self.assertIn('install_recommends: false', host)
        self.assertIn("nrconf{restart} = 'l'", host)
        self.assertIn('NEEDRESTART_MODE: l', (ROOT / 'ansible/site.yml').read_text())
        self.assertIn('--no-install-recommends', installer)
        self.assertIn('NEEDRESTART_MODE=l', installer)
        self.assertLess(host.index('Keep apt from restarting services during setup'), host.index('Raise inotify limits for nested k3d'))
        self.assertLess(host.index('Raise inotify limits for nested k3d'), host.index('Check the Docker daemon'))
        gpu_node = (ROOT / 'ansible/roles/07-gpu-operator/files/ensure-gpu-node.py').read_text()
        self.assertIn('/readyz', gpu_node)
        self.assertIn('--no-kernel-module', installer)
        self.assertIn('nvidia-kernel', installer)
        values = (ROOT / 'ansible/roles/07-gpu-operator/files/values.yaml').read_text()
        self.assertIn('driver:\n  enabled: false', values)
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

    def run_inotify_helper(self, *, instances, watches, work=None):
        work = work or (self.base / 'inotify')
        work.mkdir(exist_ok=True)
        backup = work / 'state'
        backup.mkdir(exist_ok=True)
        inotify_dir = work / 'proc'
        inotify_dir.mkdir(exist_ok=True)
        (inotify_dir / 'max_user_instances').write_text(f'{instances}\n')
        (inotify_dir / 'max_user_watches').write_text(f'{watches}\n')
        drop_in = work / 'sysctl.d' / '99-runai-oss-lab-inotify.conf'
        sysctl = work / 'sysctl'
        if not sysctl.exists():
            sysctl.write_text(
                '#!/bin/sh\n'
                'key="${2%%=*}"\n'
                'value="${2#*=}"\n'
                f'printf "%s\\n" "$value" > "{inotify_dir}/${{key##*.}}"\n'
            )
            sysctl.chmod(0o755)
        result = subprocess.run(
            ['python3', str(ROOT / 'ansible/roles/00-host/files/raise-inotify-limits.py'),
             '--backup-dir', str(backup), '--drop-in', str(drop_in),
             '--inotify-dir', str(inotify_dir), '--sysctl-bin', str(sysctl)],
            capture_output=True, text=True)
        return result, drop_in, backup, inotify_dir

    def test_inotify_helper_raises_instances_without_lowering_watches(self):
        result, drop_in, backup, inotify_dir = self.run_inotify_helper(
            instances=128, watches=1004867)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), 'raised')
        drop_text = drop_in.read_text()
        self.assertIn('fs.inotify.max_user_instances = 8192', drop_text)
        self.assertNotIn('max_user_watches', drop_text)
        orig = (backup / 'inotify-sysctl.orig').read_text()
        self.assertIn('fs.inotify.max_user_instances = 128', orig)
        self.assertNotIn('max_user_watches', orig)
        self.assertEqual((inotify_dir / 'max_user_instances').read_text().strip(), '8192')
        self.assertEqual((inotify_dir / 'max_user_watches').read_text().strip(), '1004867')
        again, *_ = self.run_inotify_helper(instances=8192, watches=1004867, work=inotify_dir.parent)
        self.assertEqual(again.returncode, 0, again.stderr)
        self.assertEqual(again.stdout.strip(), 'already-raised')
        self.assertEqual((inotify_dir / 'max_user_watches').read_text().strip(), '1004867')

    def test_inotify_helper_leaves_sufficient_limits_alone(self):
        result, drop_in, backup, _inotify_dir = self.run_inotify_helper(
            instances=8192, watches=524288)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), 'already-raised')
        self.assertFalse(drop_in.exists())
        self.assertFalse((backup / 'inotify-sysctl.orig').exists())
        self.assertFalse((backup / 'inotify-sysctl').exists())

    def test_inotify_helper_raises_watches_only_when_below_the_floor(self):
        result, drop_in, backup, inotify_dir = self.run_inotify_helper(
            instances=128, watches=8192)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), 'raised')
        drop_text = drop_in.read_text()
        self.assertIn('fs.inotify.max_user_instances = 8192', drop_text)
        self.assertIn('fs.inotify.max_user_watches = 524288', drop_text)
        orig = (backup / 'inotify-sysctl.orig').read_text()
        self.assertIn('fs.inotify.max_user_instances = 128', orig)
        self.assertIn('fs.inotify.max_user_watches = 8192', orig)
        self.assertEqual((inotify_dir / 'max_user_instances').read_text().strip(), '8192')
        self.assertEqual((inotify_dir / 'max_user_watches').read_text().strip(), '524288')

    def test_gpu_userspace_requires_the_driver_version(self):
        script = ROOT / 'ansible/roles/07-gpu-operator/files/install-gpu-userspace.sh'
        missing = subprocess.run(['bash', str(script)], capture_output=True, text=True)
        self.assertEqual(missing.returncode, 2)
        self.assertIn('--version is required', missing.stderr)
        incomplete = subprocess.run(['bash', str(script), '--version'], capture_output=True, text=True)
        self.assertEqual(incomplete.returncode, 2)

    def gpu_install_dry_run(self, *, kernel_line, smi=None, version='615.71.09',
                            device=True, disk=None, module=True):
        work = self.base / 'gpu-install'
        work.mkdir(exist_ok=True)
        bindir = work / 'bin'
        bindir.mkdir(exist_ok=True)
        device_path = work / 'nvidia0'
        if device:
            device_path.touch()
        elif device_path.exists():
            device_path.unlink()
        version_path = work / 'nvidia-version'
        if module:
            version_path.write_text(kernel_line + '\n')
        elif version_path.exists():
            version_path.unlink()
        smi_path = bindir / 'nvidia-smi'
        if smi is None:
            smi_path.write_text('#!/bin/sh\nexit 1\n')
        else:
            smi_path.write_text(f'#!/bin/sh\nprintf "%s\\n" "{smi}"\n')
        smi_path.chmod(0o755)
        if disk is None:
            disk = kernel_line
            for token in kernel_line.split():
                if token[0].isdigit() and '.' in token:
                    disk = token
                    break
        modinfo = bindir / 'modinfo'
        modinfo.write_text(
            '#!/bin/sh\n'
            f'if [ "$1" = -F ] && [ "$2" = version ]; then printf "%s\\n" "{disk}"; exit 0; fi\n'
            'exit 1\n'
        )
        modinfo.chmod(0o755)
        docker = bindir / 'docker'
        docker.write_text('#!/bin/sh\necho docker-should-not-run >&2\nexit 99\n')
        docker.chmod(0o755)
        env = {
            **os.environ,
            'PATH': f'{bindir}:/usr/bin:/bin',
            'NVIDIA_DEVICE': str(device_path),
            'NVIDIA_DRIVER_VERSION_FILE': str(version_path),
        }
        script = ROOT / 'ansible/roles/07-gpu-operator/files/install-gpu-userspace.sh'
        return subprocess.run(
            ['bash', str(script), '--version', version, '--dry-run'],
            capture_output=True, text=True, env=env,
        )

    def gpu_install_fields(self, result):
        fields = {}
        for line in result.stdout.splitlines():
            if '=' in line:
                key, value = line.split('=', 1)
                fields[key] = value
        return fields

    def test_gpu_install_replaces_kernel_when_the_module_is_unloaded(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09',
            module=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'kernel')
        self.assertEqual(fields['install_version'], '615.71.09')

    def test_gpu_install_replaces_a_kernel_older_than_r615(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX x86_64 Kernel Module  550.127.05',
            smi='550.127.05',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'kernel')
        self.assertEqual(fields['install_version'], '615.71.09')
        self.assertEqual(fields['status'], 'changed')
        self.assertNotIn('docker-should-not-run', result.stderr)

    def test_gpu_install_replaces_r610(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  610.57.04',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'kernel')
        self.assertEqual(fields['kernel_major'], '610')

    def test_gpu_install_replaces_on_disk_modules_older_than_r615(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09',
            smi='615.71.09',
            disk='595.112.07',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'kernel')
        self.assertEqual(fields['install_version'], '615.71.09')

    def test_gpu_install_keeps_matching_r615(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09',
            smi='615.71.09',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'unchanged')
        self.assertEqual(fields['status'], 'unchanged')
        self.assertNotIn('install_version', fields)

    def test_gpu_install_adds_userspace_when_r615_kernel_has_none(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'userspace')
        self.assertEqual(fields['install_version'], '615.71.09')
        self.assertEqual(fields['status'], 'changed')

    def test_gpu_install_keeps_any_r615_kernel(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.80.00',
            smi='615.80.00',
            version='615.71.09',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'unchanged')

    def test_gpu_install_matches_userspace_to_an_existing_r615_kernel(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.80.00',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        fields = self.gpu_install_fields(result)
        self.assertEqual(fields['plan'], 'userspace')
        self.assertEqual(fields['install_version'], '615.80.00')

    def test_gpu_install_dry_run_requires_the_device(self):
        result = self.gpu_install_dry_run(
            kernel_line='NVRM version: NVIDIA UNIX Open Kernel Module  615.71.09',
            device=False,
        )
        self.assertEqual(result.returncode, 1)
        self.assertIn('/dev/nvidia0 is missing', result.stderr)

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
