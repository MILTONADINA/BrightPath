# Platform/integrations build — evidence index, 2026-12-22

Continuation: [reviewed publication/projection mechanisms and current handoff](module-build-platform-integrations-continuation-20261222.md).
That record covers J091/J135/J138/J192/J193/J194/J195/J197, the two additive
migrations, current verification and retained owner/runtime blockers. The
original J083-only receipt below is preserved as historical evidence; its
remaining-work list is superseded by the continuation, not silently closed.

## Historical predecessor receipt (J083)

Verdict: PARTIAL. Only J083 is implemented in this change. The remaining jobs
are enumerated below; this is not a completion receipt for their lifecycles,
graph admission, production readiness or release activation.

Base: a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83.
Branch: feature/module-build-platform-integrations-20261222.

## J083 — provider-owned auth audit history

Decision Q1 on the assigned decision page says to retain provider ownership,
add no application producer and leave audit disclosure review separate.
`backend/prisma/schema.prisma:87-95` places `audit_log_entries` in `auth`.
The existing external-store read pattern was
`backend/src/platform/platform-audit-jobs.service.ts:24-30` on the base.

The service now delegates through
`backend/src/platform/provider-auth-audit-reader.helper.ts:9-23`, whose
capability type exposes only `findMany`. This makes the read-only boundary
explicit without creating a provider writer or copying provider history into
application facts. Ordering, the existing limit normalization and error
propagation are unchanged. No route, response shape, disclosure authorization,
tenant predicate or release admission is changed.

Files:
- backend/src/platform/platform-audit-jobs.service.ts
- backend/src/platform/provider-auth-audit-reader.helper.ts
- backend/src/platform/provider-auth-audit-reader.helper.spec.ts

The new spec asserts populated history is returned unchanged, empty reads,
existing limit normalization, denied/unavailable reads propagating rather than
becoming empty success, and the real platform-service handoff making no provider
or application audit write. No persistence write is introduced, so migration
replay/write probes are not applicable to J083. Other original acceptance cases
about producing/revoking/retrying application facts are not asserted closed by
provider producer-premise closure.

## Break-and-restore proof

Mutation: change only the helper's upper cap from 100 to 101.
Command:

    nice -n 10 pnpm --filter backend exec jest src/platform/provider-auth-audit-reader.helper.spec.ts --maxWorkers=3 --testNamePattern='preserves the existing limit contract for 10000'

Expected failure, observed:

    -   "take": 100,
    +   "take": 101,
    Tests:       1 failed, 8 skipped, 9 total

The eight unselected cases are a CLI mutation selector, not skipped test code.
The cap was restored to 100 before the complete current-tree module run below.

## Executed verification

Dependency setup (also repeated after the scratch-run anomaly below):

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Observed on the final repair:

    Lockfile is up to date, resolution step is skipped
    Already up to date
    Done in 1m 42.4s

Memory guard was run before heavy commands:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

It returned OK before each executed heavy check. No Docker, shared Supabase
stack, migration application or whole-backend suite was used.

Current-tree platform module (includes all matching unit and repo-contract
filenames, excludes database integration specs):

    nice -n 10 pnpm --filter backend exec jest src/platform --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$HOME/.hermes/cache/scratch/cov-platform-current-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Observed:

    Statements   : 96.8% ( 3003/3102 )
    Branches     : 85.21% ( 1401/1644 )
    Functions    : 99.66% ( 589/591 )
    Lines        : 96.98% ( 2731/2816 )
    Test Suites: 80 passed, 80 total
    Tests:       747 passed, 747 total
    Ran all test suites matching src/platform.

Base comparison: `git archive HEAD backend` into a fresh scratch directory,
using the same locked installation and the identical Jest selector and coverage
options (only coverage output directory and working directory differ). The
valid base run invoked the installed Jest binary directly, not pnpm in an
isolated package. Working directory:
`/Users/milton/.hermes/cache/scratch/platform-base-Z4HQ7W/backend`.
Command:

    nice -n 10 /Users/milton/Projects/BrightPath-runtime/work/w-bld-module-build-platform-integrations-1222/backend/node_modules/.bin/jest src/platform --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$HOME/.hermes/cache/scratch/cov-platform-base-pinned-1222" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='platform/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Observed:

    Statements   : 96.8% ( 3000/3099 )
    Branches     : 85.2% ( 1400/1643 )
    Functions    : 99.66% ( 588/590 )
    Lines        : 96.97% ( 2728/2813 )
    Test Suites: 79 passed, 79 total
    Tests:       738 passed, 738 total
    Ran all test suites matching src/platform.

Platform statement coverage does not decrease. These are diagnostic module
numbers, not a claim to pass the canonical whole-backend 99/99/99/81 gate.
Coverage-final inspection of the new helper (line 67 of the current JSON)
found every statement and function hit; new-helper uncovered statements and
functions are both empty. The service delegation is exercised by the new spec
and the existing service specs. Uncovered changed executable lines: none.

Changed-file ESLint:

    pnpm --filter backend exec eslint src/platform/platform-audit-jobs.service.ts src/platform/provider-auth-audit-reader.helper.ts src/platform/provider-auth-audit-reader.helper.spec.ts --max-warnings=0

Exit 0, no output. This is changed-file lint, not whole-backend lint.

Touched-root TypeScript check (temporary config extends backend/tsconfig.json,
sets noEmit/incremental false and explicitly names only the three changed
TypeScript roots and their imports):

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit --incremental false -p "$HOME/.hermes/cache/scratch/platform-integrations-touched-tsconfig.json" && printf 'PASS: touched platform TypeScript roots (not whole-project type checking)\n'

Observed:

    PASS: touched platform TypeScript roots (not whole-project type checking)

Query-boundary and inventory checks:

    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs && node scripts/security-inventories.mjs --check

Observed:

    selftest OK: 38 probe and ratchet cases hold
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned
    security inventories: current

Mount scope and test registration:

    node scripts/check-backend-jest-mount-scope.mjs && node --test scripts/script-tests-registered.test.mjs

Observed:

    PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0

## rows_not_built — in assigned order

J091 — Not built. Q2 remains marked owner on the decision page, concerning
approved commercial terms and protected recovery operations, not institution
approver identity. The recommended compatibility reconciliation touches existing
plan/catalog/entitlement/quota-reader relationships; this change does not move,
rewrite or reconcile those stored rows. The fresh-version projection mechanism
is also not implemented here. Sources: decision page:19-23,66;
backend/src/platform/platform-billing.service.ts:15-48;
backend/src/platform/platform-quota-breaches.helper.ts:43-64.

J135 — Not built. No approved complete operation-map version or publisher was
implemented. Q2's commercial/protected-recovery authority is separate from the
settled institution-approver rule; no operation list is guessed. Existing
suspensions and their pinned maps are untouched. Sources: decision page:19-23,67;
backend/src/tenancy-lifecycle/entitlement-suspension.helper.ts:34-78;
backend/prisma/schema.prisma:14807-14821.

J136 — Explicitly NOT BUILT in the brief: needs owner. No cancellation-policy
writer or values were added. Existing missing-policy refusal is
TENANT_CANCELLATION_POLICY_UNAVAILABLE at
backend/src/tenancy-lifecycle/tenant-cancellation.helper.ts:68-83; this report
does not claim its entire UI or lifecycle was verified.

J138 — Incomplete assigned build work, not closed. The version-bound,
independently reviewed shared-catalogue publisher and source binding were not
implemented. Decision page:25-29,68 distinguishes this from an institution policy
publisher and says the requirement binding remains pending reconciliation.
No callback operation was enabled; the existing independent admission checks at
backend/src/integrations/provider-callback.service.ts:123-154 are unchanged.
Missing actual provider evidence does not establish that the publisher mechanism
is complete; it remains work.

J139 — Explicitly NOT BUILT in the brief: needs owner. No callback-account or
credential routing writer was added. Existing code/profile refusal uses
RELEASE_OPERATION_DISABLED at
backend/src/integrations/provider-callback-outcome.helper.ts:23-27, before the
callback row read when code/profile admission fails. Empty routing candidates
are refused by backend/src/integrations/provider-callback-verifier.helper.ts:178-180.
Those existing paths were inspected, not retested as part of this change.

J192 — Not built. Actual video/provider/account/privacy/retention/cost decisions
remain owner acts (decision page:37-41,70; brief A5 explicitly includes video).
No evidence-projection writer was implemented. The scoped read-only profile at
backend/src/integrations/lms-video-provider-profile.service.ts:20-57 remains
unchanged and cannot be represented as a working producer.

J193 — Incomplete assigned build work, not closed. No reviewed, version-bound
exchange-connection catalogue publisher/source binding was implemented.
Decision page:25-29,71 requires that path and certified/legal-owner evidence;
no candidate default row or tenant-editable catalogue switch was introduced.

J194 — Incomplete assigned build work, not closed. No immutable schema-version
publisher, effective-date/certification source binding or J193 connection
publication chain was implemented. Sources: decision page:25-29,72;
backend/prisma/schema.prisma:26227-26251. Missing source evidence is not claimed
as proof that a publication mechanism cannot be built.

J195 — Not built. No verified identifier-mapping producer, steward grant port or
append-only correction mechanism was implemented. Mapping/import/rewrite of
existing stored rows requires separate authorization under the brief. In
particular, the tenant/connection-wide overlap constraints at
supabase/migrations/20261110124404_74_provider_data_exchange.sql:69-78 must not be
silently narrowed or removed to support corrections. Fresh non-overlapping
mapping publication remains incomplete build work. Sources: decision page:31-35,73.

J197 — Incomplete assigned build work, not closed. No independently reviewed
outbound event/payload/version catalogue publisher/source binding was
implemented. The single event_type identity and its current payload/schema
fields in backend/prisma/schema.prisma:26539-26553 are untouched; no existing
subscription or delivery was reinterpreted. Sources: decision page:25-29,74.

## Handoff declarations

catalogue_entries_needed: [] — no new operation or route was added by J083.
module_registration_needed: [] — helper is called by the existing service.
migrations: [] — no schema or database write changes.
ports: [] — no institution grant issuer or platform reviewer was invented.
follow_ups: finish J138/J193/J194/J197 publication mechanisms and J195 fresh
mapping lifecycle; resolve Q2's retained owner decisions without rewriting
existing rows; retain explicit owner deferrals for J136/J139 and actual video
choices. This partial commit does not discharge those assigned jobs.

## LESSONS

Anomaly | Instance fix | Tool cause | Class check | Proof
--- | --- | --- | --- | ---
Scratch environment TMPDIR pointed outside the documented Hermes scratch directory | Moved the worker-created base copy into ~/.hermes/cache/scratch and removed its empty old directory | Terminal environment TMPDIR differed from runtime documentation; use the explicit documented scratch path | Explicit scratch paths for subsequent configs and coverage outputs | BASE_DIR=/Users/milton/.hermes/cache/scratch/platform-base-Z4HQ7W
pnpm exec inside the archived standalone backend attempted an unpinned implicit install | Re-ran the repository frozen-lockfile install, checked resolved Prisma/Nest versions, discarded the first base run and reran through the locked installed Jest binary | Standalone archive lacked workspace root install context; symlinked dependencies were not an isolation boundary against pnpm's verify-before-run | Do not use pnpm as the launcher in a partial archive; direct installed Jest avoids its implicit installer | Final frozen install generated Prisma 7.10.0; resolved versions printed 7.10.0 11.2.12; valid base rerun: Tests:       738 passed, 738 total

The first base attempt printed ERR_PNPM_IGNORED_BUILDS and used a different
dependency resolution. Its passing test output is deliberately not accepted as
the comparison evidence. No tool/template outside the assigned lane was edited;
the orchestration template should capture the safe partial-archive recipe.
