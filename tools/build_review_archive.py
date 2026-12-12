"""Build an allowlisted local review bundle with relative SHA-256 manifest."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
archive = root / 'PULSE_FLOP_WEB_V020_FINAL_AUDIT.zip'
fixed = [
    '.gitignore', 'AGENTS.md', 'PROJECT_STATUS.md', 'README.md', 'LICENSE',
    'RELEASE_v0.1.0.md', 'RELEASE_v0.2.0.md', 'package.json', 'package-lock.json',
    'tsconfig.json', 'tsconfig.web.json', 'vite.config.ts', 'playwright.config.ts',
    'index.html', '.github/workflows/ci.yml', '.github/workflows/pages.yml',
    'REQUIREMENTS_MATRIX_V020.md', 'FINAL_AUDIT_REPORT_V020.md',
]
directories = {
    'src': ('*.ts',), 'test': ('*.ts',), 'web': ('*.ts', '*.css'),
    'e2e': ('*.ts', '*.png'), 'examples': ('*.json',),
    'web-dist': ('*.html', '*.js', '*.css'), 'tools': ('build_review_archive.py', 'prepare_review_evidence.py', 'run-e2e.mjs'),
}
paths = [root / name for name in fixed]
evidence_files = [
    'audit-red-e2e.log', 'final-command-exits.txt', 'final-npm-ci.log',
    'final-check.log', 'final-web-build.log', 'final-e2e.log',
    'final-npm-pack.json', 'final-diff-check.log', 'final-dependencies.log',
    'final-npm-audit.json', 'final-production-report.txt', 'final-security-scan.txt',
]
paths.extend(root / 'review-evidence' / name for name in evidence_files)
for directory, patterns in directories.items():
    for pattern in patterns:
        paths.extend((root / directory).rglob(pattern))
paths = sorted(set(paths))
unsafe_text = [
    'C:' + '\\' + 'Users' + '\\', 'C:' + '\\' + 'Crypto' + '\\',
    '-----BEGIN ' + 'PRIVATE KEY-----', 'Authorization:' + ' Bearer ',
]
rows = []
for path in paths:
    data = path.read_bytes()
    try:
        if data.startswith((b'\xff\xfe', b'\xfe\xff')):
            decoded = data.decode('utf-16')
        elif path.suffix.lower() in {'.md', '.ts', '.css', '.html', '.json', '.yml', '.txt', '.log', '.py', '.mjs'} or path.name in {'LICENSE', '.gitignore'}:
            decoded = data.decode('utf-8-sig')
        else:
            decoded = ''
    except UnicodeDecodeError as error:
        raise SystemExit(f'Non-UTF text in {path.relative_to(root)}: {error}') from error
    if any(token in decoded for token in unsafe_text):
        raise SystemExit(f'Unsafe content in {path.relative_to(root)}')
    rows.append((path.relative_to(root).as_posix(), data))
manifest = ''.join(f'{sha256(data).hexdigest()}  {name}\n' for name, data in rows).encode()
with ZipFile(archive, 'w', ZIP_DEFLATED) as output:
    for name, data in rows:
        output.writestr(name, data)
    output.writestr('SHA256SUMS.txt', manifest)
with ZipFile(archive) as check:
    assert check.testzip() is None
    assert check.namelist() == [name for name, _ in rows] + ['SHA256SUMS.txt']
    for name, data in rows:
        assert check.read(name) == data
    for line in check.read('SHA256SUMS.txt').decode().splitlines():
        digest, name = line.split('  ', 1)
        assert sha256(check.read(name)).hexdigest() == digest
print(f'files={len(rows) + 1}')
print(f'zip_sha256={sha256(archive.read_bytes()).hexdigest()}')
print(f'zip_path={archive}')
