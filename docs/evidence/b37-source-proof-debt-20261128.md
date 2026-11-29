# Batch 37: source-proof debt classification

Scope: INV-VERIFY-024, the three assigned tests only. Original line references
below bind to starting commit `bed93d16c2`; they identify assertions separately
from the checker's read sites. No checker, baseline or production implementation
change is retained. These are local diagnostic proofs, not a canonical backend
receipt, release approval or graph-convergence claim.

## Class-marker rule and boundary

Read `scripts/check-cross-surface-source-proofs.mjs` in full before editing. Its
rule at lines 17-20 is:

> CLASS markers are accepted only for an enumerated dynamic source corpus.
> TOPOLOGY markers are accepted only for native/configuration files or textual
> import/export/registration/delegation wiring. A marker is never a generic
> waiver for a fixed handler's `if (...)` spelling.

`markerErrors` (lines 586-621) requires a specific reason of at least 24
characters and four words, rejects generic leading justifications, and requires
both an enumeration and a dynamic production-source occurrence for CLASS.
`markerAllows` only admits dynamic occurrences under CLASS. No TOPOLOGY marker
is used. No production analyser for these security/import-census rules is used;
the retained local enumerators implement closed-world class checks explicitly.
The portal import walker is named `walk`, matching the checker's enumerator
vocabulary, rather than disguising a fixed-file read as topology.

A finite set of invoked subjects cannot establish that no additional source
file, writer, DTO, caller, notifier or transitive lazy import exists. CLASS is
limited to that discovery/closed-set assertion. Known subject behaviour is
invoked, not waived by the marker.

## Each original assertion

### `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts`

Checker site: original line 44, dynamic `productionSources()` census.

- Line 226: CLASS. Every enumerated production source excludes
  `encrypted_password`; invoking a known guard cannot prove no other reader
  exists.
- Line 303: CLASS. The discovered quarantined writer set must equal the entire
  existing six-file classification, not merely contain known writers.
- Line 312: CLASS. The verifier-library importer set must equal the existing
  three-file classification, detecting an additional importer anywhere.
- Line 323: CLASS. Every discovered secret-bearing DTO field must equal the
  existing classified field set, detecting additions outside known DTOs.

All four assertions and their enumerations remain unchanged. The separate
existing runtime guard proofs, controller guard-order checks, schema census,
catalogue checks and hostile schema cases remain. A specific file-level CLASS
reason documents only the dynamic corpus, not those behavioural cases.

### `backend/src/grades/learner-grade-channel.F-1.spec.ts`

Checker sites: original lines 255, 301, 381, 404, 417, 423 and 427. Original
line 438 also reads the two fixed publication/coverage helpers; those assertions
are replaced as well rather than hidden under CLASS.

- Line 259 (read 255): CLASS discovery plus runtime metadata. Preserve the
  controller-discovery floor and runtime import of the discovered controllers.
- Lines 271, 278 and 279 (read 255): BEHAVIOUR/runtime guard metadata. Preserve
  ParentChildGuard ordering, absence of uncontained handlers and the exact
  twelve-handler set. CLASS applies only to discovering additional controllers
  referencing legacy reader services, not refusal behaviour.
- Lines 314 and 315 (read 301): BEHAVIOUR/runtime guard metadata with CLASS
  discovery of additional GPA controllers. Preserve the exact three-handler set
  and absence of uncontained learner GPA routes.
- Line 393 (read 381): BEHAVIOUR. Replace textual gate-before-send offsets with
  actual `fanOutGradeRelease` and `ReportCardEmailService.send` calls. Each must
  return the registered publication refusal before recipient reads, claims,
  transactions, queue creation, report rendering or delivery. Only unrelated
  assessment authorization is stubbed; the publication gate is real.
- Line 394 (read 381): CLASS. Preserve the complete three-file notifier set;
  discovery of an additional notifier still fails. Preserve and explicitly
  assert the one legacy exception classification.
- Line 408 (read 404): CLASS. Preserve the exact sole delegation caller of
  `notifyGradePosted`; no finite sender invocation proves absence of another
  production caller.
- Line 421 (read 417): CLASS. Preserve the sole GDPR legacy-grade reader set;
  another bypass reader still fails the corpus assertion.
- Line 425 (read 423): BEHAVIOUR. Invoke `GdprDataService.requestDataExport`
  with predicate-applying legacy grade rows. Approved and released grades are
  absent from the real self-service result, with the restriction receipt and one
  complete grade read.
- Line 429 (read 427): BEHAVIOUR. Invoke `readExportableGrades` using a later
  learner audience to exercise the actual publication lookup, not just V1's
  early empty-audience result. A mixed set returns only the published grade;
  removing its publication returns none. Staff still receives all own rows,
  including withdrawn-student history.
- Line 430 (read 427): BEHAVIOUR. The same mixed set separates legacy approval
  from publication: an approved unpublished grade stays withheld, while a
  published grade with no approval is admitted under the later audience.
- Line 439, publication helper (read 438): BEHAVIOUR. Invoke
  `learnerPublishedGradeKeys` and `assertLearnerGradesPublished` with legacy
  approved/draft/released rows; V1 returns no keys and refuses before reading
  coverage or projections. The later-audience export test exercises real
  publication membership too.
- Line 439, notification coverage helper (read 438): BEHAVIOUR. Invoke both
  `gradeReleaseCoveredGrades` and `reportCardCoveredGrades` against an in-memory
  database applying every where predicate. All approved, draft and
  legacy-released live rows remain covered, so no legacy fact can shrink the
  publication check's cohort.
- Line 441: preserve the exact empty learner-audience assertion.

The source-order/string assertions above are replaced with their corresponding
runtime assertions; no original case, closed-set classification, floor or staff
control is dropped.

### `apps/portal/src/tests/routes/g45-upload-components-unreachable.test.tsx`

Checker site: original line 70, dynamic transitive import graph.

- Lines 86, 87 and 88: CLASS. Preserve entry-to-route-table and lazy-page
  reachability and the existing greater-than-500 corpus floor.
- Lines 92 and 93, both NEVER_IN_BUNDLE cases: CLASS. Preserve file existence
  and absence from every transitive static/lazy module dependency. Rendering a
  finite route state cannot prove absence from every lazily reachable module.
- Line 101: CLASS. Preserve exactly the three known dialog import hosts; another
  host must fail discovery, even if not visited by a render case.
- Line 103, each of the three hosts: BEHAVIOUR. Replace the gate-call spelling
  assertion with production-mode rendering of each discovered host through an
  explicit subject map. Assert real material content rendered, no upload control
  and no mounted dialog. Preserve the separate release-render cases and
  test-mode positive controls that click upload and observe the dialog.

## Mutation and restored-run evidence

All mutations were temporary production edits, restored by inverse patches. No
production edit is retained.

1. Auth census file: replace the legacy guard's unsafe-method throw with
   `return true`. Command (backend working directory):
   `NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/auth-ceremonies/G3.2.secret-authority-census.spec.ts src/grades/learner-grade-channel.F-1.spec.ts --maxWorkers=3`.
   Expected failing output:
   `FAIL src/auth-ceremonies/G3.2.secret-authority-census.spec.ts (5.44 s)`;
   `Received function did not throw`.
2. Grade file: replace `readExportableGrades` publication membership filtering
   with `grades: rows`. Command (backend working directory):
   `NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/grades/learner-grade-channel.F-1.spec.ts --maxWorkers=3`.
   Expected failing output: `Test Suites: 1 failed, 1 total` and
   `Tests:       2 failed, 28 passed, 30 total`. Both real self-export and mixed
   publication-membership assertions fail.
3. Portal file: bypass `portalFileUploadsInBuild()` in the library host's
   `canUpload` condition. Command:
   `pnpm --filter @brightpath/portal exec vitest run src/tests/routes/g45-upload-components-unreachable.test.tsx --maxWorkers=3`.
   Expected failing output: `      Tests  2 failed | 8 passed (10)`. Both
   discovered-host rendering and the existing library release-render case detect
   visible upload controls and a mounted dialog.

Restored backend command, identical to item 1: `Test Suites: 2 passed, 2 total`;
`Tests:       40 passed, 40 total`. Restored portal command, identical to item
3: ` Test Files  1 passed (1)`; `      Tests  10 passed (10)`.

## Other local checks

- `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`. All assigned
  files are absent from its debt output; the CLASS markers are accepted without
  marker errors. Other pre-existing baselined debt still appears elsewhere; this
  is not a claim of zero repository-wide source-proof debt. The checker and its
  baseline are unchanged.
- `SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh`:
  `backend vacuous tests: 27 (baseline 27) over 53552 tests in 6471 files`;
  `PASS`.
- Backend changed-file Prettier check:
  `pnpm exec prettier --check src/auth-ceremonies/G3.2.secret-authority-census.spec.ts src/grades/learner-grade-channel.F-1.spec.ts`:
  `All matched files use Prettier code style!`.
- Backend changed-file ESLint:
  `pnpm exec eslint src/auth-ceremonies/G3.2.secret-authority-census.spec.ts src/grades/learner-grade-channel.F-1.spec.ts --max-warnings=0`:
  exit 0; chained success line `PASS backend changed-file eslint`.
- Portal changed-file ESLint:
  `pnpm --filter @brightpath/portal exec eslint src/tests/routes/g45-upload-components-unreachable.test.tsx --max-warnings=0`:
  exit 0; chained success line `PASS portal changed-file eslint`.
- The default portal Prettier invocation could not load the uninstalled
  `prettier-plugin-tailwindcss`. Use the repository's formatting options without
  that plugin for this test (which has no Tailwind classes):
  `pnpm --filter @brightpath/portal exec prettier --check --no-config --single-quote --trailing-comma es5 --print-width 100 src/tests/routes/g45-upload-components-unreachable.test.tsx`:
  `All matched files use Prettier code style!`. The same option set was used for
  its formatting write. No configuration or dependency was changed.
- `git diff --check`: exit 0. Temporary production mutations are absent from
  `git diff --name-only`; the conditional production-build typecheck is not
  applicable to the retained test/documentation-only change.
- `gitleaks git --redact --log-opts "origin/dev..HEAD"` before commits:
  `11:34PM INF no leaks found`. Repeat after the final commits for the final
  range; that final command output is the post-commit evidence.

The task-specific instruction "One commit per file" is followed for the three
proof files and this evidence file, rather than the earlier generic ONE-commit
rule. Nothing is pushed.
