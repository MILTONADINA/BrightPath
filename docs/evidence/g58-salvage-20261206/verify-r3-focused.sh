#!/usr/bin/env bash
# Bounded affected-module battery, not whole-portal/canonical release evidence.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=2 \
  src/pages/finance/collection \
  src/tests/components/unsaved-input \
  src/tests/contexts/AuthContext \
  src/tests/contexts/useSessionManager \
  src/tests/hooks/useSessionManagement \
  src/tests/pages/admin/role-grants \
  src/tests/pages/admin/g58-role-grant-issue-unsaved-input.test.tsx \
  src/tests/pages/finance/g58-corrections-unsaved-input.test.tsx \
  src/tests/pages/finance/g58-correction-source-replacement.test.tsx \
  src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx \
  src/tests/pages/finance/g58-settlement-unsaved-input.test.tsx \
  src/tests/pages/grades \
  src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx \
  src/tests/pages/students/g58-learner-onboard-unsaved-input.test.tsx \
  src/tests/AuthenticatedApplication.test.tsx \
  src/tests/App.forced-session-notice.test.tsx \
  src/tests/pages/settings/SessionManagement.test.tsx \
  src/tests/w002/SessionManagement.w002.test.tsx \
  src/tests/features/feature-18/FR-007.test.tsx \
  src/tests/features/feature-18/FR-007-approvals.test.tsx --reporter=dot
printf 'R3_MODULES exit_code=0\n'
