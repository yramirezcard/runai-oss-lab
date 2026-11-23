#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
mkdir -p "$LAB_CWD/bin"
if [[ ! -d "$LAB_CWD/workload-map" ]]; then
 temp=$(mktemp -d)
 trap 'rm -rf "$temp"' EXIT
 curl -fL "https://github.com/dsx-ai-factory/workload-map/archive/$WORKLOAD_MAP_REF.tar.gz" -o "$temp/source.tar.gz"
 mkdir "$temp/source"
 tar xzf "$temp/source.tar.gz" -C "$temp/source" --strip-components=1
 mv "$temp/source" "$LAB_CWD/workload-map"
 printf '%s\n' "$WORKLOAD_MAP_REF" > "$LAB_CWD/workload-map/.workshop-ref"
fi
[[ $(cat "$LAB_CWD/workload-map/.workshop-ref") == "$WORKLOAD_MAP_REF" ]] || fail 'Existing Workload Map source has another pin; preserve learner edits and inspect before updating.'
# Install a private, pinned Go toolchain; Ubuntu's packaged Go may predate auto toolchains.
if [[ ! -x "$LAB_CWD/tools/go/bin/go" ]]; then
 python3 - <<'GO'
import os,json,urllib.request,hashlib,tarfile,tempfile,pathlib
version='go'+os.environ['GO_VERSION']
releases=json.load(urllib.request.urlopen('https://go.dev/dl/?mode=json&include=all',timeout=60))
release=next(r for r in releases if r['version']==version)
item=next(f for f in release['files'] if f['os']=='linux' and f['arch']=='amd64' and f['kind']=='archive')
with tempfile.TemporaryDirectory() as temp:
 archive=pathlib.Path(temp)/item['filename']
 urllib.request.urlretrieve('https://go.dev/dl/'+item['filename'],archive)
 assert hashlib.sha256(archive.read_bytes()).hexdigest()==item['sha256'], 'Go checksum mismatch'
 tools=pathlib.Path(os.environ['LAB_CWD'])/'tools';tools.mkdir(exist_ok=True)
 with tarfile.open(archive) as tar:
  for member in tar.getmembers():
   assert not pathlib.PurePosixPath(member.name).is_absolute() and '..' not in pathlib.PurePosixPath(member.name).parts
  tar.extractall(tools)
GO
fi
cd "$LAB_CWD/workload-map/docs/examples/quickstart"
GOTOOLCHAIN=local "$LAB_CWD/tools/go/bin/go" build -o "$LAB_CWD/bin/workload-map-demo" .
"$LAB_CWD/bin/workload-map-demo" > "$LAB_CWD/workload-map-example.txt"
echo 'Workload Map example compiled and executed without Kubernetes.'
