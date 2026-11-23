#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib/workshop.sh"
mkdir -p "$LAB_CWD"
# Build and start the course even if the platform has not been installed.
cd "$WORKSHOP_ROOT/web"
npm ci --include=dev
npm run build
config=$(mktemp)
trap 'rm -f "$config"' EXIT
python3 - "$config" <<'ENV'
import os,sys,json
keys={'HOST':'0.0.0.0','PORT':os.environ['WORKSHOP_PORT'],'NODE_ENV':'production','LAB_CWD':os.environ['LAB_CWD'],'LAB_KUBECONFIG':os.environ['LAB_KUBECONFIG'],'WORKSHOP_ALLOWED_ORIGINS':os.environ.get('WORKSHOP_ALLOWED_ORIGINS',os.environ['WORKSHOP_URL']),'RUNAI_URL':os.environ['RUNAI_URL']}
with open(sys.argv[1],'w') as f:
 for k,v in keys.items():f.write(k+'='+json.dumps(v)+'\n')
ENV
sudo install -m 600 "$config" /etc/runai-workshop.env
sudo tee /etc/systemd/system/runai-oss-workshop.service >/dev/null <<UNIT
[Unit]
Description=Runai workshop UI and interactive shell
After=network-online.target
Wants=network-online.target
[Service]
Type=simple
User=ubuntu
WorkingDirectory=$WORKSHOP_ROOT/web
EnvironmentFile=/etc/runai-workshop.env
ExecStart=$(command -v node) server.mjs
Restart=on-failure
RestartSec=3
KillMode=control-group
[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable runai-oss-workshop.service
sudo systemctl restart runai-oss-workshop.service
for attempt in {1..60}; do
 if curl -fsS "http://127.0.0.1:$WORKSHOP_PORT/" >/dev/null; then exit 0; fi
 sleep 2
done
sudo journalctl -u runai-oss-workshop.service -n 60 --no-pager
fail 'Workshop website did not become ready.'
