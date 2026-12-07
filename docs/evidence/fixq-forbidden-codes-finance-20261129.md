# Row a:9 — finance refusal-code salvage

## Scope and requirement trace

Salvage target: the roadmap item "unmerged verified-looking work is score not
yet counted", specifically row a:9, typed finance refusal codes. This is the
finance slice of feature 25 (`BPA-NATIVE-OFFLINE-JOURNEYS`), FR-002 and FR-004,
requirement `BP-ERROR-CONTRACT-001`, acceptance `BP-BLUEPRINT-0389-AC-001`. It
contributes local evidence; it does not discharge the complete
`BP-ERROR-CONTRACT-AC-001` cross-client acceptance row or alter graph/release
state. The finance extension is recorded under `INV-AUTHZ-048` in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.

## Provenance and reconciliation

Read-only source:
`/Users/milto/Projects/BrightPath-runtime/work/w-fixq-forbidden-codes-finance-2-1128`.
Its HEAD was `892edb1842`; the fresh target starts at `f6c382cbaa`.
`git rev-list --count origin/dev..HEAD` in the source and
`git rev-list --count HEAD..FETCH_HEAD` in the target both returned `0`. The
source HEAD is already an ancestor of the target, so no commit needed
cherry-picking. The tracked work was imported with the prescribed binary diff
and three-way apply; all three untracked source/test/evidence files were copied.
No source-clone file was modified.

Recovered:

- `financeForbidden(message)`: HTTP 403, unchanged message, registered
  `OPERATION.NOT_PERMITTED`, no record details.
- The finance and finance-collection call-site sweep: 75 bare constructors in 40
  existing files, including gateway, payment, billing, school-scope, capability
  and separation-of-duty refusals.
- `FEATURE_NOT_ENTITLED` as a legacy alias of the registered 403 entry; its
  existing wire spelling is preserved.
- The source-scanning regression, strengthened to use the TypeScript AST,
  recognize aliases/namespace imports/whitespace, reject misleading code text,
  and require the registry entry's status to be 403.

Finished the shared-refusal gaps in the statement-student scope helper: 403s
from both omitted-school inference and explicit school authorization are wrapped
with the registered refusal while preserving their message. Inference's non-403
failures are rethrown unchanged. Runtime cases exercise the real exception
filter, gateway refusal before gateway reads/writes, and school-scope refusal
before student reads. No existing test assertion was removed or weakened.

The policy-preservation probe normalizes only imports, constructor replacement
and the explicit shared-helper 403 wrappers, then compares current AST
statements with current dev. It returned:

    policy_preservation: 40 existing finance files differ only in refusal construction/imports and the explicitly normalized shared-helper 403 wrappers
    salvaged_bare_refusal_replacements=75

Dev's newer safeguards were retained. The tenancy gate initially rejected source
citations shifted by the smaller imports. Eight triage rows were repointed and
the content pin updated, without changing identities, classifications,
rationale, row count or the debt baseline. The audit probe reported:

    triage_rows=304; identities, classes and reasons unchanged except citation line numbers

Dropped as stale evidence, not as implementation: the source document's
whole-backend counts, historical mutation results, claim that OpenAPI was not
regenerated, and the now-fixed caught-rethrow follow-up. No earlier proof is
being counted as a run on this tree.

## Local verification

Commands run from the repository root unless marked `backend/`. Raw diagnostic
logs and the exact selected Jest path manifest are retained under
`backend/coverage/salvage-finance/` (ignored; not release receipts).

- `backend/`: `node coverage/salvage-finance/run-module-tests.mjs` invokes Jest
  with explicit `--runTestsByPath` and `--maxWorkers=3`, covering finance,
  finance-collection, financial, common errors and common filters. Exit 0:

      Test Suites: 477 passed, 477 total
      Tests:       6339 passed, 6339 total
      touched_module_jest_exit=0

- `node scripts/check-spec-traceability.mjs`, exit 0:

      spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified
      PASS

- `node scripts/check-tenancy-invariants.mjs`, exit 0 after citation repair:

      tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned

- `node scripts/check-tenancy-invariants.mjs --selftest`, exit 0:

      selftest OK: 38 probe and ratchet cases hold

- `python3 scripts/code-quality-subgates.py god-files`, exit 0:

      PASS: 8161 source files scanned with four per-tree floors

- `backend/`:
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  ran in the background with a 900-second command timeout and a log file. The
  final run after the school-inference change exited 0, without diagnostics:

      tsc_final_exit=0

- `backend/`: `bash coverage/salvage-finance/lint-command.sh` runs ESLint over
  every changed backend TypeScript file with `--max-warnings=0`. The final run
  exited 0:

      eslint_exit=0

- `backend/`: `bash coverage/salvage-finance/prettier-command.sh` checks every
  changed backend TypeScript file and this evidence document, after
  `npx prettier --write`. Existing invariant/triage prose keeps its surrounding
  style; the edited checker pin was also range-formatted. Exit 0:

      All matched files use Prettier code style!
      prettier_changed_code_exit=0

## OpenAPI regeneration and compatibility

The controller edits change refusal construction, not routes or DTOs, but the
required offline regeneration was still exercised. Commands (`backend/`):

    NODE_OPTIONS=--max-old-space-size=12288 npx nest build
    NODE_OPTIONS=--max-old-space-size=12288 npx tsc -p tsconfig.build.json
    bash coverage/salvage-finance/export-openapi.sh

All exited 0. The extra emit refreshed the compiled graph after the final
school-inference edit. The export uses the freshness script's public placeholder
environment with inherited application environment cleared, from an isolated
working directory under ignored coverage output so neither dotenv loader reads
the backend's local dotenv file. It invokes the built `dist/main`, copies only
the generated OpenAPI output back, and returned:

    nest_build_exit=0
    tsc_emit_final_exit=0
    swagger_export_exit=0
    openapi_regeneration_identical=true

`node scripts/check-openapi-freshness.mjs`, exit 0, uses its independent
isolated full build and export:

    PASS: backend/openapi.json exactly matches a fresh deterministic export

`node scripts/check-openapi-breaking.mjs`, exit 0:

    PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))

The exception catalogue was not changed. The regenerated schema is
byte-identical, so no changed schema needs a TypeScript or Dart projection
regeneration.

## Mutation proof

Removed only `code: ErrorCode.OPERATION_NOT_PERMITTED` from
`finance-refusal.ts`, ran the unchanged contract regression, then restored the
line. Command (`backend/`):

    npx --no-install jest --runTestsByPath src/finance/finance-forbidden-code.contract.spec.ts --maxWorkers=3 --detectOpenHandles

Expected failing run, exit 1 (`mutation-final-missing-code.log`):

    Test Suites: 1 failed, 1 total
    Tests:       6 failed, 3 passed, 9 total

Restored run, exit 0 (`contract-final-restored.log`):

    Test Suites: 1 passed, 1 total
    Tests:       9 passed, 9 total

The failures cover the source scan, exact helper response, serialized envelope,
real gateway refusal and both shared school-scope refusals. The restored focused
run with open-handle detection exited without an open-handle diagnostic.

## Limits and remaining feature work

- This is not canonical full-backend coverage, graph completion, code
  convergence, release readiness or live-system evidence. The worker task
  prohibits the full backend suite; the canonical runner owns that proof.
- PostgreSQL/Docker integration suites were NOT RUN: they require the separately
  owned database environment. No shared Supabase stack was started or reset.
  Excluded paths are the finance captured-cash, writer-callgraph and
  payout-history PostgreSQL integration suites and finance-collection's ledger
  headroom PostgreSQL integration suite.
- Shared-module refusals outside the local constructor sweep remain outside this
  proof. For example, this change does not globally register the common
  organization-scope helpers' own bare refusals; it wraps the two known shared
  403 paths at the statement-student boundary. This is not a claim that every
  exception surfaced by every finance route is registered.
- Feature 25's generated TypeScript/Dart compatibility, client recovery states,
  native journeys and end-to-end acceptance remain separate feature work.
- No migration, DTO, operation-catalogue or portal change is included. Their
  conditional checks are not applicable; no SDK projection is hand-edited.
