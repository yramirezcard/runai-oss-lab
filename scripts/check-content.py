#!/usr/bin/env python3
"""Check curriculum coverage and literal local documentation/asset links."""
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
slugs = re.findall(r'slug: "([^"]+)"', (ROOT / 'web/src/lib/curriculum.ts').read_text())
lessons = {p.stem for p in (ROOT / 'web/src/content').glob('*.mdx')}
errors = []
if len(slugs) != len(set(slugs)) or set(slugs) != lessons:
    errors.append('Curriculum slugs must be unique and match the MDX lessons')
files = [ROOT / 'README.md', * (ROOT / 'docs').glob('*.md'),
         * (ROOT / 'brev').glob('*.md'), * (ROOT / 'web/src').rglob('*.mdx'),
         * (ROOT / 'web/src').rglob('*.tsx')]
assets = set()
count = 0
for source in files:
    text = re.sub(r'```.*?```', '', source.read_text(), flags=re.S)
    links = re.findall(r'\]\(([^\s)]+)\)', text)
    links += re.findall(r'(?:href|src)="([^"]+)"', text)
    for link in links:
        parsed = urlsplit(link)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        path = unquote(parsed.path)
        if path.startswith('/learn/'):
            exists = path.removeprefix('/learn/').rstrip('/') in lessons
        elif path == '/':
            exists = True
        else:
            target = ROOT / 'web/public' / path.lstrip('/') if path.startswith('/') else source.parent / path
            exists = target.exists()
            assets.add(target.resolve())
        count += 1
        if not exists:
            errors.append(f'{source.relative_to(ROOT)}: missing target {link}')
for asset in (ROOT / 'web/public/images').rglob('*'):
    if asset.is_file() and asset.resolve() not in assets:
        errors.append(f'Unreferenced image: {asset.relative_to(ROOT)}')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'PASS: {len(lessons)} curriculum lessons, {count} local links, and image references')
