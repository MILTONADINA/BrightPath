"""Bounded current-session checks with full command and exit evidence."""
import os
import shlex
import subprocess
import sys
from pathlib import Path

files = subprocess.check_output(['git', 'diff', '--name-only', 'origin/dev...HEAD'], text=True).splitlines()
root = Path.cwd()
env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', NODE_OPTIONS='--max-old-space-size=8192', CI='true')
failures = []

def run(label, args, cwd=root, extra=None):
    if sys.argv[1:] and label not in sys.argv[1:]:
        return
    print('EVIDENCE_COMMAND ' + shlex.join(args) + ' cwd=' + str(cwd), flush=True)
    result = subprocess.run(args, cwd=cwd, env=env | (extra or {}), text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=False)
    for line in result.stdout.splitlines():
        if any(word in line for word in ['passed', 'failed', 'ℹ ', '# pass', '# fail', 'problems', 'error ', 'Error:', 'AssertionError']):
            print(line, flush=True)
    if result.returncode:
        print(result.stdout[-5000:], flush=True)
        failures.append(label)
    print(f'B81_R6_CHECK name={label} exit={result.returncode}', flush=True)

backend = [p for p in files if p.startswith('backend/') and p.endswith('.ts')]
run('backend-root-eslint', ['pnpm', 'exec', 'eslint', '--config', 'backend/eslint.config.mjs', '--max-warnings=0', *backend])
portal = [str(root / p) for p in files if p.startswith('apps/portal/src/') and p.endswith(('.ts', '.tsx'))]
run('portal-root-eslint', [str(root / 'node_modules/.bin/eslint'), '--config', 'eslint.config.js', '--max-warnings=0', *portal], root / 'apps/portal')
e2e = [p for p in files if p.startswith('apps/portal/e2e/') and p.endswith('.ts')]
run('e2e-root-eslint', ['pnpm', 'exec', 'eslint', '--config', 'apps/portal/e2e/eslint.roles.config.mjs', '--max-warnings=0', *e2e])
run('scripts-eslint', ['pnpm', 'exec', 'eslint', 'scripts', 'deploy', '--max-warnings=0'])
tests = [p.removeprefix('apps/portal/') for p in files if p.startswith('apps/portal/src/') and p.endswith('.test.tsx')]
run('portal-unit', ['pnpm', '--filter', '@brightpath/portal', 'exec', 'vitest', 'run', '--no-coverage', '--maxWorkers=3', *tests], extra={'VITE_SUPABASE_URL':'http://127.0.0.1:54321', 'VITE_SUPABASE_PUBLISHABLE_KEY':'test-key-1', 'VITE_SUPABASE_PROJECT_ID':'test-project', 'VITE_ENABLE_PWA':'false', 'VITE_SANDBOX':'1'})
checks = [p for p in files if p.startswith('apps/portal/e2e/') and p.endswith('.check.ts')]
run('journey-helpers', ['apps/portal/node_modules/.bin/tsx', '--test', '--test-concurrency=1', *checks], extra={'VITE_SUPABASE_URL':'http://127.0.0.1:54321', 'VITE_SUPABASE_PUBLISHABLE_KEY':'test-key-1'})
node_tests = [p for p in files if p.startswith(('scripts/', 'deploy/')) and p.endswith('.test.mjs')]
run('changed-node-tests', ['node', '--test', '--test-concurrency=1', *node_tests])
run('e2e-types', ['pnpm', '--filter', '@brightpath/portal', 'exec', 'tsc', '--noEmit', '-p', 'tsconfig.e2e.json'])
run('backend-types', ['pnpm', '--filter', 'backend', 'exec', 'tsc', '--noEmit', '--incremental', 'false'])
raise SystemExit(1 if failures else 0)
