#!/usr/bin/env bash
# Evidence-only transforms remove protections without changing source under concurrent gates.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
out=docs/evidence/g58-salvage-20261206
prefix=${G58_MUTATION_LOG_PREFIX:-r1-mutation}
failed=0
for mutation in attendance assessment grant-state grant-request revocation session; do
  case "$mutation" in
    attendance) suite=src/tests/pages/attendance/g58-configured-session-unsaved-input.test.tsx ;;
    assessment) suite=src/tests/pages/grades/g58-assessment-replacement-unsaved-input.test.tsx ;;
    grant-state|grant-request|revocation) suite=src/tests/pages/admin/role-grants/g58-workspace-unsaved-input.test.tsx ;;
    session) suite=src/tests/contexts/AuthContext.session-event-unsaved-input.test.tsx ;;
  esac
  printf 'MUTATION_COMMAND BP_G58_MUTATION=%s pnpm --filter @brightpath/portal exec vitest run %s --config vitest.g58-mutation.config.ts --maxWorkers=1 --reporter=verbose\n' "$mutation" "$suite"
  BP_G58_MUTATION="$mutation" pnpm --filter @brightpath/portal exec vitest run "$suite" \
    --config vitest.g58-mutation.config.ts --maxWorkers=1 --reporter=verbose > "$out/$prefix-$mutation.log" 2>&1
  rc=$?
  printf 'R1_MUTATION_%s_EXIT=%s\n' "$mutation" "$rc"
  if [ "$rc" -ne 1 ]; then failed=1; fi
 done
exit "$failed"
