#!/usr/bin/env bash
# Local diagnostic selection, not the canonical backend verification battery.
# INV-TENANCY-041 / INV-TENANCY-002 / INV-CONC-008; no live dependencies.
set -u
cd "$(dirname "$0")/../../backend" || exit 1
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
files=(
  src/security/b60-review-session-alias-opacity.spec.ts
  src/security/b60-review-audit-read-school-scope.spec.ts
  src/onboarding/b60-review-invitation-reissue-replay.spec.ts
  src/audit/audit-school-scope.helper.spec.ts
  src/security/security-write.controller.spec.ts
  src/security/security-write.service.spec.ts
  src/security/security.service.spec.ts
  src/settings/settings.service.spec.ts
  src/settings/settings.controller.spec.ts
  src/settings/audit-logs-read.helper.spec.ts
  src/onboarding/feature96-FR-009.invitation-reissue.spec.ts
  src/security/principal-session-revoke.az-041.spec.ts
  src/security/security-session-admin-scope.az-041.spec.ts
  src/security/same-tenant-user.guard.spec.ts
  src/security/security-audit-resolve-scope.az-010.spec.ts
  src/security/security-old-gap-coverage.spec.ts
  src/security/security.controller.spec.ts
  src/security/security-events.controller.spec.ts
  src/security/security-request-identity.controllers.spec.ts
  src/audit/security-audit-fr-011.spec.ts
  src/audit/security-audit-fr-013.spec.ts
  src/audit/bp-audit-export-001-proof.spec.ts
  src/audit/audit-search-school-id-space.spec.ts
  src/onboarding/feature96-FR-007.invitation-revoke.spec.ts
  src/onboarding/feature96-FR-008.invitation-revoke-cas.spec.ts
  src/onboarding/feature96-FR-010.invitation-revoke-audit.spec.ts
  src/onboarding/feature96-FR-011.invitation-revoke-authority.spec.ts
  src/onboarding/feature96-FR-012.invitation-revoke-class-gate.spec.ts
  src/onboarding/invitation-reissue.helper.cov.spec.ts
  src/onboarding/invitation-reissue.controller.delegation.spec.ts
  src/common/interceptors/idempotency.interceptor.spec.ts
  src/import/bulk-import-job.service.spec.ts
)
pnpm exec jest --runTestsByPath "${files[@]}" --maxWorkers=3 --no-cache
rc=$?
printf 'B60_BOUNDED_TESTS_EXIT=%s\n' "$rc"
exit "$rc"
