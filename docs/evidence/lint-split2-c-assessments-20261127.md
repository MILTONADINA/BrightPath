# Backend lint step 3: split over-long assessments/assignments files (2026-11-27)

Branch `feature/split2-c-assessments-20261127`, base `origin/dev` 61c70175b1.
This is local evidence for gate [15a] (backend `lint:ci`). It is not canonical
backend verification and does not establish release readiness.

## Commits

| Commit | Kind |
|---|---|
| d10288c275 | refactor(assessments): split only |
| 979a03f9fd | style(assessments): prettier only |
| 277e3a98e7 | refactor(assignments): split only |
| cb822ef864 | style(assignments): prettier only |

Moved code is unchanged apart from indentation and receivers becoming
parameters (`this.prisma` -> `prisma`, `this.grants` -> `grants`, and so on).
Each public method keeps its signature and forwards in one line. Controllers keep
every route, guard, pipe, throttle and Swagger decorator on the controller
method, in the original order. Inspect a split commit with
`git show --color-moved --color-moved-ws=ignore-all-space <commit>`.

## Per-file line counts (`wc -l`)

Caps: service 200 and controller 150. The required headroom is 10 lines, so
the targets are <= 190 and <= 140.

| File | Before | After split | After format | New sibling |
|---|---|---|---|---|
| assessments/lms-quiz-authoring.service.ts | 182 | 73 | 94 | lms-quiz-authoring-write.helper.ts (create body, private replayCreate, bindPolicy body) |
| assessments/lms-quiz-journey-answer.service.ts | 191 | 103 | 142 | lms-quiz-journey-answer-save.helper.ts (save body, samplesOf) |
| assessments/lms-quiz-journey-attempt.service.ts | 178 | 71 | 106 | lms-quiz-journey-attempt-start.helper.ts (start body) |
| assessments/lms-quiz-journey-publish.service.ts | 169 | 38 | 48 | lms-quiz-journey-publish-write.helper.ts (publish body, staleBase) |
| assessments/lms-quiz-journey-staff.service.ts | 158 | 103 | 154 | lms-quiz-journey-staff-reconcile.helper.ts (reconcile body) |
| assessments/lms-quiz-keys.service.ts | 147 | 89 | 132 | lms-quiz-keys-write.helper.ts (writeKey after scope/question resolution) |
| assessments/lms-quiz-questions.service.ts | 144 | 80 | 121 | lms-quiz-questions-add.helper.ts (addQuestion body, questionAuthorView, re-exported from the service path) |
| assessments/lms-quiz-journey.controller.ts | 127 | untouched | untouched (185 if formatted) | none (see below) |
| assignments/assignment-file-uploads.service.ts | 196 | 176 | 185 | assignment-file-uploads-tenant.helper.ts (private tenant(), UploadedFileDto, re-exported from the service path) |
| assignments/assignment-submissions.controller.ts | 135 | untouched | untouched (216 if formatted) | none (see below) |
| assignments/assignments-admin.controller.ts | 141 | 113 | 126 | assignments-admin-routes.helper.ts (5 route bodies) |
| assignments/journey/lms-assignment-journey-results.controller.ts | 90 | 86 | 134 | lms-assignment-journey-results-routes.helper.ts (3 route bodies) |
| assignments/journey/lms-assignment-publication.service.ts | 173 | 136 | 162 | lms-assignment-delivery-list.helper.ts (listDeliveries body) |
| assignments/journey/lms-assignment-result.service.ts | 182 | 129 | 167 | lms-assignment-result-learner.helper.ts (history, learnerResults, markRead bodies) |
| assignments/lms-assignment-journey.controller.ts | 129 | untouched | untouched (207 if formatted) | none (see below) |

The new helpers are not capped. After formatting they have 26 to 207 lines.

### Controllers left untouched

These controllers were left alone because the task forbids moving or composing
route and Swagger decorators. Even if every route body became one line, each
formatted file would still exceed its 140-line target:

| Controller | Formatted | Floor with one-line bodies |
|---|---|---|
| assessments/lms-quiz-journey.controller.ts | 185 | 153 |
| assignments/assignment-submissions.controller.ts | 216 | 184 |
| assignments/lms-assignment-journey.controller.ts | 207 | 180 |

Bringing them under the cap requires a decision this task did not authorize.
The options are splitting the controller class (which changes providers and
module wiring) or changing decorator source.

## Jest (`npx jest src/<module> --maxWorkers=3`, from `backend/`)

| Module | Untouched tree | After split | After format (combined run) |
|---|---|---|---|
| src/assessments | 63 suites / 623 tests passed | 63 / 623 passed | 138 suites / 1248 tests passed for both modules (= 63+75 / 623+625) |
| src/assignments | 75 suites / 625 tests passed | 75 / 625 passed | (included above) |

No spec was changed. One source-reading spec reads a split file.
`src/common/security-content/us-79-1-hostile-corpus.spec.ts` checks that
`assignment-file-uploads.service.ts` contains `admitAssignmentUpload(`. That
call was not moved, and the spec passes (2 suites / 225 tests, together with
`fr-002-operator-content-denied.spec.ts`).

## End-of-job checks

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  exited 0 on the final tree.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly
  matches a fresh deterministic export`. The contract was not regenerated.
- `npx jest src/common/validation --maxWorkers=3`: 15 suites / 346 tests passed.
- `npx prettier --check` on all 24 touched or created files: clean.
- `python3 scripts/code-quality-subgates.py god-files`: PASS, and none of these
  files are reported.
- `node scripts/check-cross-surface-source-proofs.mjs`: output is byte-identical
  to the untouched `origin/dev` tree. It already exits 1 there because of debt
  outside these lanes (`release-enforce-answers.e2e.spec.ts`,
  `us_42_8_replay_off_by_default_test.dart`). This change adds no new debt.
- `node scripts/check-behavioural-proofs.mjs`: PASS, and its output is identical
  to `origin/dev`.
- `NODE_OPTIONS=--max-old-space-size=8192 npx eslint --max-warnings=0 <24 files>`:
  0 errors and 0 warnings, so no rule has any remaining findings.
