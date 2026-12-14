# SEC-083 — web-ceremony issue-limit ceiling (batch 76)

Scope: local implementation and focused verification only. This is not a
canonical backend receipt, ledger closure, graph admission, or release approval.
Base: `ff7bdd46c941b134c60f2c8e954773bf3287f458`.

## Decision and implementation

AUTH-CEREMONY-LIFETIMES in
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:662-664`
approves 3 issues per account/purpose. It permits measured upward calibration
for recovery lifetime and claim attempts, not issuance. The issue-count ceiling
is therefore 3, not a new allowance above the approved value. Smaller positive
counts remain valid configuration, without a silent clamp or default.

The shared `WEB_CEREMONY_BOUNDS` map now caps `ceremonyIssueLimit` at 3.
Both `loadWebCeremonyLimits` (boot/runtime assembly) and
`parseIdentityCeremonyConfig` already enforce this map. Their existing
variable-name-only errors now reject 4, 101, 2592000, and larger values.
An invalid present value still throws when another setting is absent.

The production retirement query is unchanged: `issueLimit - 1 + 100` is now
at most 102 for every accepted configuration. Retaining that expression keeps
the existing oldest-first retirement and legacy-overfull-account convergence;
there is no independent smaller cap that could prevent retirement. Directly
injected oversized store configurations in existing robustness tests are not
configurations accepted by either reader.

The new clause is INV-SEC-232. A search of existing `INV-SEC-*` references in
PLATFORM_INVARIANTS_SPEC found 230 as the highest identifier before this change.

## Same-shape sweep

All eight web-reader settings were checked at their current ceiling,
ceiling+1, and the absurd value 9999999999. The identity reader was also checked
for each setting it owns. Existing verification-window minimum and
setup-versus-invitation cross-validation tests remain intact.

| Variable | Accepted ceiling | Disposition |
| --- | ---: | --- |
| BFF_CEREMONY_ISSUE_LIMIT | 3 | Fixed: previously used only the 30-day sanity maximum |
| BFF_CEREMONY_CLAIM_ATTEMPTS | 3 | Already count-bounded by the database ceiling |
| BFF_VERIFICATION_LIMIT | 5 | Already count-bounded by the owner ceiling |
| BFF_RECOVERY_LINK_SECONDS | 1800 | Already database-bounded duration |
| BFF_SETUP_LINK_SECONDS | 259200 | Already database-bounded duration; cannot outlive invitation |
| BFF_INVITATION_EXPIRY_SECONDS | 2592000 | Existing 30-day duration sanity bound, not a count/read-size multiplier |
| BFF_CEREMONY_ISSUE_WINDOW_SECONDS | 2592000 | Existing 30-day duration sanity bound, not a count/read-size multiplier |
| BFF_VERIFICATION_WINDOW_SECONDS | 2592000 | Existing 30-day duration sanity bound plus 900-second minimum, not a count/read-size multiplier |

The duration ceilings above describe reader acceptance, not approval to deploy
unreviewed durations. This fix does not widen any existing bound.

A broader source sweep found the separate `AUTH_*` reader in
`backend/src/auth-ceremonies/ceremony-lifetimes.config.ts:53-59,73-96`.
Its issuance, claim, verification, source and global budgets share the
positive-nine-digit parser and have no per-variable upper ceilings. A synthetic
probe confirmed acceptance of 2592000 for issuance/claim/verification. Listed
for separate follow-up rather than changing another ceremony configuration
contract in this bounded web-config task. Its recovery lookup uses a fixed
`take: 2` (`recovery.service.ts:73`), not the SEC-083 retirement expression.
The only configuration-dependent retirement `take` found in the source sweep
was `ceremony-link.store.ts:173`.

## Commands and observed evidence

Before tests, repository-root dependency synchronization:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm install --frozen-lockfile --prefer-offline

Exit 0. Decisive line: `Lockfile is up to date, resolution step is skipped`.
Every heavy verification below was likewise preceded by the same memory guard
and executed with `nice -n 10`; every Jest invocation used `--maxWorkers=3`.

### Attack first, before production edits

    git rev-parse HEAD
    git diff --exit-code -- backend/src/auth/web-ceremonies/ceremony-bounds.config.ts backend/src/auth/web-ceremonies/ceremony-limits.config.ts backend/src/identity/identity-ceremony.config.ts
    cd backend && nice -n 10 pnpm exec jest --runTestsByPath src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts --maxWorkers=3

HEAD output: `ff7bdd46c941b134c60f2c8e954773bf3287f458`.
Production diff check exited 0. Attack exited 1 (expected):

    Received function did not throw
    Tests:       5 failed, 15 passed, 20 total
    SEC083 baseline attack exit=1

The failed cases included issue limits 4, 101 and 2592000, an excessive
present value with another setting absent, and the issue-count sweep.

### First passing regression and mutation

    cd backend && nice -n 10 pnpm exec jest --runTestsByPath src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts src/auth/web-ceremonies/ceremony-limits.config.spec.ts src/auth/web-ceremonies/ceremony-link.store.spec.ts src/auth/web-ceremonies/ceremony-budget.store.spec.ts src/identity/identity-ceremony.config.spec.ts src/identity/identity-FR-025.spec.ts src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts src/common/session-custody/security-profile.helper.spec.ts --maxWorkers=3

Exit 0:

    Tests:       117 passed, 117 total
    SEC083 focused regression exit=0

Removed only `ceremonyIssueLimit: Object.freeze({ max: 3 })` from the shared
map, then ran:

    cd backend && nice -n 10 pnpm exec jest --runTestsByPath src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts --maxWorkers=3

Exit 1 (expected mutation failure):

    Received function did not throw
    Tests:       5 failed, 15 passed, 20 total
    SEC083 ceiling-removed mutation exit=1

Restored the ceiling and ran:

    cd backend && nice -n 10 pnpm exec jest --runTestsByPath src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts --maxWorkers=3 --verbose

Exit 0:

    Tests:       20 passed, 20 total
    SEC083 restored attack exit=0

### Expanded focused regression

    cd backend && nice -n 10 pnpm exec jest --runTestsByPath src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts src/auth/web-ceremonies/ceremony-limits.config.spec.ts src/auth/web-ceremonies/ceremony-link.store.spec.ts src/auth/web-ceremonies/ceremony-budget.store.spec.ts src/identity/identity-ceremony.config.spec.ts src/identity/identity-FR-025.spec.ts src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts src/common/session-custody/security-profile.helper.spec.ts src/auth/web-ceremonies/web-ceremonies.runtime.cov.spec.ts src/identity/f21-row-proofs-fr-025-fr-026.spec.ts --maxWorkers=3

Exit 0:

    Test Suites: 10 passed, 10 total
    Tests:       150 passed, 150 total
    SEC083 expanded focused regression exit=0

### Schema-backed preservation

    cd backend && nice -n 10 pnpm exec jest -c jest.repo-contract.config.js --runTestsByPath src/auth/web-ceremonies/ceremony-db-bounds.repo-contract.test.ts --maxWorkers=3

Exit 0. Uses the existing in-process PGlite whole-chain proof, including
second issuance, oldest-at-limit, spent-budget and stale-index-mutation cases;
no shared Supabase stack was started/reset.

    Tests:       11 passed, 11 total
    SEC083 schema-backed link bounds exit=0

### Static checks

    cd backend && nice -n 10 pnpm exec eslint src/auth/web-ceremonies/ceremony-bounds.config.ts src/auth/web-ceremonies/ceremony-limits.config.spec.ts src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts --max-warnings=0

Exit 0: `SEC083 changed TypeScript eslint exit=0`.

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit -p tsconfig.build.json

Exit 0: `SEC083 backend typecheck exit=0`.

    nice -n 10 node scripts/check-spec-traceability.mjs

First run exited 1 because the new clause incorrectly listed a production
configuration file as an executable enforcer:

    INV-SEC-232 cites backend/src/auth/web-ceremonies/ceremony-bounds.config.ts, but no gate/workflow/hook executes it and no suite collects it.

Moved the implementation reference to Applies to and named the actual collected
Jest suites under Enforced by. No checker/baseline was changed. Rerun exited 0:

    PASS
    SEC083 invariant traceability exit=0

### Direct parser sweep probes

The session also invoked Node with
`TS_NODE_PROJECT=backend/tsconfig.json node -r ./backend/node_modules/ts-node/register/transpile-only -e ...`
to import the real parsers and assert all eight ceilings and both refusal
values. The exact one-line programs are retained in the worker command log.
Exit 0, with these decisive output lines:

    SEC083 SWEEP BFF_CEREMONY_ISSUE_LIMIT: accepts ceiling 3; refuses ceiling+1 and 9999999999
    SEC083 FIX: approved issueLimit=3; maximum retirement take=102; error names BFF_CEREMONY_ISSUE_LIMIT
    SEC083 live configuration sweep exit=0

A separate synthetic probe of the AUTH_* reader exited 0:

    SEC083 SIBLING: separate AUTH_* reader accepts issuance=2592000, claimAttempts=2592000, verificationLimit=2592000; listed for follow-up outside the web-config fix
    SEC083 separate-reader sweep exit=0

No endpoint, DTO, Prisma query, signing/crypto call, migration or release entry
changed. Full backend/CI runs remain with the canonical runner lane; the
results above are focused local proofs, not full-suite or release claims.
