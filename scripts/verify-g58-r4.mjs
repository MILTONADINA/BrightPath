import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Affected-module evidence, not a whole-portal or release-readiness gate.
const paths = [
  'src/pages/finance/collection',
  'src/tests/components/unsaved-input',
  'src/tests/contexts/AuthContext',
  'src/tests/contexts/useSessionManager',
  'src/tests/hooks/useSessionManagement',
  'src/tests/pages/admin/role-grants',
  'src/tests/pages/admin/g58-role-grant-issue-unsaved-input.test.tsx',
  'src/tests/pages/finance/g58-corrections-unsaved-input.test.tsx',
  'src/tests/pages/finance/g58-correction-source-replacement.test.tsx',
  'src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx',
  'src/tests/pages/finance/g58-settlement-unsaved-input.test.tsx',
  'src/tests/pages/grades',
  'src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx',
  'src/tests/pages/students/g58-learner-onboard-unsaved-input.test.tsx',
  'src/tests/AuthenticatedApplication.test.tsx',
  'src/tests/App.forced-session-notice.test.tsx',
  'src/tests/pages/settings/SessionManagement.test.tsx',
  'src/tests/w002/SessionManagement.w002.test.tsx',
  'src/tests/features/feature-18/FR-007.test.tsx',
  'src/tests/features/feature-18/FR-007-approvals.test.tsx',
];
const result = spawnSync(
  'pnpm',
  [
    '--filter',
    '@brightpath/portal',
    'exec',
    'vitest',
    'run',
    '--no-coverage',
    '--maxWorkers=3',
    '--reporter=dot',
    ...paths,
  ],
  { cwd: fileURLToPath(new URL('../', import.meta.url)), stdio: 'inherit' }
);
const status = result.status ?? 1;
if (result.error) console.error(result.error.message);
console.log(`R4_MODULES_VERIFIED exit_code=${status}`);
process.exitCode = status;
