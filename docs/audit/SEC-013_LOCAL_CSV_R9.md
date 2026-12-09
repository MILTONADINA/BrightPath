# SEC-013 R9 — typed local CSV handoff

## Scope and authority

The task's CTO decision distinguishes typed local cells from imported server
artifacts. This round completes the interrupted local edits for
`DatabaseBrowser.handleExportCsv` and `CustomReportBuilder.exportPreview`, plus
the explicitly authorized `Object.assign` download spelling. Stored-payee
hashing, the scoped migration boundary and server-artifact implementation are
unchanged in the retained diff. This is bounded local verification, not code
convergence, canonical backend coverage, release approval or live activation.

`INV-SEC-126` now explicitly requires local type preservation and names its
falsifiers. Numbers stay numbers until the sole export owner invokes `buildCsv`;
string `"-3"` remains formula-leading text and receives the apostrophe. Dates
retain `String(date)` and null/undefined/empty strings produce empty cells. The
local handlers retain their LF record format. No artifact numeric inference or
byte-equality exemption was added.

## Test-first reproduction and preservation

The interrupted checkout already contained the handler and spelling regressions.
They were read and preserved. With those tests present, the two handlers were
temporarily put back through `buildCsv` text and the Object.assign predicate was
removed. These commands reproduced the verifier's failures in this session:

- `pnpm --filter @brightpath/portal exec vitest run src/tests/security/portal-csv-sweep.test.ts --testNamePattern='downloads typed negative numbers' --no-coverage --maxWorkers=2 --reporter=verbose`:
  `Error: CSV artifact representation changed`, both handlers; marker
  `RED_TYPED_HANDLERS exit_code=1`.
- `node --test --test-name-pattern='Object.assign' scripts/check-portal-csv-encoding.test.mjs`:
  `ℹ fail 5`; marker `RED_OBJECT_ASSIGN exit_code=1`.

The fix passes typed rows directly to `downloadCsv`, removing only the redundant
local serialization. Object.assign property, quoted-property and shorthand
sources are refused. A scoped canary checks the exact download property finding,
not any incidental native capability in the fixture. A behavioral canary
executes that spelling against an anchor double and asserts the bytes and
filename it can deliver before asserting detector rejection.

Additional boundary tests exercise a real download call, numeric/string
separation, date/empty cells, refusal of server `amount\n-3`, and byte-exact
safe server output containing BOM, CRLF, quotes and empty cells. A first
byte-array comparison failed despite identical displayed bytes; comparing arrays
of byte values instead preserves exact equality across the jsdom/Node realms. No
existing assertion was replaced or removed.

Restored focused run:

- `pnpm --filter @brightpath/portal exec vitest run src/tests/security/portal-csv-sweep.test.ts src/tests/security/portal-export-boundary.test.ts --no-coverage --maxWorkers=2 --reporter=dot`:
  `Tests  108 passed (108)`; `GREEN_TYPED_AND_ARTIFACTS exit_code=0`.
- `node --test --test-name-pattern='Object.assign' scripts/check-portal-csv-encoding.test.mjs`:
  `ℹ pass 5`; `GREEN_OBJECT_ASSIGN exit_code=0`.

## Mutation matrix

Each entry below is an expected assertion failure, not a passing test. Temporary
mutations were restored; `ACCEPTED_IMPLEMENTATIONS_RESTORED exit_code=0` was
printed after
`git diff --exit-code -- apps/portal/src/lib/exports/portal-export.ts apps/portal/src/lib/csv/serializeCsv.ts scripts/check-portal-csv-encoding.mjs`.
No backend production mutation was made.

| Mutation                                         | Test selection                                                      | Expected-red session output                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Both local handlers stringify cells              | sweep: `downloads typed negative numbers`                           | `MUTATION_STRINGIFIED_HANDLERS exit_code=1`; both handlers fail exact CSV equality |
| Object.assign predicate removed                  | Node: `module boundary refuses verifier escape Object.assign`       | `MUTATION_OBJECT_ASSIGN_REMOVED exit_code=1`; `ℹ fail 3`                           |
| Native sink findings discarded                   | Node: `^module boundary refuses verifier escape`                    | `MUTATION_BOUNDARY_REMOVED exit_code=1`; `ℹ fail 24`                               |
| Owner provenance accepts arbitrary values        | Node: `^CSV owner payload`                                          | `MUTATION_PRODUCER_PROVENANCE_REMOVED exit_code=1`; `ℹ fail 7`                     |
| Encoder authority granted by spelling            | Node: `^rejects hostile .*shadow`                                   | `MUTATION_BINDING_BY_NAME exit_code=1`; `ℹ fail 5`                                 |
| Canonical encoder exempted from native sink scan | Node: `canonical encoder is not an exemption`                       | `MUTATION_ENCODER_EXEMPTION exit_code=1`; `ℹ fail 1`                               |
| Artifact mismatch returns rewritten text         | boundary: `does not infer numeric types\|changed content-addressed` | `MUTATION_BYTE_EQUALITY_REMOVED exit_code=1`; two rejection assertions fail        |
| Imported UTF-8 decoder made nonfatal             | boundary: `malformed UTF-8`                                         | `MUTATION_UTF8_NONFATAL exit_code=1`; rejection assertion fails                    |
| Final format/provenance checks removed           | boundary: `cannot route JSON or spreadsheet`                        | `MUTATION_FORMAT_CHECKS_REMOVED exit_code=1`; JSON-to-CSV refusal fails            |

Node selections use
`node --test --test-name-pattern='<selection>' scripts/check-portal-csv-encoding.test.mjs`.
Portal selections use
`pnpm --filter @brightpath/portal exec vitest run <file> --testNamePattern='<selection>' --no-coverage --maxWorkers=2 --reporter=dot`.
The boundary file is `src/tests/security/portal-export-boundary.test.ts`; the
sweep file is `src/tests/security/portal-csv-sweep.test.ts`. The
boundary/provenance/binding mutations were installed together but exercised by
separate selections at their independent detector entry points. Artifact and
UTF-8 mutations likewise used separate selections. Restored complete runs, not
filtered mutation runs with unselected cases, own the final pass evidence.

## Same-shape sweep and remaining sites

The two generic platform-row handlers are corrected here. The sweep searched all
portal source for `buildCsv`, `serializeCsvRows`, `serializeCsvTemplate`,
`downloadCsv` and `createCsvBlob` handoffs and read the resulting export paths.
The following pre-serialized local handoffs remain outside this bounded fix;
this is a follow-up inventory, not a claim that each accepts negative numbers or
has a reproduced defect. In particular, the stock-out quantity path constructs a
negative number, so it warrants the same typed-handoff regression. Do not infer
numeric types from these paths' CSV text to remediate them.

- `apps/portal/src/components/attendance/AttendanceReports.tsx:75`
- `apps/portal/src/components/settings/AuditLogViewer.tsx:55`
- `apps/portal/src/components/finance/PaymentHistoryView.tsx:89`
- `apps/portal/src/components/shared/ImportDialog.tsx:60`
- `apps/portal/src/components/csv/CSVImportWizard.tsx:219`
- `apps/portal/src/components/onboarding/steps/imports/CourseUnitsImport.tsx:68`
- `apps/portal/src/components/onboarding/steps/imports/hooks/useStudentImportTemplates.ts:93,116`
- `apps/portal/src/components/onboarding/steps/imports/hooks/useCourseTemplates.ts:81,104`
- `apps/portal/src/components/onboarding/steps/imports/hooks/useClassesImport.ts:74`
- `apps/portal/src/components/onboarding/steps/DataImportStep.tsx:60`
- `apps/portal/src/components/import/bulk-import/useImportWizard/useImportWizard.ts:189`
- `apps/portal/src/components/import/bulk-import/useImportWizard/helpers.ts:60`
- `apps/portal/src/hooks/useFinanceExport/useFinanceExport.ts:203`
- `apps/portal/src/hooks/useBillingExport.ts:54,76,98,124`
- `apps/portal/src/lib/analytics/exportReports.ts:77,86,101`
- `apps/portal/src/lib/tenant-isolation/audit-snapshot-export.ts:56`
- `apps/portal/src/lib/timetable-csv.ts:88`
- `apps/portal/src/lib/import/idempotency.ts:80,93`
- `apps/portal/src/pages/platform/SecurityAuditLog.tsx:78`
- `apps/portal/src/pages/support/bursar/Dashboard.tsx:81`
- `apps/portal/src/pages/support/stores/storesReports.ts:71,88,120`

Fixed templates and string-only projections do not themselves demonstrate a
negative-number regression. The server-artifact call paths in
`lib/cohort-exports/download.ts:72` and
`pages/staff/payroll/components/PayrollDocumentsPanel.tsx:74` intentionally keep
strict artifact validation; they are not local typed-row migration candidates.

## Decisions taken and verification limits

- Kept existing `INV-SEC-126` rather than allocating a duplicate clause.
  Expanded its acceptance/falsification language without changing its artifact
  rule.
- Registered the existing export-boundary suite in the bounded SEC-013 wrapper;
  existing CI registration and all floors remain untouched.
- Retained the interrupted change's finite 600-second guard-subprocess budget.
  It changes no detection assertion or corpus. The verifier's earlier timeout
  cause is not inferred from that budget change.
- Formatted changed handler ranges to avoid unrelated whole-page reformatting;
  formatted changed tests and MJS files with the repository Prettier config.
- No new test file, API/DTO change, migration, baseline change or dependency
  installation is part of this fix.
- Full backend, portal and Flutter suites: NOT RUN (orchestrator).
- Canonical backend coverage, Docker/PostgreSQL journeys and live-system
  verification: NOT RUN; no claim of those is made.

## Final restored receipts

All commands below completed in this worker session; none is inherited from the
interrupted run. Exit zero is required for every passing claim.

| Check                                                                         | Command                                                                                                                                                                                                                                                                                     | Session output                                                                                             |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Bounded restored CSV battery, including guard wrapper                         | `bash scripts/verify-sec013-portal-csv.sh`                                                                                                                                                                                                                                                  | `ℹ pass 85`; `Tests  497 passed (497)`; `SEC013_RESTORED_WRAPPER exit_code=0`                              |
| Portal typecheck                                                              | `pnpm --filter @brightpath/portal typecheck`                                                                                                                                                                                                                                                | `portal typecheck: 0 errors (baseline 0, syntax-class 0)`; `PORTAL_TYPECHECK exit_code=0`                  |
| Production build without repository dotenv admission                          | `node scripts/verify-portal-production-build-no-env.mjs`                                                                                                                                                                                                                                    | `SEC013_PORTAL_PRODUCTION_BUILD_EXIT=0`; `PORTAL_PRODUCTION_BUILD_NO_ENV exit_code=0`                      |
| OpenAPI freshness                                                             | `node scripts/check-openapi-freshness.mjs`                                                                                                                                                                                                                                                  | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `OPENAPI_FRESHNESS exit_code=0` |
| OpenAPI compatibility                                                         | `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                                                                   | `OPENAPI_BREAKING exit_code=0`                                                                             |
| OpenAPI response schemas                                                      | `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                                                                           | `OPENAPI_RESPONSE_SCHEMAS exit_code=0`                                                                     |
| Spec traceability, tenancy, behavioral proofs, maintenance and portal vacuity | `node scripts/check-spec-traceability.mjs && node scripts/check-tenancy-invariants.mjs && node scripts/check-behavioural-proofs.mjs && node scripts/check-ratchet-maintenance-policy.mjs && sh scripts/portal-vacuous-test-ratchet.sh`                                                      | `SELF_CHECK_GOVERNANCE exit_code=0`                                                                        |
| Changed portal files, zero-warning ESLint                                     | `pnpm --filter @brightpath/portal exec eslint src/pages/platform/DatabaseBrowser.tsx src/pages/platform/CustomReportBuilder.tsx src/tests/security/portal-csv-sweep.test.ts src/tests/security/portal-csv-guard.test.ts src/tests/security/portal-export-boundary.test.ts --max-warnings=0` | `PORTAL_CHANGED_ESLINT exit_code=0`                                                                        |
| Changed MJS files, ESLint recommended rules and Node globals                  | Portal-installed ESLint API over the two changed MJS files                                                                                                                                                                                                                                  | `SCRIPTS_CHANGED_ESLINT files=2 errors_or_warnings=0 exit_code=0`                                          |
| Shell wrapper syntax                                                          | `bash -n scripts/verify-sec013-portal-csv.sh`                                                                                                                                                                                                                                               | `SHELL_SYNTAX exit_code=0`                                                                                 |

The requested self-check ran. Git additions in `origin/dev...HEAD` and the
working diff produced `SELF_CHECK_FORBIDDEN_TOKENS added_lines=0 exit_code=0`.
The five changed portal source/test files each remain below 300 physical lines
(`SELF_CHECK_PORTAL_CAPS exit_code=0`); only allowed paths are changed
(`SELF_CHECK_ALLOWED_PATHS files=10 violations=0 exit_code=0`). There is no new
test file to register, no DTO/controller regeneration obligation, and the
same-shape follow-ups are explicitly listed above. Markdown uses Prettier and
the shell wrapper uses its syntax checker, not a vacuous ignored-file ESLint
claim. The restored test battery emits MUI/jsdom warnings; zero-warning is
claimed for the changed-file lint checks, not for the entire test transcript.

The initial Semgrep attempt completed with
`Semgrep scan errors: 42 (baseline 0)` and `SEMGREP_RATCHET exit_code=1`. These
were reported as `Timeout`, not accepted findings or a passing comparison. An
unchanged-rules/baselines retry supplies explicit `--jobs=2 --timeout=60`
through a shell function, retains the script's zero scan-error gate and scans
the same derived roots. No underlying cause of the verifier's earlier timeouts
is asserted.

The retry completed with `Semgrep scan errors: 0 (baseline 0)`,
`semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)` and
`SEMGREP_RATCHET_RETRY exit_code=0`. Exact command:

```sh
bash -c 'semgrep() { command /opt/homebrew/bin/semgrep "$@" --jobs=2 --timeout=60; }; export -f semgrep; SEMGREP_REQUIRED=1 bash scripts/semgrep-invariants-ratchet.sh; rc=$?; printf "SEMGREP_RATCHET_RETRY exit_code=%s\n" "$rc"; exit "$rc"'
```
