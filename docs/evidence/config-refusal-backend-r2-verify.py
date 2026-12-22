#!/usr/bin/env python3
"""Bounded local diagnostics; source-only scratch mutations never edit the checkout."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
BASE = 'e934550aec'
SOURCES = [
    'analytics/insights.service.ts',
    'finance/payment-provider-query-http.helper.ts',
    'finance/finance-reminder-delivery.helper.ts',
    'financial/financial-mpesa-status.service.ts',
    'auth/auth.module.ts',
    'auth/provider-internal-transport.helper.ts',
    'auth/signup-intents.service.ts',
    'auth/passkey-config.helper.ts',
    'communication/email/system-email/resolvers/signup-resume-link.provider.ts',
    'communication/email/system-email/resolvers/onboarding-verification-code.provider.ts',
    'communication/email/system-email/resolvers/signup-verification-code.provider.ts',
    'communication/sms/sms-provider-adapter.ts',
]
MODULES = ['analytics', 'finance', 'financial', 'auth', 'communication', 'search', 'app-version', 'supabase']
ENV = {name: os.environ[name] for name in ['PATH', 'HOME', 'TMPDIR'] if name in os.environ}
ENV.update(NODE_ENV='test', NODE_OPTIONS='--max-old-space-size=8192', NODE_PATH=str(ROOT / 'node_modules/.pnpm/tslib@2.8.1/node_modules'))
spec = importlib.util.spec_from_file_location('predecessor', ROOT / 'docs/evidence/config-refusal-backend-verify.py')
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
helper.BASE = BASE

def run(command, cwd=ROOT):
    return subprocess.run(command, cwd=cwd, env=ENV, text=True, capture_output=True, check=False)

helper.run = run

def scratch(directory):
    if not (directory / 'base/backend/package.json').exists():
        helper.base_tree(directory)
    return directory / 'base'

def changed_tests():
    tracked = run(['git', 'diff', '--name-only', BASE]).stdout.splitlines()
    new = run(['git', 'ls-files', '--others', '--exclude-standard']).stdout.splitlines()
    return sorted({p.removeprefix('backend/src/') for p in tracked + new if p.startswith('backend/src/') and p.endswith('.spec.ts')})

def mutations(directory):
    tree = scratch(directory)
    # Copy only tracked current backend source/test files plus the newly added specs.
    names = run(['git', 'ls-files', 'backend']).stdout.splitlines()
    names += run(['git', 'ls-files', '--others', '--exclude-standard', 'backend']).stdout.splitlines()
    for name in names:
        if not name.endswith(('.ts', '.json', '.js', '.prisma')):
            continue
        if any(part.startswith('.env') or part in {'secrets', 'seed-credentials'} for part in Path(name).parts):
            continue
        target = tree / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((ROOT / name).read_bytes())
    results = []
    for index, source in enumerate(SOURCES):
        target = tree / 'backend/src' / source
        current = target.read_text()
        original = run(['git', 'show', BASE + ':backend/src/' + source])
        if original.returncode:
            raise RuntimeError(original.stderr)
        selector = re.escape(source.removesuffix('.ts') + '.config-refusal.spec.ts') + '$'
        try:
            target.write_text(original.stdout)
            red, _ = helper.jest(tree, selector, directory / f'r2-mutation-{index}-red.log')
        finally:
            target.write_text(current)
        green, _ = helper.jest(tree, selector, directory / f'r2-mutation-{index}-restored.log')
        print(f'MUTATION {source}: defect_exit={red} restored_exit={green}', flush=True)
        results.append({'file': source, 'defect_exit': red, 'restored_exit': green})
    return results

def analyze(directory):
    results = []
    for module in MODULES:
        path = directory / ('working-cov-' + module) / 'coverage-final.json'
        if not path.exists():
            continue
        coverage = json.loads(path.read_text())
        base_path = directory / ('base-cov-' + module) / 'coverage-final.json'
        if base_path.exists():
            def totals(rows):
                values = [count for row in rows.values() for count in row['s'].values()]
                return sum(v > 0 for v in values), len(values)
            before = totals(json.loads(base_path.read_text()))
            after = totals(coverage)
            print(f'COVERAGE_COMPARE {module}: base={before[0]}/{before[1]} working={after[0]}/{after[1]} not_lower={after[0]*before[1] >= before[0]*after[1]}', flush=True)
        for source in SOURCES:
            if not source.startswith(module + '/'):
                continue
            row = coverage[str(ROOT / 'backend/src' / source)]
            diff = run(['git', 'diff', BASE, '--unified=0', '--', 'backend/src/' + source]).stdout
            changed = set()
            for start, length in re.findall(r'^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@', diff, re.MULTILINE):
                changed.update(range(int(start), int(start) + (int(length) if length else 1)))
            uncovered = []
            functions = []
            for identity, loc in row['statementMap'].items():
                if row['s'][identity] == 0 and changed.intersection(range(loc['start']['line'], loc['end']['line'] + 1)):
                    uncovered.append(loc['start']['line'])
            for identity, fn in row['fnMap'].items():
                loc = fn['loc']
                if row['f'][identity] == 0 and changed.intersection(range(loc['start']['line'], loc['end']['line'] + 1)):
                    functions.append(loc['start']['line'])
            print(f'CHANGED_COVERAGE {source}: uncovered_statements={uncovered} uncovered_functions={functions}', flush=True)
            results.append({'file': source, 'uncovered_statements': uncovered, 'uncovered_functions': functions})
    return results

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['base', 'working', 'changed', 'mutations', 'analyze'])
    parser.add_argument('--directory', required=True)
    parser.add_argument('--module', choices=MODULES)
    args = parser.parse_args()
    directory = Path(args.directory)
    directory.mkdir(parents=True, exist_ok=True)
    if args.mode in {'base', 'working'}:
        if not args.module:
            raise RuntimeError('One module per foreground run is required')
        tree = scratch(directory) if args.mode == 'base' else ROOT
        result = helper.module_runs(tree, directory, args.mode, [args.module])
        ok = all(row['exit'] == 0 for row in result.values())
    elif args.mode == 'changed':
        selector = '(?:' + '|'.join(re.escape(p) for p in changed_tests()) + ')$'
        code, _ = helper.jest(ROOT, selector, directory / 'changed-tests.log')
        result = {'exit': code, 'tests': changed_tests()}
        ok = code == 0
    elif args.mode == 'mutations':
        result = mutations(directory)
        ok = all(row['defect_exit'] != 0 and row['restored_exit'] == 0 for row in result)
    else:
        result = analyze(directory)
        ok = all(not row['uncovered_statements'] and not row['uncovered_functions'] for row in result)
    (directory / ('r2-' + args.mode + ('-' + args.module if args.module else '') + '.json')).write_text(json.dumps(result, indent=2))
    print(f'R2_{args.mode.upper()}={"PASS" if ok else "FAIL"}', flush=True)
    return 0 if ok else 1

if __name__ == '__main__':
    sys.exit(main())
