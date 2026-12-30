# F02 verifier corrections — local source and gate evidence

Scope: independent verifier findings on `d0e78d9c89`, branch
`fix/def-f02-selfhost-image-pins-20261207`. This follow-up does not change the
pinned images, dependency resolutions, API, migrations or release authority. The
earlier scan report remains historical evidence, not a receipt from this
session.

## Changes

- Register `deploy/selfhost/tests/image-pins.test.mjs` in gate [71]'s literal
  census and execute it through `node_test_floor` with floor 10 (the four
  original tests plus six regressions). No existing floor is reduced.
- Discover Compose image declarations before parsing supported plain,
  single-quoted and double-quoted scalar values with optional comments.
  Unsupported declarations detected by that discovery fail closed. This is a
  deliberately restricted source contract, not a general YAML parser.
- Discover Dockerfile FROM directives independently of the supported syntax
  parser; accept platform-qualified, case/whitespace variants and unnamed
  stages, and refuse unsupported options or continuations instead of silently
  omitting their directives. Preserve the original four-stage and exact Node
  digest assertions.
- Import `URL` from `node:url` and express two regex spaces as `{2}`. The
  governing diagnostic uses ESLint recommended rules with Node builtin globals
  for both `scripts/**/*.mjs` and `deploy/selfhost/tests/*.mjs`, as directed by
  the CTO. It is not a claim that repository-wide lint passed.
- Running the entire requested section also exposed the backup proof runner's
  tag-only Postgres-image validation. The one-line fix requires the exact
  version-plus-SHA256 form now present in Compose; it does not fall back to a
  tag or weaken digest checks. Its new read-only regression runs the real
  validation prefix before Docker is reached.
- `scripts/def-f02-run-gate71.mjs` executes the helper and whole gate [71]
  extracted from `scripts/ci-local-gates.sh`, without substitutes for any test,
  floor, backup/restore runner or shell regression.

## Test-first evidence

Commands were run in this session in the repository root.

1. Before parser fixes:

       node --test --test-reporter=tap deploy/selfhost/tests/image-pins.test.mjs

   The first counterexample run retained all four original passes and failed
   both new discovery regressions:

       not ok 3 - an additional quoted and commented Compose image cannot escape discovery
       not ok 4 - an additional platform-qualified external FROM cannot escape discovery
       # pass 4
       # fail 2
       IMAGE_PINS_RED_EXIT=1

2. Before gate registration:

       node --test --test-reporter=tap --test-name-pattern='gate \[71\]' deploy/selfhost/tests/image-pins.test.mjs

   The actual census run inside the test reported:

       FAIL: deploy/selfhost/tests/image-pins.test.mjs is not run by gate [71]; add it with its literal path.
       GATE71_REGISTRATION_RED_EXIT=1

3. The expanded pre-fix suite also exercised accepted and unsupported forms:

       # pass 4
       # fail 5
       ALL_REGRESSIONS_RED_EXIT=1

4. The initial complete gate [71] attempt exposed the backup compatibility
   failure and then timed out at 600 seconds during the remaining shell suite.
   It is not a passing gate receipt. Before changing the backup runner, its new
   isolated test reproduced the same failure:

       node --test --test-reporter=tap --test-name-pattern='backup runner accepts' deploy/selfhost/tests/image-pins.test.mjs

       FAIL: could not read the pinned db image from deploy/selfhost/docker-compose.yml (got 'supabase/postgres:17.6.1.136@sha256:f371b5f3f2ac0a05703f33d6e6134515fb2498cab708fb948a0aeb7481467c00')
       BACKUP_DIGEST_RED_EXIT=1

## Mutation evidence

After the first passing run, temporary working-tree mutations restored the old
Compose discovery filter, the old FROM discovery filter, the absent gate census
entry and the tag-only backup validation. Test assertions were retained. Each
focused run executed one test, reported `# pass 0` / `# fail 1`, and exited 1 as
expected:

    node --test --test-reporter=tap --test-name-pattern='additional quoted and commented' deploy/selfhost/tests/image-pins.test.mjs
    MUTATION_COMPOSE_EXIT=1

    node --test --test-reporter=tap --test-name-pattern='additional platform-qualified' deploy/selfhost/tests/image-pins.test.mjs
    MUTATION_FROM_EXIT=1

    node --test --test-reporter=tap --test-name-pattern='gate \[71\] registers' deploy/selfhost/tests/image-pins.test.mjs
    MUTATION_REGISTRATION_EXIT=1

    node --test --test-reporter=tap --test-name-pattern='backup runner accepts' deploy/selfhost/tests/image-pins.test.mjs
    MUTATION_BACKUP_EXIT=1

All four mutations were restored before the complete passing suite:

    node --test --test-reporter=tap deploy/selfhost/tests/image-pins.test.mjs
    # tests 10
    # pass 10
    # fail 0
    # skipped 0
    IMAGE_PINS_RESTORED_EXIT=0

The FROM variant test also accepts an appended platform-qualified CRLF line; its
diagnostic returned `FROM_CRLF_RED_EXIT=0` (despite that command's RED label,
this was a passing additional probe, not a reproduced failure).

## Static checks

`npx --no-install prettier --write` was run from `backend/` on the two changed
MJS files before ESLint and returned `PRETTIER_CHANGED_MJS_EXIT=0`. Shell files
are checked with Bash syntax validation, not a guessed Prettier shell parser:

    bash -n scripts/ci-local-gates.sh scripts/run-selfhost-backup-restore-proof.sh
    BASH_SYNTAX_EXIT=0

The programmatic ESLint diagnostic loads the installed `eslint`, `@eslint/js`
and `globals` declared by `backend/package.json` through `createRequire`; uses
`overrideConfigFile: true`, `js.configs.recommended`, ECMA 2022 modules and
`globals.nodeBuiltin`; and rejects errors and warnings for the changed MJS
files. The pre-fix run returned
`ESLINT_CHANGED_MJS_RECOMMENDED_NODE_GLOBALS_EXIT=1`; after the fixes it
returned:

    ESLINT_CHANGED_MJS_RECOMMENDED_NODE_GLOBALS_EXIT=0

## Complete gate [71] and architecture checks

The second complete section run was allowed to finish as a tracked background
process, without test or Docker substitutions:

    node scripts/def-f02-run-gate71.mjs
    PASS (10/10, floor 10)
    PASS deploy/selfhost/tests/backup-restore.test.mjs (1/1, floor 1)
    PASS deploy/selfhost/tests/regression.sh (53 passed)
    GATE71_EXIT=0
    GATE71_COMMAND_EXIT=0

After formatting, the final source suite (including the CRLF variant) reported:

    node --test --test-reporter=tap deploy/selfhost/tests/image-pins.test.mjs
    # tests 10
    # pass 10
    # fail 0
    # skipped 0
    IMAGE_PINS_FINAL_EXIT=0

The requested static architecture checks and gate-floor meta-check were run
sequentially by a `spawnSync` harness that inherited each command's output and
reported its actual exit status:

    CHECK scripts/check-spec-traceability.mjs EXIT=0
    CHECK scripts/check-tenancy-invariants.mjs EXIT=0
    CHECK scripts/check-openapi-breaking.mjs EXIT=0
    CHECK scripts/check-openapi-response-schemas.mjs EXIT=0
    CHECK scripts/check-gate-floors.mjs EXIT=0
    STATIC_CHECKS_EXIT=0

These checks preserve their existing reviewed finding/exception baselines; their
exits do not claim the repository has no tenancy findings or schema omissions.
No baseline or exception file was edited.

The separately tracked deterministic OpenAPI freshness build and export also
finished successfully:

    node scripts/check-openapi-freshness.mjs
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    OPENAPI_FRESHNESS_EXIT=0

## Verification scope

Canonical rebuilt-image Docker/runtime verification: NOT RUN. This
deployment-time step is excluded by the task.

The local section runner's disposable backup database and isolated shell
regressions are not an independent image rebuild, vulnerability rescan,
production boot receipt, canonical backend full-suite receipt or release
acceptance. No full CI-mirror PASS is asserted here.
