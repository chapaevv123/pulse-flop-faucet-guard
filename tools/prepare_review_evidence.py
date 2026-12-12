"""Normalize local test logs to UTF-8 and remove absolute workspace/profile paths."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
evidence = root / 'review-evidence'
names = [
    'audit-red-e2e.log', 'final-command-exits.txt', 'final-npm-ci.log',
    'final-check.log', 'final-web-build.log', 'final-e2e.log',
    'final-npm-pack.json', 'final-diff-check.log', 'final-dependencies.log',
    'final-npm-audit.json', 'final-production-report.txt', 'final-security-scan.txt',
]
for name in names:
    path = evidence / name
    data = path.read_bytes()
    if data.startswith((b'\xff\xfe', b'\xfe\xff')):
        text = data.decode('utf-16')
    else:
        try:
            text = data.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = data.decode('cp1251')
    text = text.replace(str(root), '<workspace>')
    profile_pattern = 'C:' + re.escape('\\') + 'Users' + re.escape('\\') + r'[^\\\r\n ]+'
    text = re.sub(profile_pattern, '<user-profile>', text)
    path.write_bytes(text.encode('utf-8'))
print(f'normalized={len(names)}')
