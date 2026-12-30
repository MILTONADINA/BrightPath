"""Current-session bounded verifier checks; child statuses are never inferred."""
import os
import shlex
import subprocess
import sys
from pathlib import Path

root = Path.cwd()
changed = subprocess.check_output(
    ['git', 'diff', '--name-only', 'origin/dev...HEAD'], text=True
).splitlines()
backend_tests = [p.removeprefix('backend/') for p in changed
                 if p.startswith('backend/src/') and p.endswith('.spec.ts')]
checks = {
    'changed-scripts-eslint': ['pnpm', 'exec', 'eslint', '--max-warnings=0',
        *[p for p in changed if p.startswith(('scripts/', 'deploy/')) and p.endswith('.mjs')],
        'docs/evidence/b81-r7-subject-observation.mjs'],
    'changed-node-local': ['node', '--test', '--test-concurrency=1',
        *[p for p in changed if p.startswith(('scripts/', 'deploy/selfhost/tests/'))
          and p.endswith('.test.mjs')]],
    'changed-backend': ['pnpm', '--filter', 'backend', 'exec', 'jest',
                        '--runTestsByPath', '--maxWorkers=3', *backend_tests],
    'identity-portal': ['pnpm', '--filter', '@brightpath/portal', 'exec', 'vitest',
                        'run', '--no-coverage', '--maxWorkers=3',
                        'src/tests/pages/IdentityAcceptInvitationPage.refusal.test.tsx',
                        'src/tests/pages/IdentityAcceptInvitationPage.rebind.test.tsx',
                        'src/tests/pages/IdentityAcceptInvitationPage.setup.test.tsx'],
    'g34-pglite': ['node', '--test', '--test-concurrency=1',
                   'supabase/migrations/tests/preflight_g3_4_academic.test.mjs',
                   'supabase/migrations/tests/preflight_g3_4_finance.test.mjs',
                   'supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs'],
    'journey-parser': ['python3', '-B', 'scripts/b81-last-journey-evidence.test.py'],
    'blueprint-catalogue': ['python3', '-B', '-m', 'unittest',
                            'scripts.masterpiece.test_build_blueprint_task_catalog'],
}
env = dict(os.environ, CI='true', PYTHONDONTWRITEBYTECODE='1',
           NODE_OPTIONS='--max-old-space-size=8192',
           VITE_SUPABASE_URL='http://127.0.0.1:54321',
           VITE_SUPABASE_PUBLISHABLE_KEY='test-key-1',
           VITE_SUPABASE_PROJECT_ID='test-project',
           VITE_ENABLE_PWA='false', VITE_SANDBOX='1')
failed = False
for name in sys.argv[1:]:
    command = checks[name]
    print('EVIDENCE_COMMAND ' + shlex.join(command), flush=True)
    result = subprocess.run(command, env=env, check=False)
    print(f'B81_R7_CHECK name={name} exit={result.returncode}', flush=True)
    failed |= result.returncode != 0
raise SystemExit(int(failed))
