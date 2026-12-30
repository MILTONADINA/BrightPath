# B36 ceremony database bounds — blocked local implementation

Decision: AUTH-CEREMONY-LIFETIMES remains the outer owner ceiling; the reader
must deny values above the current database CHECK ceilings until measurement
and a separately reviewed forward migration raise them. No migration changed.

## Test-first finding

Command (backend cwd):
`npx jest -c jest.repo-contract.config.js src/auth/web-ceremonies/ceremony-db-bounds.repo-contract.test.ts --maxWorkers=3`

Observed before the implementation:

    Tests:       3 failed, 1 passed, 4 total

The failures reported `Expected: 1800 / Received: 3600`,
`Expected: 259200 / Received: undefined`, and `Expected: 3 / Received: 5`.
The proof replays the complete migration chain using the existing repository
harness and inserts actual rows at each ceiling and one over it. Accepted rows
return the stored lifetime/attempt count; rejected rows must have SQLSTATE
23514 and a bff_ceremony_links CHECK name. It does not inspect SQL source text
or substitute a database double.

Reader tests were also run before implementation:
`npx jest src/auth/web-ceremonies/ceremony-limits.config.spec.ts src/identity/identity-ceremony.config.spec.ts --maxWorkers=3`

    Tests:       8 failed, 18 passed, 26 total

## Local implementation

Both readers import one bounds table. Web exports its existing table name for
compatibility. Recovery and attempts are capped at the database ceilings;
setup gains its database ceiling in addition to the invitation cross-check.
The setup ceiling is expressed as three days of seconds, explicitly a CHECK
ceiling rather than a product default; the existing FR-025 rule is unchanged.
Identity also applies the shared verification maximum and window minimum.

## Verification actually run

Command (backend cwd):
`npx prisma generate >/dev/null 2>&1; export NODE_PATH=$(printf '%s' ../node_modules/.pnpm/tslib@2.8.1/node_modules); npx tsc --noEmit -p tsconfig.build.json && printf 'Typecheck: PASS\n'; npx jest src/auth/web-ceremonies src/identity src/common/security-content src/common/session-custody --maxWorkers=3`

    Typecheck: PASS
    Test Suites: 1 failed, 136 passed, 137 total
    Tests:       1 failed, 1524 passed, 1525 total

Command (backend cwd):
`npx jest -c jest.repo-contract.config.js --maxWorkers=3`

    Test Suites: 61 passed, 61 total
    Tests:       227 passed, 227 total

Repository-level total for the CTO's floor update: 227 tests, 61 suites.
No floor or baseline was edited.

Command: `node --test deploy/selfhost/tests/backend-env-passthrough.test.mjs`

    ℹ pass 10
    ℹ fail 0

Command: `node scripts/check-cross-surface-source-proofs.mjs`

    PASS

Command: `node scripts/check-spec-traceability.mjs`

    spec traceability: 389 clauses, 100 gates, 374 mechanical, 15 PROCESS, 0 UNENFORCED, 389 falsifiable / 0 not, 389 justified
    PASS

## Scope blocker — stop, not a green claim

The selected Jest run failed in the existing fixture at
`backend/src/identity/f21-row-proofs-fr-025-fr-026.spec.ts:326`:

    Ceremony configuration BFF_CEREMONY_CLAIM_ATTEMPTS is invalid

That fixture configures four claim attempts and expects four back (lines 322,
333). It also configures a 120-second verification window (lines 324, 335),
now below the shared owner minimum. The task's narrower identity lane permits
only identity-ceremony.config.ts and its spec, so this fixture cannot be
updated within the authorized scope. It was read but not changed. Completing
the task requires authorization to update those fixture inputs and matching
expectations without removing assertions or weakening the shared bounds.

Stopped at this blocker per worker instructions. Remaining: fixture repair,
restored full selected Jest pass, both mutation proofs, vacuous-test ratchet,
formatting/lint, final secret scan and commit. No release/convergence claim.
