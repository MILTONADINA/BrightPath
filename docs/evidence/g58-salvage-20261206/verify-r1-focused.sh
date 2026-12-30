#!/usr/bin/env bash
# Focused G5.8 verifier corrections; not the full portal or canonical CI battery.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm --filter @brightpath/portal exec vitest run \
  src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx \
  src/tests/pages/grades/g58-assessment-replacement-unsaved-input.test.tsx \
  src/tests/pages/admin/role-grants/g58-workspace-unsaved-input.test.tsx \
  src/tests/contexts/AuthContext.session-event-unsaved-input.test.tsx \
  src/tests/components/unsaved-input \
  src/tests/contexts/useSessionManager.test.ts \
  src/tests/contexts/useSessionManager.bff.test.ts \
  src/tests/contexts/AuthContext.unsaved-forced-end.test.tsx \
  src/tests/pages/admin/role-grants/RoleGrantsPage.test.tsx \
  --maxWorkers=1 --reporter=verbose
