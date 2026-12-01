# Receipt coverage top-up, 2026-12-01 (partial)

Branch: fix/receipt-coverage-20261201. Scope: behaviour specs (*.spec.ts beside the
file they test) for the 24 product files listed in the task. No product code changed.

## Status

Partial. Newly covered statements are measured per folder with the prescribed
method, not with the CTO's backend-only canonical run (the full backend suite is
not run here). The canonical statement-coverage delta is therefore NOT measured
in this session, and the 115 / 160 statement targets are NOT shown to be met.

Folder-level newly covered statements: 186 (uncovered 307 -> 121 across the 24
files). That figure is an upper bound on the canonical delta: a folder run
excludes specs in other folders, so the canonical run can only cover the same
statements or fewer new ones.

## Method

Per file group: jest with --coverage, --collectCoverageFrom=<folder-relative path>,
--testPathPatterns src/<folder>, --coverageReporters=json, --maxWorkers=3.
Uncovered statement counts come from coverage-final.json (s-map zeros).
Baseline: the same run with the eleven new spec files excluded (before2.json).
After: all specs (after2.json). Per-file numbers below are statement counts.

## Per file: uncovered statements before -> after (spec)

| file | before | after | newly | spec |
|---|---|---|---|---|
| auth/web-ceremonies/bff-mfa-custody.helper.ts | 23 | 0 | 23 | auth/web-ceremonies/bff-mfa-custody.helper.spec.ts |
| auth/web-ceremonies/mfa-ceremony.helper.ts | 16 | 0 | 16 | auth/web-ceremonies/mfa-ceremony.helper.cov.spec.ts |
| auth/web-ceremonies/gotrue-ceremony-provider.helper.ts | 14 | 4 | 10 | auth/web-ceremonies/gotrue-ceremony-provider.subject.spec.ts |
| auth/web-ceremonies/gotrue-mfa-provider.helper.ts | 13 | 9 | 4 | auth/web-ceremonies/gotrue-mfa-provider.assure-refusals.spec.ts |
| auth/web-ceremonies/bff-mfa-challenge.controller.ts | 32 | 0 | 32 | auth/web-ceremonies/bff-mfa-challenge.controller.spec.ts |
| auth/web-ceremonies/mfa-replay-receipt.helper.ts | 8 | 0 | 8 | (covered via bff-mfa-custody.helper.spec.ts) |
| common/graph-offline-recovery-register.helper.ts | 8 | 0 | 8 | common/graph-offline-recovery-register.helper.spec.ts |
| common/graph-provider-webhook-delivery-policy-helper.ts | 9 | 6 | 3 | common/graph-provider-webhook-delivery-policy-helper.ranges.spec.ts |
| communication/moderation/comm-moderation-remedy-check.helper.ts | 23 | 6 | 17 | communication/moderation/comm-moderation-remedy-check.version.cov.spec.ts |
| messages/message-restored-version.helper.ts | 41 | 0 | 41 | messages/message-restored-version.helper.spec.ts |
| academic-publication/academic-publication-policy.controller.ts | 24 | 0 | 24 | academic-publication/academic-publication-policy.controller.spec.ts |
| it-support/devices/ict-devices-custody.helper.ts | 10 | 10 | 0 | not started |
| record-boundaries/finance/statement-receipt-delivery.helper.ts | 8 | 8 | 0 | not started |
| release-authority/release-authority-execution-registry.helper.ts | 10 | 10 | 0 | not started |
| release-authority/staging-boot-policy.loader.ts | 8 | 8 | 0 | not started |
| release-authority/release-authority-control.transport.helper.ts | 7 | 7 | 0 | not started |
| release-authority/release-authority-control.controller.ts | 7 | 7 | 0 | not started |
| release-authority/release-authority-cohort-authority.helper.ts | 6 | 6 | 0 | not started |
| assessments/lms-quiz-attempt-lifecycle.helper.ts | 7 | 7 | 0 | not started |
| auth/native-session.controller.ts | 7 | 7 | 0 | not started |
| auth/role-grants/role-grant-revoke.helper.ts | 6 | 6 | 0 | not started |
| auth/role-grants/platform-grant-revoke.helper.ts | 6 | 6 | 0 | not started |
| platform/tenant-lifecycle/domain-claim-write.helper.ts | 7 | 7 | 0 | not started |
| sync/native-offline-journeys.helper.ts | 7 | 7 | 0 | not started |
| TOTAL (24 files) | 307 | 121 | 186 | |

## Unreachable lines (dead given the guard), not deleted

- common/graph-provider-webhook-delivery-policy-helper.ts:67 and :69 are shadowed:
  isNonPublicAddress() calls isBlockedAddress() (common/ssrf-guard.ts, isBlockedIpv4)
  first, and that already blocks 100.64/10 and 198.18/15.
- :82, :83, :84 are shadowed by isBlockedIpv6() (ff00::/8, 2001:db8::/32,
  64:ff9b::/96 are blocked there) before the local checks run.
- :104 is unreachable through vetDestinationUrl(): the WHATWG URL parser normalises
  IPv4 hosts before normalizeIpv4Literal() sees them.

## Verification (this session)

- Mount scope: node scripts/check-backend-jest-mount-scope.mjs | tail -1 -> PASS: 6620 backend jest specs read only inside backend/ (INV-VERIFY-097)
- Cross-surface: node scripts/check-cross-surface-source-proofs.mjs | tail -1 -> PASS
- Vacuous ratchet: SCAN_ROOT=backend/src ... sh scripts/portal-vacuous-test-ratchet.sh | tail -2 -> backend vacuous tests: 27 (baseline 27) over 54479 tests in 6620 files / PASS
- Secret scan: gitleaks git --redact --log-opts "origin/dev..HEAD" -> no leaks found
- eslint --max-warnings=0 on each new spec: rc=0
- prettier applied to each new spec
- tsc --noEmit -p tsconfig.json: 3 errors, all in files not touched here
  (src/auth/adr007-preprincipal-503.spec-helper.ts, src/finance-adjustments/rows/referral-fixtures.ts,
  src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts). Zero errors in the new specs.

## Not done

Remaining uncovered statements in the 13 files marked "not started" above, about
121 statements in total in the folder run. Also not run: the canonical backend
receipt (node scripts/canonical-backend-verification.mjs run) and the CTO's
backend-only canonical coverage run.
