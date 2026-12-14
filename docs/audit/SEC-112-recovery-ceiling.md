# SEC-112 — recovery-assist authority-source ceiling

## Boundary and falsifiable requirement

Owner-assigned bounded security repair on base `e69f10c1e3`.
INV-AUTHZ-154 now requires an account-wide ceiling to include every authority
source honoured by authorization guards. Recovery assistance gives the actor a
credential-changing link, so a grantable school grant cannot hide a more powerful
`user_roles` row. `RolesGuard` consumes the request snapshot's live tenant role
rows (`backend/src/auth/roles.guard.ts:215`); that snapshot reads `user_roles`
with tenant and subject predicates
(`backend/src/auth/request-authorization-snapshot.helper.ts:247`).

The existing opaque 404 membership/school check stays before the ceiling. After
that check, an ungrantable, unreadable or incomplete authority set answers the
existing generic 403, without creating or retiring a link. The same resolver runs
again in the issuing transaction; the SEC-107 account-lock then shared-platform-
lock order is unchanged.

Implementation: `backend/src/identity/identity-recovery-assist-target.helper.ts:89`
adds the legacy authority ceiling after the existing school/platform checks.
`backend/src/identity/identity-recovery-user-roles-ceiling.helper.ts:15` reads both
actor and target with explicit tenant/subject predicates and a 201-row sentinel
for a 200-row decision budget. Overflow refuses rather than interpreting a
prefix as a complete authority set. Every target row must be in the request's
scope and grantable through the canonical role-context mutation policy in that
row's school. NULL organization requires tenant-wide request scope AND an
actor's tenant-root authorizing role row. Legacy labels do not manufacture a
school grant or recovery-assist capability.

No controller, DTO, catalogue, audit-fact writer or lock writer is changed.
Local diagnostic verification is not canonical backend closure, release
admission, production approval or live verification.

## Adjacent-path sweep

This sweep checks specifically for SEC-112's account takeover through omitted
`user_roles` authority. Object-scoped delegation ceilings are distinguished from
account-wide credential control; this is not a claim that every adjacent path
has a complete independent security audit.

| Path and source | Reads user_roles? | Disposition |
| --- | --- | --- |
| Recovery link: `identity/identity-recovery-assist-target.helper.ts:89` | Yes, added by this repair | Fixed before issuance and in the shared in-transaction resolver; school and platform grant checks retained. |
| Identity invitation revoke: `identity/identity-invitation-revoke.helper.ts:99`, `:127`; reissue: `identity/identity-invitation-reissue.helper.ts:85` | No target-account role read | Checked: ceiling applies to the pending invitation's exact proposed role and school, not an account's held authority. Reissue calls the same revoke ceiling and copies the binding. No account recovery link is issued by this path. |
| Legacy onboarding invitation revoke: `onboarding/invitation-revoke.helper.ts:96`; reissue: `onboarding/invitation-reissue.service.ts:69` | Yes, actor rows via `resolveInviterRoles` | Checked: invitation-object ceiling; role/class and school-bound proposal, not recovery-assist account ceiling. Reissue shares revoke authorization and refuses terminal invitations. |
| Staff all-session revoke: `security/principal-session-revoke.controller.ts:49`, `security/security-write.service.ts:119` | No target authority read | Checked: capability + tenant/school membership policy, not an account-rank/grantor ceiling. Revocation grants no credential or impersonation. No ceiling is inferred from a target school grant. |
| Selected-session termination: `security/security-write.service.ts:84`; owned sessions: `auth/web-native-credentials.helper.ts:398`, `:469` | No target ceiling read | Checked: tenant/school administrative membership, or authenticated session owner respectively; not recovery or target-account grantor ceilings. |
| Legacy cross-user MFA enable/verify/backup-code regeneration/disable: `security/security-mfa-self-scope.ts:54`, `:85` | Yes, actor AND target rows, including tenant-root and school scope | Checked: does not omit user_roles. Unsafe legacy routes are independently denied by `auth-ceremonies/legacy-credential-write.guard.ts:20`, installed first at `security/security-mfa.controller.ts:44`. No legacy route enabled by this change. |
| Provider MFA factor enrol/replace/remove: `auth-ceremonies/mfa-ceremony.controller.ts:58`, `:90`, `:138` | No target-account ceiling | Checked: subject is authenticated caller; no staff-supplied account id. |
| Staff password set / forced rotation: `users/users.controller.ts:110` (`me/password-changed`), `users/users.service.ts:183` | No target-account ceiling | Checked: forced change uses the authenticated user's `sub`; staff recovery is the repaired path, not an arbitrary staff-password setter. |
| Role-context revoke: `auth/revoke-role-ceiling.ts:46`; replacement: `auth/role-mutation-policy.ts:90` | Yes, exact current target row plus actor roles | Checked: row-scoped mutation ceiling; current and replacement roles checked in the row's own school, NULL at tenant root. Does not grant access to the target account. |
| Full user-role replacement: `users/user-role-set-replacement.helper.ts:83`, `:102` | Yes, complete current set in the exact write namespace | Checked: checks added AND removed roles; effects are limited to that namespace, not account recovery. |
| School-role grant revoke: `auth/role-grants/role-grant-revoke.helper.ts:96`, `:107` | No target-account read | Checked: revokes the addressed grant under its exact school/role grantor policy; does not revoke user_roles or take over the account. |
| Custom operation-grant issue: `auth/principal-grant-issue.helper.ts:59` | No target-account ceiling | Checked: delegation is bounded by the actor's delegable operation set, not the target's account rank. |
| Account disable/status transition: `identity/identity-account.service.ts:104`, `:145` | No target ceiling read | Checked: status edges remain empty; no success write path. |
| Staff offboarding and global disable: `staff/staff-offboarding-exit-report.helper.ts:271`, `:286`, `:160` | Yes, target roles grouped by role/school; remaining-role count before global disable | Checked: does not omit user_roles; school-specific cascade does not cut out-of-scope rows. |
| Native impersonation and dormant browser support: `auth/impersonation-authority.helper.ts:97`; `auth/impersonation.service.ts:70`; `auth/browser-support-elevation.service.ts:67` | Yes, actor AND target live role rows | Checked: no omitted user_roles read. This repair does not admit dormant browser support or certify unrelated grant-source semantics. |

All backend source paths in the table are relative to `backend/src/`.
No additional instance of the specific missing-user_roles recovery ceiling was
found in these paths. No adjacent authorization policy was widened.

## Executed proof

All Jest runs used `--maxWorkers=3`. Dependencies were synchronized first with
`pnpm install --frozen-lockfile --prefer-offline`. Heavy runs were preceded by
the assigned memory guard and used `nice -n 10`.

Failing-first test-only commit `359b228091`, command:
`pnpm --dir backend exec jest src/identity/identity-recovery-assist.service.spec.ts --maxWorkers=3 --testNamePattern=SEC-112`

Output: `Tests:       10 failed, 17 skipped, 27 total`.
The negative cases received success instead of the required refusal; the
sanitized expectation reported `Received has value: null` (success values are
not included in that assertion). Cases include tenant-wide ADMIN, sibling-school
TEACHER, in-school PRINCIPAL, unknown role, unreadable/over-budget sets, and the
in-transaction authority change/read failure.

Mutation: temporarily remove the new ceiling call from the shared resolver,
then run the service spec with
`--testNamePattern='SEC-112 refuses|SEC-112 rechecks|SEC-112 never'`.
Output: `Tests:       13 failed, 19 skipped, 32 total`.
Restore the call before all final checks.

Final restored focused command:
`pnpm --dir backend exec jest src/identity/identity-recovery-assist.service.spec.ts --maxWorkers=3`.
Output: `Tests:       32 passed, 32 total`.

Two restored identity/auth runs:
`pnpm --dir backend exec jest src/identity src/auth --maxWorkers=3 --testPathIgnorePatterns='\.integration\.spec\.ts$'`
(the second also used `--silent`). Both returned:
`Test Suites: 495 passed, 495 total`
`Tests:       5716 passed, 5716 total`.
These are module diagnostics, not the prohibited whole-backend canonical run.

Twice each: backend `tsc --noEmit --incremental false` with
`NODE_OPTIONS=--max-old-space-size=16384`; eslint on every changed TypeScript
file with `--max-warnings=0`; required-installed Semgrep ratchet; spec
traceability. Outputs include:
- `SEC112 round 1 backend tsc passed`
- `SEC112 round 2 backend tsc passed`
- `SEC112 round 1 changed TypeScript eslint passed`
- `SEC112 round 2 changed TypeScript eslint passed`
- `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`
- `spec traceability: 501 clauses, 108 gates, 486 mechanical, 13 PROCESS, 0 UNENFORCED, 499 falsifiable / 0 not, 499 justified`

Prisma-query gates:
- `node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`
- `node scripts/check-tenancy-invariants.mjs`:
  `tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9254 tenant-scoped calls scanned`
- `node scripts/security-inventories.mjs --check`:
  `security inventories: current`

## Identity coverage, base and repaired source

Command (base and final differ only in coverage directory):

    nice -n 10 env NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm --dir backend exec jest src/identity --maxWorkers=3 --coverage --coverageDirectory=coverage/sec112-final --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='identity/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}' --testPathIgnorePatterns='\.integration\.spec\.ts$'

The command-line empty threshold is the assigned module diagnostic, not a change
to any project coverage configuration or backend gate.

Base (`e69f10c1e3`, before test/source changes):

    Statements   : 90.51% ( 2433/2688 )
    Branches     : 87.61% ( 1196/1365 )
    Functions    : 87.02% ( 409/470 )
    Lines        : 90.81% ( 2195/2417 )

Repaired source:

    Statements   : 90.6% ( 2458/2713 )
    Branches     : 87.7% ( 1206/1375 )
    Functions    : 87.07% ( 411/472 )
    Lines        : 90.89% ( 2216/2438 )

`Test Suites: 79 passed, 79 total`; `Tests:       795 passed, 795 total`.
The JSON reports are at `backend/src/coverage/sec112-{base,final}/coverage-final.json`
(Jest resolves the relative coverage directory from its `src` root).
Statement coverage increased from 90.51% to 90.60%. Inspection of the final JSON
found no uncovered changed statements or functions in the new ceiling helper;
the new target-ceiling branch at line 89 ran 52 times with 14 refusals. All changed
source statements/functions are covered by the service behavior tests; none
requires an unrun database integration spec. Pre-existing uncovered identity
code remains visible in the module-wide percentages above.

Operational containment remains the existing dark release gate and generic
refusal/denial fact. A rollback must keep the route unadmitted; restoring the
old subset ceiling while enabling staff recovery would restore the takeover.
