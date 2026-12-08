#!/usr/bin/env python3
"""Pull one explicit official candidate by digest and scan without running it.

Vulnerability-only invocation matches defense-f02-trivy-images-20261206.md.
The existing Trivy DB is deliberately retained for before/after comparability.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import subprocess
import sys


REPOSITORIES = {
    'node': 'library/node', 'caddy': 'library/caddy',
    'supabase/postgres': 'supabase/postgres',
    'supabase/gotrue': 'supabase/gotrue',
    'supabase/storage-api': 'supabase/storage-api',
    'supabase/edge-runtime': 'supabase/edge-runtime',
    'postgrest/postgrest': 'postgrest/postgrest',
    'envoyproxy/envoy': 'envoyproxy/envoy',
    'getmeili/meilisearch': 'getmeili/meilisearch',
    'axllent/mailpit': 'axllent/mailpit',
    'cloudflare/cloudflared': 'cloudflare/cloudflared',
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image', help='exact repository:tag, not a floating alias')
    parser.add_argument('output', type=Path, help='existing private scratch directory')
    parser.add_argument('--local', action='store_true', help='scan an already built local backend; never pull it')
    args = parser.parse_args()
    if not args.output.is_dir():
        parser.error('output must be an existing scratch directory')
    image = args.image
    if not args.local:
        repository, tag = image.rsplit(':', 1)
        if repository not in REPOSITORIES:
            parser.error('only the self-host official upstream repositories are allowed')
        probe = subprocess.run([sys.executable, str(Path(__file__).with_name('def-f02-registry-probe.py')),
                                REPOSITORIES[repository], '--tag', tag],
                               check=True, text=True, capture_output=True)
        identity = json.loads(probe.stdout)
        if not identity['digest'] or not any(m['platform'].get('architecture') == 'arm64'
                                            and m['platform'].get('os') == 'linux'
                                            for m in identity['manifests']):
            raise ValueError(f'{image}: missing index digest or linux/arm64 manifest')
        image += '@' + identity['digest']
        subprocess.run(['docker', 'pull', '--platform', 'linux/arm64', image], check=True)
    elif not image.startswith('brightpath-backend:'):
        parser.error('--local is restricted to our own backend')
    label = args.image.replace('/', '_').replace(':', '_')
    report_path = args.output / (label + '.json')
    diagnostic_path = args.output / (label + '.stderr')
    cmd = ['trivy', 'image', '--scanners', 'vuln', '--severity', 'HIGH,CRITICAL',
           '--image-src', 'docker', '--skip-db-update', '--skip-files', '**/.env*',
           '--ignorefile', '', '--disable-telemetry', '--parallel', '2', '--no-progress',
           '--list-all-pkgs=false', '--format', 'json', image]
    print('SCAN COMMAND ' + json.dumps(cmd), flush=True)
    with report_path.open('x') as report, diagnostic_path.open('x') as diagnostics:
        subprocess.run(cmd, check=True, stdout=report, stderr=diagnostics)
    data = json.loads(report_path.read_text())
    diagnostics = diagnostic_path.read_text()
    incomplete_os = 'repository=""' in diagnostics or 'This OS version is not on the EOL list' in diagnostics
    results = data.get('Results')
    if not isinstance(results, list) or not results:
        raise ValueError('Trivy returned no Results; this is not a clean scan')
    findings = [dict(v, Target=r['Target']) for r in results for v in r.get('Vulnerabilities', [])]
    counts = Counter(v['Severity'] for v in findings)
    packages = sorted({(v['PkgName'], v['InstalledVersion'], v.get('FixedVersion', ''),
                        v.get('PkgPath', '')) for v in findings})
    print(json.dumps({'image': image, 'image_id': data.get('Metadata', {}).get('ImageID'),
                      'os': data.get('Metadata', {}).get('OS'),
                      'os_coverage': 'incomplete' if incomplete_os else 'detected', 'HIGH': counts['HIGH'],
                      'CRITICAL': counts['CRITICAL'], 'report': str(report_path),
                      'affected_packages': packages}), flush=True)


if __name__ == '__main__':
    main()
