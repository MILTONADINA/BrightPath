# Onboarding signing pack — R14 bounded verification repair

## Scope and authority

This continuation follows the final R14 CTO direction in the worker brief:
merge the final-batch integration head, refresh only the two onboarding census
additions, retain exact R122 identities/flaky-policy mutation checks, and run
the named verification. It is not a production activation or owner signature.
The requested integration merge is `e29ec1457f`.

## Exact census repair

The first production census run failed at the existing equality assertion:

    "operation": "auth.bff.setup_complete",
    -   "row": undefined,

The supported generator was run without changing the spec or its assertions:

    pnpm --dir backend exec jest src/release-authority/production-mode-admission-census.spec.ts --maxWorkers=3 --updateSnapshot

After integration vendoring, this generator writes the backend-local inventory
copies. Their generated JSON and Markdown bytes were copied verbatim to the
canonical docs inventories, then `node scripts/vendor-backend-jest-inputs.mjs
--write` refreshed and checked all backend mount inputs. The portal generator
was `node scripts/check-portal-release-calls.mjs --write --summary`; its Markdown
companion was regenerated but is byte-identical.

The before/after comparison against the merged HEAD returned:

    PASS: census 146 -> 148; all 283 previous rows unchanged; exactly 3 channel rows for the 2 onboarding additions
    PASS: portal census changes only catalogue_entry_count 146 -> 148; all verdicts unchanged; allowlist remains empty

The additions are `auth.bff.setup_complete` (NONE channel) and
`identity.platform_administrator.invitation_issue` (BFF_SESSION and BEARER).
This is an installed gate census with synthetic admitted profiles, not proof
that an owner has enabled either operation in production.

Restored exact-comparison run:

    PRODUCTION_CENSUS entries=148 requests=286 outcomes={"ADMITTED/OK":113,"REFUSED/EXECUTION_IDENTITY_UNRESOLVED":121,"REFUSED/RELEASE.OPERATION.DISABLED":40,"REFUSED/NOT_ENABLED":12}
    Tests:       1 passed, 1 total

The supported `PRODUCTION_CENSUS_MUTATE=1` run intentionally failed, without
editing source, and the immediately following unmutated run passed:

    UNCLASSIFIED REFUSAL attendance.session.open BFF_SESSION EXECUTION_IDENTITY_UNRESOLVED

The portal checker still exits nonzero for the existing unsuppressed findings:

    portal_release_calls OK=45 UNCATALOGUED=4347 NOT-ENABLED=617 failures=4964
    portal_release_calls_inventory CURRENT; allowlist_entries=0

No finding was allowlisted or reclassified to make that gate green.

## R122 and vendoring registration

The merged head already retained the exact 138-case manifest census. R122 now
also pins all three custody file/title/pass tuples and rejects count-preserving
title mutations. The two flaky-policy mutations separately target the custody
config command and the full command's JSON-reporter flag. No assertion or
identity check was removed or weakened. The existing invariant's enforcement
text was updated in PLATFORM_INVARIANTS_SPEC.md.

The first script-registration run found:

    ORPHAN: scripts/vendor-backend-jest-inputs.test.mjs is executed by no registered gate

The existing two-case vendoring proof is now registered with `node_test_floor`
and direct failure propagation beside the backend mount-scope checker. This
adds enforcement rather than altering the registration guard or its debt.

Final focused command:

    node --test scripts/r122-verification-wiring.test.mjs scripts/script-tests-registered.test.mjs scripts/vendor-backend-jest-inputs.test.mjs scripts/check-portal-release-calls.test.mjs scripts/verify-portal-security-report.test.mjs

Result:

    ℹ tests 110
    ℹ pass 110
    ℹ fail 0
    ℹ cancelled 0

## Other verification in this session

The frozen-lockfile installation completed before tests. Heavy verification
used the worker memory guard and nice priority; Jest workers were capped at
three. Explicit TMPDIR was set to the worker scratch directory for subsequent
runs.

- `pnpm --dir backend exec jest src/release-authority --maxWorkers=3`, twice:

      Test Suites: 90 passed, 90 total
      Tests:       2152 passed, 2152 total

- `NODE_OPTIONS=--max-old-space-size=16384 pnpm --dir backend exec tsc --noEmit --incremental false`:

      PASS: backend uncached tsc --noEmit --incremental false

- `pnpm exec eslint --config scripts/agent-tool-eslint.config.mjs scripts/r122-verification-wiring.test.mjs`:

      PASS: eslint scripts/r122-verification-wiring.test.mjs

  The initial root ESLint invocation lacked a root config; the corrected
  command uses the existing explicit Node-script configuration, not a new or
  weakened config.

- `bash -n scripts/ci-local-gates.sh`:

      PASS: bash -n scripts/ci-local-gates.sh

- `node scripts/check-spec-traceability.mjs`:

      spec traceability: 507 clauses, 108 gates, 492 mechanical, 13 PROCESS, 0 UNENFORCED, 505 falsifiable / 0 not, 505 justified
      PASS

- `node scripts/check-backend-jest-mount-scope.mjs`:

      PASS: 6950 backend jest specs read only inside backend/ (INV-VERIFY-097)

- `node scripts/vendor-backend-jest-inputs.mjs --check`:

      PASS: 19 backend Jest inputs match their canonical sources

- `node scripts/check-release-catalogue.mjs`:

      release-catalogue: entries=148 failures=0 catalogue_unmapped_binding_total=3089 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)

- `node scripts/generate-operation-catalogue.mjs --check`:

      sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 unclassified=67 check

- `node scripts/check-migration-rls.mjs`:

      PASS: migration RLS lint — 1464 public tables in 730 migrations, 122 control-plane exemptions, 0 baselined violations

- The two backend repo-contract suites naming ci-local-gates.sh, using
  `jest.repo-contract.config.js`, `--runTestsByPath` and `--maxWorkers=3`:

      Test Suites: 2 passed, 2 total
      Tests:       4 passed, 4 total

- All 15 other dependent Node suites, together with concurrency capped at two:

      ℹ tests 335
      ℹ pass 335
      ℹ fail 0
      ℹ cancelled 0

  Files: backend-build-artifact, backend-build-receipt, check-pr-spec-contract,
  check-spec-traceability-duplicate-gates, checker-removal-wiring,
  ci-local-gates-receipt, feature-80-fr-012-container-iac-scan,
  g62-flutter-workflow, loop-graph/graph, portal-shard-runner,
  portal-vercel-routing, quick-verify, r122-verification-wiring,
  script-tests-registered, test-edge-functions (all under scripts/, .test.mjs).
  The first larger combined attempt hit its 600-second command timeout while
  masterpiece/run-round was still executing. That attempt is not a passing
  aggregate. The separate full rerun with a longer command bound completed:

      nice -n 10 node --test scripts/masterpiece/run-round.test.mjs
      ℹ tests 54
      ℹ pass 54
      ℹ fail 0
      ℹ cancelled 0
      ℹ duration_ms 1199401.091

- Dependent Python checks, invoked with `python3 -B`:

      PASS: two complete release/reconciliation cycles
      PASS: verification workflow commands, triggers, bundle gates, and branch protection (42 files scanned; 7 comprehensive fail/pass scenarios)
      PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)

## PostgreSQL and remaining dependent suite

The isolated real-PostgreSQL runner completed with exit zero:

    bash scripts/run-r124-finance-postgres-regression.sh

Its output includes:

    PASS: invitation re-issue PostgreSQL proof (1/1 tests, floor 1)
    PASS: guarded-history PostgreSQL proof (241/241 tests, floor 241)

The migration aggregate also completed with exit zero, including its own
mandatory isolated real-PostgreSQL invocation:

    bash scripts/run-migration-regression-gate.sh
    PASS: migration regressions (197 files, 1344/1344 portable/PGlite tests; real PostgreSQL separately floored)

The direct PostgreSQL gate and the migration aggregate were each invoked once
in R14. The separate masterpiece/run-round dependency rerun passed as recorded
above; the earlier timed-out attempt is not counted as a passing run.

No backend runtime source, route, DTO, migration, threshold, baseline, signing
configuration or owner receipt was changed in R14. Backend changed-line
coverage is not applicable to the generated fixture-only refresh. The earlier
migration and G3.4 pin repairs remain in their existing commits; no G3.4 pin is
moved again in this round.

## Owner-process boundary

`python3 scripts/sign-owner-receipt.py PROFILE-R2 show` returned:

    Signable now: NO:
      backend/src/release-catalogue/release-catalogue.entries.ts pinned 786b8d77d5ac now 54a6e11065ea
      section 8 still lists 8 open items (1, 2, 3, 4, 5, 6, 7, 8) before signature
    SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network

PROFILE-R2 is unchanged. Its section 8 still requires classification and
per-ID receipts; row-16/17 AC-005/006 evidence and competent receipts;
versioned enrolment defaults and parent reclassification; learner-only
implementation/effect proofs and duplicate/data-class decisions; row-9 exit
scope/reason/audit proof; BP-RECON-001 admission and artifact evidence;
owner decisions plus reviewed rebind/delta/reconciliation; and final canonical
integration/signing review. The final catalogue must be rebound by the
competent reviewer after batch freeze; these tests cannot waive those items.
No agent signature, activation, deployment, production onboarding, graph
admission or code-convergence claim is made.
