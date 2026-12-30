# Salvaged fixq backend query validation (a:46b)

This report supersedes the idle clone's unverified working-tree report.
Historical run results from that clone are not current-tree evidence.

Scope note (2026-12-07): the original narrative and "Current-session
verification" table below are historical round-one evidence. The dated round-two
dispositions supplement them; they do not rerun or replace those historical
results.

## Provenance and reconciliation

Source: `w-fixq-backend-a-c-1128`, `feature/batch38-gates-20261129`. Target:
`salvage/fixq-backend-a-c-20261206`, based on dev `f6c382cbaa`.

`git cherry origin/dev FETCH_HEAD` marked both source commits patch-equivalent:

- `f9a7081ea6ca2f58869e524e7159f39128964202`: finance correction completeness.
- `89164b4089bf82eac3178b82d0a5ece681660d24`: exit-fence migration-backed count
  proof.

Neither commit was replayed. The tracked uncommitted export-controller and
scanner diff was applied with `git apply --3way`. The unrelated grades fixture
diff was excluded: it substituted bottom-type casts for unsafe fixture casts,
which is not an acceptable type repair and is outside the query-validation task.
The untracked DTO, regression spec and this evidence document were recovered
through file tools. No source clone files were modified.

## Outcome, requirements and scope

Roadmap item: salvage unmerged verified-looking work onto current dev; fixq row
`a:46b` (strict legacy-export purpose and recipient query binding).

- `INV-CONTRACT-009`: published query keys must bind to the validated whole
  query; unknown keys must be rejected.
- Feature 53 `FR-001` through `FR-004`, requirement `BP-BLUEPRINT-0387-001`,
  criterion `BP-BLUEPRINT-0387-AC-001`: request DTO binding, shared strict
  validation, bounded input and caller-authority-field rejection. This is a
  bounded query contribution, not complete proof of that criterion's response
  requirements.
- Feature 52 `FR-004`, requirement `BP-EXPORT-001`: purpose and recipient
  binding remain prerequisites to export authority; DTO syntax grants no
  authority.

`LegacyExportQueryDto` is bound to both JSON handlers and the student-file
handler. Its purpose syntax and recipient UUID validation match the existing
`ExportLifecycleGuard`. Regression tests use actual controller parameter
metadata and the production `BrightPathValidationPipe`: valid bounds survive;
missing, malformed, over-limit, array, object, null and authority inputs fail.

The scanner now ratchets `UNBOUND` along with `REJECTED` and `UNVALIDATED`, with
a hostile fixture proving an advertised query without a binding contributes
debt. All existing scanner floors, baseline values and fail-closed helpers
remain.

## Boundaries and remaining work

The lifecycle, capability, entitlement, tenant/school predicates, audit
refusals, column allowlists and release containment are unchanged. Nest guards
run before pipes: a malformed request can still be refused and audited by the
lifecycle guard before the DTO's 400 path. A pipe-only regression is not an
end-to-end production export-success claim.

Feature 52 explicitly requires replacing the synchronous legacy routes rather
than wrapping them when a future profile admits exports. This salvage does not
claim a frozen snapshot, durable issuance, retrieval reauthorization or release
activation. The legacy grades handler still uses named `studentId`/`termId`
bindings and is classified `KEYED` by the existing scanner; moving it to a whole
query DTO is outside the three unbound-handler repairs recovered here.

Round-two disposition (2026-12-07): commit `7c0ff8d2ee` replaced those named
grades-query bindings with a whole-query `LegacyGradesExportQueryDto` at
`backend/src/export/export-grades.controller.ts`. It inherits the required
purpose/recipient validation and validates the optional student/term UUID
filters. The independent verifier accepted that backend repair. The paragraph
above describes the round-one boundary, not outstanding grades-query work.

No migration, operation identifier, portal source or release-profile change is
included. Database/Docker-dependent verification and the full canonical backend
suite are not run in this bounded worker; the orchestrator owns that suite.

The TypeScript operation projection was regenerated using
`node scripts/shared-ts-projection.mjs --write` and checked; it has no diff.
That generator explicitly does not project request/response DTO types (its
header records that follow-up). Dart regeneration is not claimed: its canonical
scripts perform dependency installation and forbidden recursive shell cleanup,
so that client-contract work remains for an authorized generation lane.

Round-two disposition (2026-12-07): the independent verifier could not establish
Dart byte freshness. Its first check failed with
`Directory.createTemp called with an empty path`; the explicit-TMPDIR retry
exited 1 after normalization, before the surface comparison. Its argument probe
reported `Argument list too long: 'dart'`. This authorized generation round
repairs `tool/regenerate_contract_apis.sh` to format the generated `lib/`
directory instead of expanding every filename into one invocation. The pinned
SDK, explicit checkout-local TMPDIR, and current check-mode result are recorded
in the round-two verification section below; the historical deferral above is
not a present claim that regeneration is prohibited.

Prettier rejects the canonical generated `backend/openapi.json`; the same check
also rejects the unchanged HEAD version. `app-setup.ts` writes canonical JSON
without a terminating newline. The generator output was preserved, not
hand-edited or reformatted; the editable changed files pass Prettier. Resolving
that pre-existing generator/formatter discrepancy is outside this salvage.

## Current-session verification

Passing focused Jest is diagnostic, not canonical backend closure. Commands are
relative to the repository root unless the backend directory is named. All Jest
runs used `NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules` and
`--maxWorkers=3`; no whole-backend run was made.

| Check / command                                                                                                                                          | Exit | Output line                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend: `npx jest --runTestsByPath src/export/*.spec.ts src/export/dto/*.spec.ts --maxWorkers=3 --silent`                                               | 0    | `Test Suites: 47 passed, 47 total`; `Tests:       530 passed, 530 total`                                                                                                                                       |
| Backend: `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (background log; timeout 1200 s)                               | 0    | `typecheck exit=0`                                                                                                                                                                                             |
| Backend: `NODE_OPTIONS=--max-old-space-size=12288 npx nest build` (background log; timeout 1200 s)                                                       | 0    | `nest build exit=0`                                                                                                                                                                                            |
| Canonical compiled entry, isolated cwd, cleared environment and fixed public export placeholders                                                         | 0    | `isolated offline openapi export exit=0`                                                                                                                                                                       |
| `TMPDIR="$PWD/docs/evidence/salvage-fixq-backend-a-c-20261206" node scripts/check-openapi-freshness.mjs` with temporary CommonJS scratch-parent metadata | 0    | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                | 0    | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/shared-ts-projection.mjs --write`                                                                                                          | 0    | `wrote packages/shared/src/api/generated/operations.ts (3196 operations)`                                                                                                                                      |
| `node scripts/shared-ts-projection.mjs --check`                                                                                                          | 0    | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`                                                                                                                           |
| `node scripts/check-spec-traceability.mjs`                                                                                                               | 0    | `PASS`                                                                                                                                                                                                         |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                              | 0    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/scan-query-contract-drift.mjs --selftest`                                                                                                  | 0    | `selftest OK — the detector fires on planted defects and stays silent on correct code`                                                                                                                         |
| `node scripts/scan-query-contract-drift.mjs`                                                                                                             | 0    | `OK: 0 advertised-but-rejected query keys (baseline 0)`                                                                                                                                                        |
| Backend ESLint on both changed controllers, the DTO and three specs, `--max-warnings=0`                                                                  | 0    | `backend changed-file eslint exit=0`                                                                                                                                                                           |
| Root: backend ESLint executable, no config lookup, JavaScript correctness rules, `--max-warnings=0`, on the scanner                                      | 0    | `scanner eslint checked-source exit=0`                                                                                                                                                                         |
| `npx prettier --check` on the eight editable changed files                                                                                               | 0    | `All matched files use Prettier code style!`                                                                                                                                                                   |
| `npx prettier --check` including generated `backend/openapi.json`                                                                                        | 1    | `[warn] Code style issues found in the above file. Run Prettier with --write to fix.`                                                                                                                          |
| `git show HEAD:backend/openapi.json` piped to Prettier stdin check                                                                                       | 1    | `baseline generated openapi prettier exit=1`                                                                                                                                                                   |

The first export attempt refused the backend cwd before loading configuration:
`REFUSED: backend/.env exists; export requires an isolated cwd`. No dotenv file
was read; the isolated-cwd export then succeeded. An early foreground scanner
attempt exceeded the tool's 300 s cell limit; the background rerun completed
with exit 0. An initial scanner ESLint invocation from backend ignored the
outside-base-path target; the root invocation actually checked it with zero
warnings.

The first freshness run used an in-repository scratch directory to honor the
worker's write scope, and exited 1 with
`ReferenceError: exports is not defined in ES module scope`: the root package's
ES-module setting was inherited by the generated CommonJS JavaScript. A
temporary `{"private":true,"type":"commonjs"}` scratch-parent package boundary
fixed the environment without changing the gate. Its rerun printed the exact
freshness PASS above and `isolated commonjs openapi freshness exit=0`. The
temporary package marker was then deleted; no scratch source is committed.

## Mutation proof

Temporarily widened the purpose decorator from
`@Matches(/^[a-z][a-z0-9_.-]{1,63}$/)` to `@Matches(/.*/)` and ran, from
backend:

`npx jest --runTestsByPath src/export/export-query-validation.spec.ts --maxWorkers=3 --silent`

Expected exit 1: `purpose syntax mutation jest exit=1`;
`Tests:       3 failed, 3 total`. Each route incorrectly accepted
`{"purpose":"../invalid","recipient_id":"11111111-1111-4111-8111-111111111111"}`.

Restored the exact decorator and reran the query spec plus both controller
specs: exit 0, `restored query and controller jest exit=0`,
`Test Suites: 3 passed, 3 total`, `Tests:       66 passed, 66 total`. The
complete export-module run was then repeated on the restored source:
`Test Suites: 47 passed, 47 total`, `Tests:       530 passed, 530 total`.

Direct-call fixture updates in the two existing controller specs only add a
well-formed query argument; a normalized before/after comparison confirmed no
other semantic edits. No existing assertion was changed or removed.

## Round-two verifier follow-up (2026-12-07)

Scope: `INV-CONTRACT-002` formatter reachability/byte freshness, the scanner's
unused import, and the dated historical-evidence dispositions above. This round
does not change the accepted backend query-validation repair or claim canonical
backend-suite closure or release readiness.

Before changing the formatter command, the refined fixture in
`packages/dart-sdk/tool/regenerate_contract_apis.test.mjs` reproduced exit 1,
`formatter pre-fix regression exit=1`, with `Argument list too long` from the
oversized invocation. Its second case passed and compares real Dart directory
formatting against individual-file formatting byte for byte. With the directory
repair, both regressions passed: `formatter fixed regression exit=0`. Together
with the unchanged contract-surface tests, the recorded run exited 0 with
`pass 15` and `fail 0`.

Formatter mutation: temporarily restored the original filename-array expansion
and reran the new regression file. The oversized case failed again with
`Argument list too long`, `formatter argv mutation exit=1`; the individual-file
byte-equivalence case still passed. Restoring directory formatting and rerunning
both test files produced
`formatter restored regression and surface tests exit=0`, `pass 15`, `fail 0`.

The repaired initial check reached byte comparison rather than stopping after
normalization, and exited 1 with
`FAIL: committed legacy Dart SDK runtime surface is stale:` and `stale (5343):`.
The CTO-authorized freshness disposition is regeneration with the canonical
`--write` mode, not hand-editing generated Dart files.

That regeneration and the subsequent fresh check both completed with exit 0:
`legacy Dart regeneration write exit=0`, then `legacy Dart final check exit=0`.
Both commands invoked `bash packages/dart-sdk/tool/regenerate_contract_apis.sh`
with their respective `--write` / `--check` modes, the pinned
`PATH="/Users/milto/development/flutter-3.44.2/bin:$PATH"` (Dart 3.12.2),
`TMPDIR="$PWD/docs/evidence/.salv-export-dto-r2-tmp"`, and
`FLUTTER_SUPPRESS_ANALYTICS=true`. No snapshot-cache recovery was needed. The
final check printed:
`PASS: legacy Dart SDK runtime surface has 192 APIs, 5191 models, and 5394 generated sources for 3196 OpenAPI operations`.

The canonical writer changed 5343 tracked generated Dart sources. The complete
generated diff was inspected with a string/comment-preserving token comparison
that ignores layout and commas:
`GENERATED_DIFF_REVIEW files=5343 layout_and_comma_only=5343 other=0`, exit 0.
Those generated bytes were not hand-edited. After regeneration the two test
files again passed with `regenerated Dart regression and surface tests exit=0`,
`pass 15`, `fail 0`. This establishes legacy Dart byte freshness for this
checkout; the unchanged mobile SDK is not a newly verified mobile surface.

The scanner lint reproduction exited 1 with
`70:37  error  'writeFileSync' is defined but never used  no-unused-vars`.
Removing only that import passed. Temporarily reintroducing it reproduced
`scanner unused-import mutation exit=1`; restoring the repair produced
`restored changed-file eslint exit=0`. The latter command checks both changed
JavaScript files with `no-unused-vars`, `no-undef`, `no-unreachable`, explicit
Node globals and `--max-warnings=0`, after
`npx --prefix backend prettier --write` on those files.

Additional checks executed in this round (all exit 0):

- `node scripts/check-spec-traceability.mjs`: `PASS`.
- `node scripts/check-tenancy-invariants.mjs`:
  `210 current / 210 recorded identities`, unchanged debt catalogue.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`.
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`. Its
  explicit checkout-local TMPDIR has a temporary CommonJS package boundary, as
  in round one.
- Backend
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`,
  background log: `backend typecheck exit=0`.
- `node scripts/scan-query-contract-drift.mjs --selftest` and the normal gate:
  `query scanner selftest exit=0`, `query scanner gate exit=0`; the latter
  reports `unbound=0 REJECTED=0 UNVALIDATED=0` and
  `OK: 0 advertised-but-rejected query keys (baseline 0)`.
