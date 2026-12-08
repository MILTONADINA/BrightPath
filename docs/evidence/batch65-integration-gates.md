# Batch 65 bounded integration verification

## Branch disposition

- Retained W2-06a / SEC-023 squash `36de6fa813` from `fix/cw2-06a-invoice-amount-paid-patch-20261204`.
- Retained W2-09a / SEC-026 squash `f916817126` from `fix/cw2-09a-aid-credit-headroom-20261204`.
- Retained W2-08a / SEC-027 squash `523eb2af0b` from `fix/cw2-08a-stk-push-admission-scope-20261204`.
- Squashed `origin/fix/cw2-08b-mpesa-admission-siblings-20261207` at `995d1379e2d54275dfbb9bddebd6ea9f3b5af811` into this integration commit. No branch was skipped.

The base is `origin/dev` at `36043c8b9b05448af8c8dd752eaf3ccffccd4adc`.
These are local diagnostic and deterministic checks, not canonical coverage,
code convergence, release approval, a migration application or live-provider evidence.
Historical W2-08b receipts remain attributed to their original source and session.
This note records only this integration session's executions.

## Every merge conflict

1. `backend/src/finance/legacy-prompt-admission.guard.ts` (content): retained
   dev's registered `financeForbidden` refusals and incorporated W2-08b's
   decision-before-configuration ordering and immutable dispatch admission.
2. `backend/src/financial/financial-mpesa-dispatch-admission.helper.ts`
   (add/add): retained gateway readiness and missing-admission refusals, and
   delegated binding to the shared W2-08b helper. It retains tenant, invoice,
   school, raw account, environment, country, currency and original-decision-id
   checks, including current expiry/revocation evaluation and denial audit.
3. `backend/src/financial/financial-mpesa-charge.attack.W2-08a.spec.ts`
   (add/add): kept the original 403-or-409 assertion and also kept W2-08b's
   stronger exact 403/409 status and stale-authority public-code assertions.
   No existing assertion was deleted.
4. `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (content): retained
   HEAD's INV-MONEY-025/027/041/043 clauses and extended INV-MONEY-042's
   enforcement citations with W2-08b. No INV id was renamed.

The parser check returned:

    PASS: 423 unique clause ids, no duplicate clause bodies or normative text; all HEAD/dev ids and HEAD citations preserved; no INV id renamed

## Combination repairs and measured inventories

The first module run returned exit 1, with:

    Test Suites: 3 failed, 566 passed, 569 total
    Tests:       10 failed, 7079 passed, 7089 total

The failures were the registered finance-refusal contract, the FR-013 guard
boundary scan and eight manual-receipt preservation cases. Repairs:

- The empty-effective-role M-Pesa refusal now uses the existing registered
  `financeForbidden` helper, retaining 403 and the original message.
- Extracted the duplicate school-identity-only invoice read into
  `resolveInvoicePromptOrganizationId`. Both admission guards retain their
  tenant/deleted/school predicates, and the financial guard retains its
  deny-on-absent-scope default. No guard scan or enforcement assertion changed.
- The manual-receipt fixture supplies the school relation and existing shared
  headroom read mocks required by W2-09a. Its assertions are unchanged.
- Canonically regenerated `controller-contract-baseline.json` with
  `BP_WRITE_DTO_BASELINES=1` and its existing Jest suite. Response-debt entries
  tightened from 794 to 793: only W2-08a's newly explicit `ApiCreatedResponse`
  entry was retired. No allowance was added.
- Canonically regenerated `scripts/wire-contract-inventory.json` with
  `node scripts/check-wire-contract-roundtrip.mjs --write`. Measured totals
  match dev: 483 fields, 31 mapped fields and 34 mappings; only source-bound
  handler/serializer citations changed. Its floors and debt baseline are unchanged.
- W2-09a already adds the named `AID_HEADROOM_POSTGRES_TEST_FLOOR=32` for
  `w2_09a_aid_headroom.postgres.test.mjs`. That new proof is the legitimate
  additional PostgreSQL floor; this integration did not alter it or any floor.

## Commands, observed exits and decisive output

All final commands below returned exit 0 in this session. The first module
failure above, an initial controller-baseline stale-entry failure, an initial
wire-inventory freshness failure and two initial Prettier errors were repaired
and rerun; they are not passing evidence.

- Backend typecheck, from `backend/`:
  `NODE_OPTIONS=--max-old-space-size=12288 npx tsc --noEmit -p tsconfig.build.json`

      FINAL_BACKEND_TYPECHECK_EXIT=0

- Production compilation, from `backend/`:
  `NODE_OPTIONS=--max-old-space-size=12288 npx nest build`

      NEST_BUILD_EXIT=0

- `node scripts/verify-build-artifact.js && node scripts/verify-build-catalogue.js`, from `backend/`:

      PASS: backend build artifact is complete (7824 source modules, 7824 emitted modules, 28604 local edges)
      BUILD_ARTIFACT_CHECKS_EXIT=0

- Canonical compiled `dist/main` OpenAPI export, with the freshness script's
  fixed public placeholders in an empty `dist/openapi-export.*` working
  directory, `env -i` and `DOTENV_CONFIG_PATH=/dev/null`. The generated file was
  moved to `backend/openapi.json`; the empty temporary directory was removed.

      OPENAPI_PLACEHOLDER_EXPORT_EXIT=0
      OPENAPI_REGENERATION_EXIT=0

- `DOTENV_CONFIG_PATH=/dev/null pnpm --filter backend exec jest --maxWorkers=2 --testTimeout=30000 --testPathPatterns='/(finance|financial|finance-collection|finance-adjustments|mpesa|record-boundaries/finance)/' --testPathIgnorePatterns='\.integration\.spec\.ts$'`

      Test Suites: 569 passed, 569 total
      Tests:       7089 passed, 7089 total
      FINANCE_MODULE_SUITES_EXIT=0

- Six focused integration-repair suites, with `--maxWorkers=2 --testTimeout=30000 --runTestsByPath`:
  `receipt-completion.attack.W2-07a`, `finance-forbidden-code.contract`,
  `finance-adjustments/rows/FR-013`, `prompt-dispatch-admission.W2-08b.http`,
  `FR-005.legacy-prompt-admission`, `financial-mpesa-charge.attack.W2-08a`.

      Test Suites: 6 passed, 6 total
      Tests:       208 passed, 208 total
      COMBINATION_REGRESSION_EXIT=0

- `pnpm --filter backend exec jest --maxWorkers=2 --testTimeout=30000 --runTestsByPath src/settings/settings-mpesa-writer.dec-settings.spec.ts src/common/validation/controller-response-schema-invariant.spec.ts`

      Test Suites: 2 passed, 2 total
      Tests:       8 passed, 8 total
      MPESA_AND_CONTROLLER_CONTRACTS_EXIT=0

- `DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs`

      PASS: backend/openapi.json exactly matches a fresh deterministic export
      OPENAPI_FRESHNESS_EXIT=0

- `node scripts/check-openapi-breaking.mjs`

      PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))

- `node scripts/check-openapi-response-schemas.mjs`

      PASS: 3196 operations / 3146 success responses; 1360 schema omissions (exact baseline sealed)

- `node scripts/shared-ts-projection.mjs --write && node scripts/shared-ts-projection.mjs --check`

      wrote packages/shared/src/api/generated/operations.ts (3196 operations)
      PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json

  The regenerated OpenAPI and TypeScript projection have no additional diff
  against the pre-integration HEAD. This projection covers operations, not DTO
  shapes; it was regenerated by its repository script, not hand-edited.

- `node scripts/check-spec-traceability.mjs`

      spec traceability: 423 clauses, 104 gates, 408 mechanical, 13 PROCESS, 0 UNENFORCED, 421 falsifiable / 0 not, 421 justified
      PASS
      SPEC_TRACEABILITY_EXIT=0

- `node scripts/check-tenancy-invariants.mjs`

      tenancy invariants: 534 findings (TENANCY-001=527, TENANCY-002=7); 207 current / 207 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9250 tenant-scoped calls scanned

  Existing recorded findings remain; this is not a zero-findings claim.

- `node scripts/check-behavioural-proofs.mjs`

      GROUP 3 unexported handler (baseline 36): 36
      PASS
      BEHAVIOURAL_PROOFS_EXIT=0

- `node scripts/check-wire-contract-roundtrip.mjs`

      PASS: wire-contract inventory 483 fields (198 Decimal, 285 Date), 31 mapped, 452 unmapped (baseline 452), 22 known mismatches

- `node scripts/generate-operation-catalogue.mjs --check`

      sha256:a20cfad89285a4d684fdd1cb99ea32d632d7ae87156d84e2e8911059e49b8e53 count=3317 unclassified=67 check
      OPERATION_CATALOGUE_EXIT=0

- `node scripts/check-gate-floors.mjs`

      PASS: all 104 gates parsed and 392 active gate sources scanned (302 JS, 40 Python, 21 shell, 28 workflows, 12 hooks); every tree walk has a non-empty per-root floor

- Changed-TypeScript-only `pnpm exec prettier --check` and
  `pnpm exec eslint --max-warnings=0` over the 18 changed TypeScript paths:

      CHANGED_TYPESCRIPT_STYLE_EXIT=0

- `python3 scripts/code-quality-subgates.py god-files`

      PASS: 8162 source files scanned with four per-tree floors

- `python3 scripts/code-quality-subgates.py unbounded-queries`

      PASS: 8034 backend files, 1668 findMany calls, zero unbounded

- `node --test scripts/shared-ts-projection.test.mjs scripts/check-wire-contract-roundtrip.test.mjs`

      ℹ tests 30
      ℹ pass 30
      ℹ fail 0
      PROJECTION_AND_WIRE_GATE_TESTS_EXIT=0

- `git diff --check`

      DIFF_CHECK_EXIT=0

Post-commit `gitleaks detect --log-opts="origin/dev..HEAD" --redact`, the final
HEAD/log and empty porcelain status are recorded in the final worker report.

## NOT RUN and residual scope

- NOT RUN: full backend suite, coverage and canonical backend verification;
  the task reserves these for the orchestrator and prohibits the full suite.
- NOT RUN: Docker/PostgreSQL migration and race proofs, including W2-09a's
  32-test aid suite; this worker is prohibited from using Docker. No SQL
  runtime or whole-chain replay success is claimed.
- NOT RUN: full local CI mirror, portal/Flutter suites and Dart SDK generation;
  outside the bounded requested backend batch verification. The requested
  shared TypeScript generation did run.
- NOT RUN: fresh production-guard mutation runs; imported branch mutation
  receipts are historical, not executions in this integration session.
- The imported W2-08b evidence records `W2-08b-SWEEP-1`, a separate dormant
  persisted collection-intent admission-snapshot seam. It remains an
  activation-time follow-up, outside the four HTTP prompt routes. No
  zero-findings or activation/readiness claim is made for that seam.
