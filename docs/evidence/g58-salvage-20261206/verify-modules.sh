#!/usr/bin/env bash
# Local evidence driver for PREFLIGHT G5.8 / INV-VERIFY-099 and INV-VERIFY-100.
# Diagnostic portal modules only; never the whole portal or backend suite.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm --filter @brightpath/portal exec vitest run --maxWorkers=3 \
  src/tests/components/unsaved-input \
  src/tests/contexts/AuthContext.test.tsx \
  src/tests/contexts/AuthContext.part-2.test.tsx \
  src/tests/contexts/AuthContext.part-3.test.tsx \
  src/tests/contexts/AuthContext.part-4.test.tsx \
  src/tests/contexts/AuthContext.part-5.test.tsx \
  src/tests/contexts/AuthContext.refresh-snapshot.test.tsx \
  src/tests/contexts/AuthContext.unsaved-forced-end.test.tsx \
  src/tests/contexts/AuthContext.challenge-single-flight.test.tsx \
  src/tests/hooks/useIdleTimeout.test.ts \
  src/tests/pages/finance/g58-corrections-unsaved-input.test.tsx \
  src/tests/pages/finance/g58-fee-draft-unsaved-input.test.tsx \
  src/tests/pages/finance/g58-settlement-unsaved-input.test.tsx \
  src/tests/pages/finance/g52-settlement-receipt.test.tsx \
  src/tests/pages/students/g58-learner-onboard-unsaved-input.test.tsx \
  src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx \
  src/tests/pages/attendance/FR-017.configured-session-mark.test.tsx \
  src/tests/pages/attendance/G5.4.roster-drift.test.tsx \
  src/tests/pages/attendance/g52-commit-receipt.test.tsx \
  src/tests/pages/admin/g58-role-grant-issue-unsaved-input.test.tsx \
  src/tests/pages/principal/AccessGrants.us-30-3.test.tsx \
  src/tests/pages/grades \
  src/tests/features/feature-18/FR-007-approvals.test.tsx \
  src/tests/features/feature-18/FR-007.test.tsx \
  src/tests/a11y/g56-configured-session-mark.a11y.test.tsx
