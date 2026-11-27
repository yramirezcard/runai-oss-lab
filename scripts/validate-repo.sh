#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
python3 scripts/check-content.py
while IFS= read -r script; do bash -n "$script"; done < <(find scripts -type f -name '*.sh')
python3 - <<'PY'
import pathlib,ast,yaml,subprocess,json
for path in pathlib.Path('scripts').rglob('*.py'):ast.parse(path.read_text(),filename=str(path))
for path in [pathlib.Path('config.yaml'),*pathlib.Path('kwok').glob('*.yaml'),*pathlib.Path('ansible').rglob('*.yml')]:
 list(yaml.safe_load_all(path.read_text()))
nodes=list(yaml.safe_load_all(pathlib.Path('kwok/nodes.yaml').read_text()))
assert len(nodes)==3
assert len({n['metadata']['name'] for n in nodes})==3
assert all(n['metadata']['labels']['workshop.runai.dev/compute']=='simulated' for n in nodes)
assert all(n['metadata']['labels']['nvidia.com/gpu.present']=='false' for n in nodes)
stages=list(yaml.safe_load_all(pathlib.Path('kwok/stages.yaml').read_text()))
assert not any(s['metadata']['name']=='pod-complete' for s in stages)
for mode in ['borrow','reclaim','preempt-fill','preempt-high','gang-blocked','gang-fit']:
 doc=json.loads(subprocess.check_output(['python3','scripts/labs/scheduling.py',mode,'test-ns','test-queue']))
 assert doc['spec']['template']['spec']['nodeSelector']=={'workshop.runai.dev/compute':'simulated'}
 if mode.startswith('gang'):assert int(doc['metadata']['annotations']['kai.scheduler/batch-min-member'])==doc['spec']['parallelism']
for mode in ['start','overflow']:
 doc=json.loads(subprocess.check_output(['python3','scripts/labs/fractions.py','test-ns','test-queue','test-probe',mode,'nvcr.io/nvidia/cuda:13.4.0-devel-ubuntu24.04']))
 assert doc['spec']['nodeSelector']=={'workshop.runai.dev/compute':'real'}
 assert 'nvidia.com/gpu' not in doc['spec']['containers'][0]['resources'].get('limits',{})
print('PASS: shell/Python/YAML syntax, simulation topology, gang capacity, and real GPU placement boundaries')
PY
ansible-playbook -i localhost, -c local ansible/site.yml --syntax-check -e "repo_root=$root"
(cd web; npm run build)
