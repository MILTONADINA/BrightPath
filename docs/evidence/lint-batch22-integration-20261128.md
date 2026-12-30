# Lint batch 22 integration: gates [15a] backend lint and [15b] portal lint (2026-11-28)

Branch `feature/batch22-lint-15a-15b-20261128`, from dev `e1c8c668d4`.
`git fetch origin dev` returned the same `e1c8c668d4`, already an ancestor of
HEAD, so no dev merge was needed.

## Packages

| # | Package (ref `refs/remotes/pkg/<name>`) | What it does | Evidence | Merge commit |
| --- | --- | --- | --- | --- |
| 1 | `w-lint4-a-errors-1127` | backend non-prettier ESLint errors 866 -> 0 in scope | `lint-findings-errors-20261127.md` | `edcd44bf17` |
| 2 | `w-lint4-b-warnings-1127` | backend ESLint warnings 923 -> 4 | `lint-findings-warnings-20261127.md` | `0f0468977a` |
| 3 | `w-split2-k-controllers-2-1127` | 12 over-cap controllers split and formatted, 4 left | `lint-split2-k-controllers-20261127.md` | `8ecc3afd64` (no conflicts) |
| 4 | `w-gate-t-portal-lint-1127` | portal lint 3 errors / 399 warnings -> 0 / 9 | `gate15b-portal-lint-20261127.md` | `a5e1219cd5` (no conflicts) |

## Package 2 conflicts (15 files)

Package 1 removed `async` from double methods that never await
(`require-await`) and returned `Promise.resolve` / `Promise.reject` / a Promise
executor instead; package 2 typed the same methods' parameters
(`no-unsafe-*`). Every resolution keeps both fixes: package 1's
non-async form with package 2's parameter types.

- `academic-publication/academic-publication.spec-helper.ts`: package 1's `jest.requireActual<typeof GradeTargetHelper>` (package 2 only dropped the unused directive above the old `require`).
- `assessments/lms-quiz-acceptance.spec-helper.ts`: package 1's Promise.resolve/executor delegates with package 2's `FindArgs`, `{ data: Row }` and numeric increment casts; `publishQuiz` keeps package 1's `Promise.resolve` around a now-typed `tx`.
- `common/security-content/detected-file-type.helper.ts`: package 1's `isBinaryControlByte` (no control-character regex). File equals package 1's version.
- `common/security-content/redirect-allowlist.helper.ts`: package 1's `/[\p{Cc} \u200e\u200f\u202a-\u202e\u2066-\u2069]/u`. File equals package 1's version.
- `integrations/provider-callback.spec-helper.ts`: package 1's Promise.resolve forms and `this` (no `self` alias) with package 2's parameter types and `client()` without `any`.
- `it-support/devices/ict-devices.fake-prisma.ts`: package 2's typed `models` / `transaction`; the custody-event `updateMany` refusal moved into package 2's `custodyEvents` takes package 1's `Promise.reject` form.
- `lms/lms-assignment-model-anchor-scenarios.spec-helper.ts`: package 1's `Promise.resolve` with package 2's `{ data: Record<string, unknown> }`.
- `organization/organization-authority.spec-fixture.ts`: package 1's Promise.resolve forms with package 2's `Args` types and `Object.assign(tables, { $transaction })`.
- `platform/tenant-lifecycle/testing/claims-db.fixture.ts`: package 1's executor forms (a `check()` clash still rejects) with package 2's `where`/`data` types.
- `queues/scale-job-dead-letter.pglite.repo-contract.test.ts`: package 1 (PGlite runs in the child runner, so there is no `require`).
- `security-ops/testing/privacy-incident-prisma.fake.ts`: package 1's Promise.resolve forms with package 2's `Args`; `Args` is now exported (tsc -p tsconfig.json declaration emit reported TS4058 otherwise).
- `staff/work-leave/work-leave-fixture.spec-helper.ts`: package 1's `Promise.resolve` with package 2's data type.
- `tenancy-lifecycle/testing/two-tenant.fixture.ts`: package 1's Promise.resolve forms with package 2's `Where`/`Row` types; `findMany` uses an executor so a `text()` refusal still rejects.
- `tvet/tvet-placement-adversarial.spec-helper.ts`: package 1's Promise.resolve forms with package 2's `Args`/`Where` types.
- `tvet/tvet-placement-case.spec-helper.ts`: package 1's Promise.resolve forms with package 2's `Record` types.

One auto-merged file failed tsc: `staff/payroll/payroll-run-hydrate.helper.ts`
had package 1's `deepFreeze<PayrollCalculationResult>(...)` over package 2's
now-typed body (`rounding_mode` is a `string`). It keeps package 2's
`as PayrollCalculationResult`, which is no longer an unnecessary assertion.

### Security-content behaviour (unchanged)

- `isUtf8Text` before: refuse when the latin1 string of the first 4096 bytes
  matches `[\u0000-\u0008\u000e-\u001a\u001c-\u001f]`. After: refuse when any of
  those bytes is <= 0x08, 0x0e-0x1a or 0x1c-0x1f. All 256 byte values give the
  same result.
- `UNSAFE_CHARS` before: `[\u0000-\u0020\u007f-\u009f` plus the bidi marks.
  After: `\p{Cc}` (U+0000-001F, U+007F-009F) plus space (U+0020) and the same
  bidi marks, with the `u` flag. All 1,114,112 code points (lone surrogates
  included) give the same result.

## Counts

Backend (`lint:ci`). Before is dev `61c70175b1`, as the packages report it:
866 non-prettier errors, 781 prettier errors, 923 warnings. After integration
(full `lint:ci` JSON on this branch): 594 errors and 4 warnings.

| rule | after |
| --- | ---: |
| prettier/prettier | 582 (42 files) |
| no-unnecessary-type-assertion | 7 |
| no-unsafe-function-type | 3 |
| require-await | 1 |
| unbound-method | 1 |
| warnings (no-unsafe-*) | 4 |

Portal (`eslint . --max-warnings=0`): before 3 errors / 399 warnings (package
4's base), after 0 errors / 9 warnings.

## What remains and who owns it

- Backend prettier: 582 errors in 42 files (21 services, 16 controllers, 5
  specs). All 42 files are byte-identical to origin/dev. They are the over-long
  files the split jobs own; formatting them pushes them over the caps. They
  include the 4 controllers split2-k left as dev has them:
  `tertiary-attendance/tertiary-attendance-evidence.controller.ts`,
  `learner-membership/transfers.controller.ts`,
  `security-ops/security-operations-incidents.controller.ts`,
  `settings/country-profiles.controller.ts`. They need an owner decision.
- Backend non-prettier: the same 12 errors package 1 left. 10 are in files
  identical to dev (academic-resource-version, tertiary-excuses,
  files-cleanup, job-drain and security-incident-evidence services, and
  `release-authority-execution-boundary.helper.ts`). The 2 assertions in
  `staff/employment-relationships.controller.routes.ts` came with handler
  bodies split2-k moved out of `employment-relationships.controller.ts`
  unchanged. Owners: the split jobs, and release authority for the 3
  `no-unsafe-function-type`.
- Backend warnings: 4 in `release-authority/release-authority-fence.interceptor.ts`
  (lines 46, 54, 62, 65). The release-authority owner fixes them; this batch
  does not touch release-authority code.
- Portal: 9 `react-refresh/only-export-components` warnings. 6 are in
  counselling pages (excluded paths). 3 are in `ExitChecklist.tsx` and
  `ExitItemRow.tsx`, held by the payroll-separation cross-repo contract pin
  (outside apps/portal).

## Checks on this branch

- `run-gate-section-v1.py <clone> 15a`: `SECTION [15a]: FAIL` with the counts
  above (that section also runs the [15b] portal command). `15b` is not a
  separate section header (`SECTION [15b]: NOT FOUND`).
- `npx tsc --noEmit -p tsconfig.build.json` (backend): exit 0. `-p tsconfig.json`: exit 0.
- Backend jest (`--maxWorkers=3`) on the modules with conflicted files plus
  staff/payroll: 742 suites, 6842 tests passed. Dead-letter repo-contract test: 1 passed.
- `node scripts/check-openapi-freshness.mjs`: PASS. `backend/openapi.json` is
  unchanged against origin/dev. `npm run swagger:export` cannot boot without
  application env (config validation), and the file stayed byte-identical.
- Portal `npx tsc --noEmit -p tsconfig.e2e.json`: exit 0. Vitest on alumni,
  tertiary, components/lms, university and tvet: 137 files / 685 tests passed.
- Added suppressions against origin/dev: 6 grep hits. One is the
  `react-hooks/exhaustive-deps` directive moved unchanged from
  `AftercareStates.tsx` to `AftercareStates.helpers.ts`. The other 5 are prose
  in comments and evidence docs.
- Changed files over their caps (service 200, controller 150, portal src 300): none.
