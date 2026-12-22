# Boarding / people take-row receipt — 2026-12-22

## Scope and result

verdict: DONE (Q7 triage disposition only; not feature completion or release admission)

Decision input: external decision page `boarding-people-20261222.md`, Q7 lines 57–62. The only take row is Q7, unlocking J172 triage only. The audit job J172 has `requirement_rows: []`; no requirement binding is invented. Feature 43 O-43-1 (`features/feature-43-work-and-leave.md:357`) supplies the existing constraint: manual entry plus human-approved timesheets; optional capture remains unadmitted without independently accepted evidence. An empty table is not authority to create an enabling producer.

rows_built:
- Q7 / J172: preserve the existing no-row-means-off behavior and add regression coverage; no production enabling lifecycle built.

Existing pattern retained verbatim:
- `backend/src/staff/work-leave/work-leave-capture.helper.ts:34` documents no-row-means-off and no enabling operation.
- `backend/src/staff/work-leave/work-leave-capture.helper.ts:79` refuses capture with `WORK_LEAVE.CAPTURE.NOT_ADMITTED`.
- `backend/src/staff/work-leave/work-leave-capture.helper.ts:304` projects missing optional settings as `enabled: false`; manual remains on.

Files:
- `backend/src/staff/work-leave/Q7.capture-default-off.spec.ts` (new tests).
- This evidence file.

No production source, controller, DTO, Prisma schema, migration, generated file, release catalogue, pin, baseline or invariant was changed. The temporary mutation to the existing read predicate was restored before validation. No new route or public refusal code is introduced.

## Behavioral proof

New test file: `backend/src/staff/work-leave/Q7.capture-default-off.spec.ts`.

Four parameterized tests exercise QR, CARD, LOCATION and BIOMETRIC with a capability grant but no admission row. Each asserts the stable domain refusal code, exact tenant/school/channel lookup, payload-free fail-closed refusal audit, no replay lookup, no device/card lookup, no transaction and no model writes. A fifth test asserts the complete empty-store projection, including all four optional channels explicitly off, manual on, assessment/alternative explanation and no provisioning writes.

Break-and-restore proof (Q7):
1. Temporarily replace `!!row && captureAdmission(channel, row).ok` with `!row || captureAdmission(channel, row).ok` in the existing read projection, making missing optional settings appear enabled.
2. Command: `nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/staff/work-leave/Q7.capture-default-off.spec.ts --maxWorkers=3 --coverage=false`.
3. Expected failing output: `Tests:       1 failed, 4 passed, 5 total`. The failure is the exact empty-store projection: all four optional `enabled` values become true.
4. Restore the original predicate. The subsequent changed-tree staff run below includes the new file and passes. The mutation is not part of the commit.

## Validation receipts

Dependency prerequisite, repository root:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Output: `Already up to date` and `Done in 1m 1.5s`.

Memory guard ran before each heavy command:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`.
All completed guards returned OK; no Docker, stack, provider, port-8080 process or whole-backend suite was used.

Coverage comparison uses one identical selector covering staff specs AND repo-contract tests, excluding database integration specs. The base tracked staff tree was proven identical to b2ccc8539c with `git diff --exit-code b2ccc8539c -- backend/src/staff`; the new untracked spec was temporarily moved to scratch for the base measurement and restored by EXIT trap. No tracked base source was rewritten.

Both commands run from backend/ (only coverageDirectory differs):

    nice -n 10 pnpm exec jest 'src/staff/' --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory='<scratch>/base-or-changed' --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='staff/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Actual scratch output: `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/module-q7.Mol8Ra/{base,changed}/coverage-final.json`.

Base output:
- `Statements   : 98.73% ( 8213/8318 )`
- `Branches     : 87.57% ( 3749/4281 )`
- `Functions    : 99.42% ( 1202/1209 )`
- `Lines        : 99.16% ( 7619/7683 )`
- `Test Suites: 259 passed, 259 total`
- `Tests:       1918 passed, 1918 total`
- Last command line: `BASE_COVERAGE_REPORT_COMPLETE`.

Changed output (restored passing proof):
- `Statements   : 98.73% ( 8213/8318 )`
- `Branches     : 87.57% ( 3749/4281 )`
- `Functions    : 99.42% ( 1202/1209 )`
- `Lines        : 99.16% ( 7619/7683 )`
- `Test Suites: 260 passed, 260 total`
- `Tests:       1923 passed, 1923 total`
- Last command line: `CHANGED_COVERAGE_REPORT_COMPLETE`.

Programmatic coverage-final.json comparison:
`STAFF_STATEMENTS_BASE=8213/8318 CHANGED=8213/8318 COVERAGE_NOT_LOWER=true`.
Production diff check:
`CHANGED_PRODUCTION_LINES=0 UNCOVERED_CHANGED_PRODUCTION_LINES=0`.
No changed production line needs a database integration exception. Module statement coverage is unchanged, not a claim that the whole-backend 99/99/99/81 gate passed.

Focused type compilation (not whole-project): scratch config extends backend tsconfig, selects only the new test and existing `backend/src/types/express.d.ts`, with incremental=false and noEmit=true. Transitive imports compile normally; no diagnostics are suppressed.
Command from backend/:
`NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm exec tsc --noEmit --incremental false --project /Users/milton/.hermes/cache/scratch/module-q7-focused-tsconfig.json`
Last line: `Q7_FOCUSED_TYPECHECK_PASS` (printed only after exit 0).

Lint, backend/:
`pnpm exec eslint src/staff/work-leave/Q7.capture-default-off.spec.ts --max-warnings=0`
Last line: `Q7_ESLINT_PASS` (printed only after exit 0).

Mount-scope gate, repository root:
`node scripts/check-backend-jest-mount-scope.mjs`
Output: `PASS: 7072 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

Registration gate, repository root:
`node --test scripts/script-tests-registered.test.mjs`
Output: `ℹ pass 15`, `ℹ fail 0`; last line: `ℹ duration_ms 148.550625`.

## rows_not_built — visibly not available, decisions outstanding

These are the decision page's non-take rows, not silently completed jobs. No new API path, issuer, producer or placeholder success was created for them. Adding routes merely to return new refusals would itself establish the public contracts that the page withholds. Existing release admission is not expanded; this receipt does not claim an HTTP verification of every existing boarding/transport/staff route.

- Q1 (owner), J088/J104: NOT AVAILABLE — tertiary accommodation requirements, inventory/producer mapping and financial obligation scope need acceptance. No hostel allocation or mess billing producer built.
- Q2 (bring), J090: NOT AVAILABLE — lawful dietary fields, purpose/audience/consent and any legacy clinical-row disposition need review. No medical-record projection or clinical producer built.
- Q3 (bring), J122/J123: NOT AVAILABLE — separate placement/welfare issuer and revoker contracts, school nomination evidence and provenance need acceptance. No assignment grants or automatic administrator approval power created.
- Q4 (owner), J102: NOT AVAILABLE — verified recipient/custody/consent matrix and audited grant/revoke contract need owner/counsel acceptance. No transport handover authority issuer built.
- Q5 (bring), J098/J099: NOT AVAILABLE — approved award definitions, consent/audience, certificate type/issuer requirements and retained-row mappings need acceptance. Students is also outside this lane.
- Q6 (bring), J164: NOT AVAILABLE — effective employment/academic assignment target, producer and overlap/exit contracts need reconciliation. No HR assignment writer built.
- Q8 (bring), J081/J082: NOT AVAILABLE — learner selection requirements and current/effective/future/restoration transition ordering and authorized minimal audience need contract review. No unmatched endpoint invented or redirected; student work remains outside this lane.

## catalogue_entries_needed

None for this change: there is no new operation, enabling writer, DTO or route. Future capture enablement and all outstanding producers/reads above require their separately accepted contracts and owner-managed typed catalogue bindings plus profile/evidence admission before release use. This test-only receipt does not authorize them or nominate operation identifiers.

## follow_ups

Owner/contract lanes retain Q1–Q6/Q8 and any future capture-enabling lifecycle. No out-of-lane edit is required by this test-only change. Canonical whole-backend and release checks belong to the orchestrator; no production/release-readiness claim is made here.

## LESSONS

- Anchored selector matched zero tests | use `src/staff/` consistently on both measurements | command selector was incorrectly anchored to a relative path even though Jest matches absolute paths | no `--passWithNoTests`; retain selected-suite counts | original output `No tests found, exiting with code 1`; corrected base 259 suites and changed 260 suites.
- Shell variable did not carry across terminal calls | set and validate the scratch path in every command; use `set -e` and EXIT restoration | earlier command assumed exported BP_Q7_PROOF survived a tool call | directory precondition fails before moves/coverage; JSON coverage comparison requires both real report files | failed attempt emitted `ERROR: Error: ENOENT: no such file or directory, mkdir '/base'`; valid reruns emitted BASE_COVERAGE_REPORT_COMPLETE and CHANGED_COVERAGE_REPORT_COMPLETE. The incomplete-report run's 260 passing suites is not used as a coverage receipt.
- Concurrent calls observed another command's cwd | pass explicit absolute workdir on every subsequent command | shared terminal cwd changed to backend/ during parallel work | correct package lint and root gate locations; nonzero missing-path failure retained | initial `cd: backend: No such file or directory` and MODULE_NOT_FOUND; corrected commands produced Q7_ESLINT_PASS and mount-scope PASS.
- Focused tsc initially omitted existing Express augmentation | add existing `src/types/express.d.ts` to scratch files list | focused files-only compilation does not inherit project-wide ambient inclusion | compile the test and required ambient declarations without suppressions | initial `error TS2339: Property 'user' does not exist on type 'Request<ParamsDictionary, any, any, ParsedQs, Record<string, any>>'.`; restored complete focused compilation produced Q7_FOCUSED_TYPECHECK_PASS.

The new empty-store regression is the earliest behavior-level check for the audited J172 class: it rejects fabricated admission, and its missing-row predicate mutation demonstrably fails. The harness anomalies above required no product-code changes.
