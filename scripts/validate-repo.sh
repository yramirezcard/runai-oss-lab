#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
python3 scripts/check-content.py
while IFS= read -r script; do bash -n "$script"; done < <(find scripts -type f -name '*.sh')
python3 - <<'PY'
import pathlib,ast,yaml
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
print('PASS: shell/Python/YAML syntax and simulation topology')
PY
ansible-playbook -i localhost, -c local ansible/site.yml --syntax-check -e "repo_root=$root"
(cd web; npm run build)
