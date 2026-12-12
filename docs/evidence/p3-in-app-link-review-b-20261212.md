# P3 in-app link delivery — independent review B, 2026-12-12

Scope: `git diff origin/dev...HEAD` at starting head
`8babfa72e6d13fa2c42c1ff63c2bdea85037d152`, plus this corrective commit.
Owner ruling O10 remains email off. This is bounded local implementation/review
evidence, not graph admission, canonical coverage, release approval or a live
first-school rehearsal. No signed profile or lifecycle state is changed.

## Findings repaired in this commit

1. INV-AUTHZ-154: recovery target resolution used the rows-only PLATFORM read
   to prove absence of operator authority. Five pages of revoked operator grants
   could hide a live grant beyond the read budget and allow a lower school
   administrator to obtain a reset link. Use `livePlatformRoleGrantRead` and
   refuse incomplete results independently of the SCHOOL read. The attack seeds
   the bounded revoked pages followed by an unread live operator grant; refusal
   must precede both link creation and retirement.
2. INV-SEC-218 / INV-SEC-220: `gcTime: 0` does not scrub observed mutations.
   Invitation issue, reissue and reset responses stayed in live mutation data;
   revoke/reissue variables could retain the original displayed invitation
   link. Keep secret-bearing API results in component state without returning
   them to React Query, and submit secret-free invitation references to follow-up
   mutations. Tests inspect live mutation states before unmount, not just garbage
   collection afterwards.
3. INV-SEC-220: closing the recovery dialog while retaining its target did not
   unmount the body until the MUI exit transition. Immediate reopening could show
   the same link again. Gate body mounting on both `open` and target presence;
   a retained-target close/reopen regression enforces disposal.

The initial requested backend run also exposed stale integration expectations:
port shape, controller/route/DTO census, revoke projection and the new closed
staff-assist capability. They are reconciled without widening the label-guard
allowlist: the new reissue route must prove SkipRoles, absence of role metadata,
and its SchoolCapabilityGuard/capability metadata before classification as
grant-only. DTO coverage rises from 18 to 20. Lint formatting and an unused
pre-existing suppression are corrected. Existing assertions are retained or
updated to the approved explicit contract.

## Failing-first and removal mutations

Before the production fixes:

- `nice -n 10 pnpm --filter backend exec jest src/identity/identity-recovery-assist.service.spec.ts --runInBand`
  returned `Tests:       1 failed, 10 passed, 11 total`.
- `nice -n 10 pnpm --filter @brightpath/portal exec vitest run src/components/identity/__tests__/RecoveryLinkDialog.test.tsx src/pages/identity/__tests__/useInviteStaff.link-state.test.tsx src/pages/identity/__tests__/useInviteStaff.reissue.test.tsx --maxWorkers=3`
  returned `      Tests  6 failed | 10 passed (16)`.

After the fixes passed, explicit removal mutations reproduced those same counts:
remove the PLATFORM completeness refusal; return link-bearing responses to the
mutation cache, remove reference projection, and remove the dialog-open mount
guard. Each affected attack failed at its corresponding assertion. All guards
were restored before the following final passing checks. Mutation failures are
expected negative evidence, not passing gates.

## Requested repeated checks

Every heavy invocation was preceded by the worker memory guard and used
`nice -n 10`. Jest folder runs use `--runInBand`; Vitest uses `--maxWorkers=3`.
Both TypeScript checks use `NODE_OPTIONS=--max-old-space-size=16384`.

- Backend: `pnpm --filter backend exec jest src/identity src/auth src/provisioning --runInBand`
  - passing run 1: `Test Suites: 490 passed, 490 total`;
    `Tests:       5646 passed, 5646 total`; `Time:        409.876 s`.
  - passing run 2, after mutation restoration:
    `Test Suites: 490 passed, 490 total`;
    `Tests:       5646 passed, 5646 total`;
    `Time:        270.558 s, estimated 408 s`.
- Portal: the nine changed branch test files, including InvitationLinkPanel,
  InviteStaffForm link/reissue, RecoveryLinkDialog, invitation revoke actions,
  useInviteStaff link-state/reissue, delivery copy and UsersRoles reset-link:
  - run 1: ` Test Files  9 passed (9)`; `      Tests  40 passed (40)`.
  - restored run 2: ` Test Files  9 passed (9)`;
    `      Tests  40 passed (40)`.
- Backend `tsc --noEmit --incremental false`: passed twice.
- Portal `tsc --noEmit -p tsconfig.app.json`: passed twice with the 16 GB heap.
  An earlier default-heap attempt failed with
  `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`;
  this was retried with the larger process-local heap, without configuration edits.
- ESLint over changed branch backend source/spec files with `--max-warnings=0`:
  two passing runs after formatting repair. Portal configured `src` scope:
  two passing runs with `--max-warnings=0`.
- `node scripts/check-spec-traceability.mjs`: twice returned
  `spec traceability: 475 clauses, 107 gates, 460 mechanical, 13 PROCESS, 0 UNENFORCED, 473 falsifiable / 0 not, 473 justified`
  followed by `PASS`.
- `node scripts/check-openapi-freshness.mjs`: twice returned
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `node scripts/shared-ts-projection.mjs --check`: twice returned
  `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`.

Additional bounded checks:

- The six changed common/domain-persistence/tenancy-lifecycle census and fence
  specs passed: `Test Suites: 6 passed, 6 total`;
  `Tests:       124 passed, 124 total`. Their existing printed separation-of-duty
  findings are not evidence of global conformance.
- Restored recovery, restricted in-app/capture bindings and HTTP pipeline specs:
  `Test Suites: 4 passed, 4 total`; `Tests:       44 passed, 44 total`.
- `pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/list-a-in-app-link.check.ts`:
  `ℹ pass 2`; `ℹ fail 0`.

## Explicit limits and existing owner boundaries

The portal's standard ESLint config ignores `e2e/**`. A supplemental attempt to
apply the separate roles-suite strict config to the changed list-A journey
files rejected the already-existing `test.fixme` at
`list-a-recovery-acceptance.spec.ts:201` (OQ-96-MASK) and conditional `test.skip`
at line 210 (ledger auth-S1). That roles-only config is not the configured lint
scope for these journeys; it is not reported as passing, and neither skip nor
lint policy was weakened. The list-A journeys were reviewed, not executed
against staging. No full backend suite, CI-wide runner, deploy, migration apply,
shared stack, production service or secret file was used.

The existing signed-profile admission requirement and OQ-96-MASK remain owner
boundaries. These local checks do not establish working hosted ceremonies or
release readiness. Containment remains the existing fail-closed admission;
rollback is ordinary source reversal before admission, not a live deployment act.
