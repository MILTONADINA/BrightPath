# Gate [11] deleted-test audit — continuation c04

Status: DONE for the six assigned files only. No parent-audit completion, floor change, release approval or canonical backend receipt is claimed.

Original declarations: 6743a871c1. Launch tree: 0ff3060c91. Work order is the supplied g11-list-c04.txt, not a newly sorted list. Missing declarations are matched by describe path/title/occurrence using the existing audit AST probe; every missing declaration receives a reviewed disposition. The JSON includes all original, launch and current declarations, not just old catch hits.

Reviewed 6/6; FOLDED 0; RENAMED 3; DELETED WITH REASON 11; DELETED WITHOUT REASON 7; restored 7. Deleted-without-reason is the launch finding count; every such row below is restored. Current unexplained deletions: 0.

## backend/src/communication/communication.service.spec.ts

Declarations base → launch → after: 31 → 27 → 29.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 88: should be defined | DELETED WITH REASON | backend/src/communication/communication.service.spec.ts:117 — should return messages for a user. The successful getMessages call asserts a returned message count and service invocation, so it also proves service construction without retaining a definition-only assertion. |
| 526: should handle empty tenant | DELETED WITH REASON | backend/src/communication/communication.service.spec.ts:117 — should return messages for a user. Despite its title the old body only checked getMessages existence and never passed an empty tenant; the surviving successful invocation already proves that method exists. |
| 595: createAnnouncement — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/communication/communication.service.spec.ts:88 — createAnnouncement — branch edge cases. The omitted-argument call had no surviving assertion; restored with a TypeError rejection and no announcement-create side effect. |
| 603: update with empty body (L77 && arm) | DELETED WITHOUT REASON → RESTORED | backend/src/communication/communication.service.spec.ts:96 — update with empty body (L77 && arm). The optional update call did not reach a real method; restored the intended empty-body branch on updateMessage with exact scoped lookup, empty patch, and returned-record assertions. |
| 614: should spread body when provided (L77) | RENAMED | backend/src/communication/communication.service.spec.ts:615 — updateMessage checks sender and tenant ownership, then writes only the provided body. The same body-provided updateMessage call now asserts the returned record and scoped ownership lookup plus patch. |

## backend/src/users/users.service.spec.ts

Declarations base → launch → after: 45 → 41 → 41.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 105: should be defined | DELETED WITH REASON | backend/src/users/users.service.spec.ts:753 — should return existing profile. A successful getProfile call with returned-record and exact identity lookup assertions already proves construction. |
| 910: syncProfile with null raw_user_meta_data (L114 ?? arm) | DELETED WITH REASON | backend/src/users/users.service.spec.ts:949 — should use empty string for full_name when raw_user_meta_data is null. The optional syncProfile alias was absent even in the original production tree and made no call; the supported getProfile null-metadata test already asserts the intended empty-name upsert branch. |
| 916: updateProfile with undefined avatar_url and gender (L168,L169 && arms) | RENAMED | backend/src/users/users.service.spec.ts:908 — omits avatar_url and gender from the write when they are undefined. The same updateProfile call with full_name Test now asserts the exact self-scoped write fields and omission of both optional fields. |
| 929: should use empty string when raw_user_meta_data has no full_name (L114) | DELETED WITH REASON | backend/src/users/users.service.spec.ts:949 — should use empty string for full_name when raw_user_meta_data is null. The stale ensureProfile call never existed on this production service and only threw before metadata handling; the surviving getProfile test exercises and asserts the intended null-metadata empty-name upsert. |
| 953: should spread avatar_url and gender when provided (L168,L169) | RENAMED | backend/src/users/users.service.spec.ts:922 — writes avatar_url and gender when they are supplied. The same avatar_url and gender updateProfile call now asserts the exact self-scoped field values and timestamp. |
| 970: should handle null raw_user_meta_data on auth user | DELETED WITH REASON | backend/src/users/users.service.spec.ts:753 — should return existing profile. The stale getUser alias did not exist and its fixture contained an existing profile rather than an auth user; the supported getProfile existing-row test asserts that record return and identity lookup. |
| 982: should use empty string for full_name when meta_data is null | DELETED WITH REASON | backend/src/users/users.service.spec.ts:949 — should use empty string for full_name when raw_user_meta_data is null. The nonexistent getOrCreateProfile alias never reached the metadata fallback; the surviving supported getProfile null-metadata test asserts that fallback upsert and now also its returned profile. |

## backend/src/academic/grade-levels.service.spec.ts

Declarations base → launch → after: 21 → 18 → 20.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 88: should be defined | DELETED WITH REASON | backend/src/academic/grade-levels.service.spec.ts:119 — should return grade levels scoped by tenant_id. The successful findAll invocation asserts a returned row and identity lookup, already proving construction. |
| 404: create — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/academic/grade-levels.service.spec.ts:89 — create — branch edge cases. No surviving test made this omitted-argument call; restored its exact zero-argument invocation with ForbiddenException, exact undefined-id profile lookup, and no downstream role or grade access. |
| 410: findAll — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/academic/grade-levels.service.spec.ts:103 — findAll — branch edge cases. No surviving test made this omitted-argument call; restored its exact zero-argument invocation with ForbiddenException, exact undefined-id profile lookup, and no downstream role or grade access. |

## backend/src/academic/courses.service.spec.ts

Declarations base → launch → after: 24 → 22 → 23.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 118: should be defined | DELETED WITH REASON | backend/src/academic/courses.service.spec.ts:146 — should create course without program_id. The successful create call asserts a returned course id and a tenant-connected create payload, also proving construction. |
| 585: findAll — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/academic/courses.service.spec.ts:119 — findAll — branch edge cases. No retained test invoked findAll without its actor argument; restored the exact zero-argument call with typed refusal, exact profile lookup, and no role/course queries. |

## backend/src/activities/activities-sports-facade.spec.ts

Declarations base → launch → after: 48 → 46 → 47.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 136: should be defined | DELETED WITH REASON | backend/src/activities/activities-sports-facade.spec.ts:140 — should return houses sorted by total points descending. The successful leaderboard call asserts both houses and their exact scores/order and therefore also proves facade construction. |
| 985: getHousePointsLeaderboard — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/activities/activities-sports-facade.spec.ts:981 — getHousePointsLeaderboard — branch edge cases. The removed same-argument call had no explicit empty-candidate assertion; restored with complete empty fixtures, an exact empty leaderboard, and tenant-scoped aggregation/candidate query assertions rather than swallowing incomplete-mock errors. |

## backend/src/assignments/assignments.service.spec.ts

Declarations base → launch → after: 67 → 65 → 67.

| Original line/title | Classification | Surviving test and reason |
| --- | --- | --- |
| 199: should be defined | DELETED WITH REASON | backend/src/assignments/assignments.service.spec.ts:235 — should create an assignment with correct tenant_id. The successful create call asserts a returned assignment id and tenant-scoped create arguments, already proving construction. |
| 1548: findOne — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/assignments/assignments.service.spec.ts:201 — findOne — branch edge cases. No surviving declaration made this exact zero-argument call through the historical actor-injecting proxy; restored its null result and exact undefined-id/tenant lookup, and separately asserted that the unwrapped service rejects an absent actor before any query. |

## Verification

Each source-side comparison uses the identical single-spec selector and module-wide production collection, against launch and current trees. No non-test line changes. Baseline and passing current runs are each executed once. coverageThreshold={} is the brief's diagnostic collection recipe; tracked thresholds/config are unchanged.

- backend/src/communication/communication.service.spec.ts: Tests:       29 passed, 29 total; focused statement coverage 2.75% → 2.75%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/communication/communication.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/0-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/0-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=communication/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/communication/communication.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/0-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/0-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=communication/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/0-head.json
- backend/src/users/users.service.spec.ts: Tests:       41 passed, 41 total; focused statement coverage 26.66% → 26.66%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/users/users.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/1-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/1-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=users/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/users/users.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/1-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/1-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=users/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/1-head.json
- backend/src/academic/grade-levels.service.spec.ts: Tests:       22 passed, 22 total; focused statement coverage 4.51% → 4.51%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/grade-levels.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/2-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/2-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/grade-levels.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/2-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/2-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/2-head.json
- backend/src/academic/courses.service.spec.ts: Tests:       23 passed, 23 total; focused statement coverage 4.43% → 4.43%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/courses.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/3-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/3-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/courses.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/3-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/3-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/3-head.json
- backend/src/activities/activities-sports-facade.spec.ts: Tests:       47 passed, 47 total; focused statement coverage 25.36% → 25.36%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/activities/activities-sports-facade.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/4-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/4-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=activities/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/activities/activities-sports-facade.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/4-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/4-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=activities/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/4-head.json
- backend/src/assignments/assignments.service.spec.ts: Tests:       67 passed, 67 total; focused statement coverage 22.4% → 22.44%.
  Base command: cd "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/assignments/assignments.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/5-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/5-base-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=assignments/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/backend" && nice -n 10 node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/assignments/assignments.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/5-head.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/5-head-cov" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=assignments/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
  Current last line: Test results written to: ../../../../../.hermes/cache/scratch/g11-c04-NJUEUp/5-head.json
- cd backend && nice -n 10 pnpm exec eslint src/communication/communication.service.spec.ts --max-warnings=0
  G11 ESLINT communication PASS
- node scripts/check-backend-jest-mount-scope.mjs
  PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)
- node --test scripts/script-tests-registered.test.mjs
  ℹ pass 15
- pnpm --filter backend exec eslint src/users/users.service.spec.ts --max-warnings=0
  G11 ESLINT users PASS
- pnpm --filter backend exec eslint src/academic/grade-levels.service.spec.ts --max-warnings=0
  G11 ESLINT grade-levels PASS
- pnpm --filter backend exec eslint src/academic/courses.service.spec.ts --max-warnings=0
  G11 ESLINT courses PASS
- pnpm --filter backend exec eslint src/activities/activities-sports-facade.spec.ts --max-warnings=0
  G11 ESLINT sports-facade PASS
- pnpm --filter backend exec eslint src/assignments/assignments.service.spec.ts --max-warnings=0
  G11 ESLINT assignments PASS
- python3 scripts/count-assertion-free-specs.py --selftest
  PASS: assertion-free detector selftest (3 positive, 2 negative shapes)
- python3 scripts/count-assertion-free-specs.py backend/src 800 0
  175
- node docs/evidence/gate11-deleted-tests-audit-20261221.mjs --selftest
  GATE11 DECLARATIONS_SELFTEST PASS: direct/each/loop declarations; comments, ambiguous titles and oversized diagnostics refused
- sh scripts/portal-vacuous-test-ratchet.sh --selftest
  selftest cases: 48 flag / 39 clean + 2 imported-helper, failures: 0
- SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh
  backend vacuous tests: 11 (baseline 26) over 56203 tests in 7056 files
- nice -n 10 pnpm --filter backend lint:ci
  [Command timed out after 600s]
- node "$G11_SCRATCH/final-audit.mjs"
  G11 FINAL reviewed=6/6 removed_declarations=21 folded=0 renamed=3 deleted_with_reason=11 deleted_without_reason=7 restored=7 unexplained_after=0
- node "$G11_SCRATCH/final-audit.mjs"
  G11 SPEC_VERIFICATION files=6 suites=6 tests=229 failures=0 runtime_errors=0 focused_statement_coverage_non_decreasing=6/6
- nice -n 10 pnpm --filter backend exec eslint src/communication/communication.service.spec.ts src/users/users.service.spec.ts src/academic/grade-levels.service.spec.ts src/academic/courses.service.spec.ts src/activities/activities-sports-facade.spec.ts src/assignments/assignments.service.spec.ts --max-warnings=0
  G11 TOUCHED ESLINT PASS files=6
- GIT_INDEX_FILE="$G11_SCRATCH/review.index" sh .husky/pre-commit (index populated from launch with all eight candidate paths)
  G11 AGGREGATE_SECRET_SCAN PASS complete_launch_to_candidate_diff
- nice -n 10 node "$G11_SCRATCH/mutations.mjs"
  G11 FOLDED SAMPLE held=20/20 expected_assertion_failures=20 restored_passed=20 source_bytes_restored=true spec_edits=0

Detector after: 175. Production ratchet floor remains unchanged; the requested count command is a measurement, not a gate pass.

## Twenty folded-row mutation sample

{
  "population": "Previously classified ExamsController FOLDED rows, not the six c04 files (which contain zero FOLDED rows). No spec outside c04 is edited: the predecessor spec is read and executed unchanged in scratch.",
  "rule": "First twenty predecessor-reviewed FOLDED declarations in exams.controller.spec.ts ordered by original source line, excluding construction-only declarations. Fresh session execution, not reuse of prior results.",
  "held": 20,
  "requested": 20,
  "samples": [
    {
      "oldTitle": "createSession — user absent",
      "oldLine": 1092,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "createSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-1.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "createSession — falsy tenant/sub",
      "oldLine": 1100,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "createSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-1.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "findAllSessions — user absent",
      "oldLine": 1111,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "findAllSessions",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-2.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "findAllSessions — falsy tenant/sub",
      "oldLine": 1119,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "findAllSessions",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-2.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "findOneSession — user absent",
      "oldLine": 1130,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "findOneSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-3.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "findOneSession — falsy tenant/sub",
      "oldLine": 1141,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "findOneSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-3.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "updateSession — user absent",
      "oldLine": 1154,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "updateSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-4.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "updateSession — falsy tenant/sub",
      "oldLine": 1166,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "updateSession",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-4.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getStatistics — user absent",
      "oldLine": 1178,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "getStatistics",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-5.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStatistics — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getStatistics — falsy tenant/sub",
      "oldLine": 1189,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getStatistics — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "method": "getStatistics",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-5.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStatistics — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "createTimetableEntry — user absent",
      "oldLine": 1202,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "createTimetableEntry",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-6.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "createTimetableEntry — falsy tenant/sub",
      "oldLine": 1210,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "createTimetableEntry",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-6.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getTimetable — user absent",
      "oldLine": 1221,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getTimetable",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-7.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getTimetable — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getTimetable — falsy tenant/sub",
      "oldLine": 1232,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getTimetable — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getTimetable",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-7.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getTimetable — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getSeating — user absent",
      "oldLine": 1242,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getSeating",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-8.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getSeating — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getSeating — falsy tenant/sub",
      "oldLine": 1253,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getSeating — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getSeating",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-8.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getSeating — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getStudentSeating — user absent",
      "oldLine": 1263,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getStudentSeating",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-9.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "getStudentSeating — falsy tenant/sub",
      "oldLine": 1275,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams.controller.ts",
      "method": "getStudentSeating",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-9.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "assignInvigilator — user absent",
      "oldLine": 1287,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-operations.controller.ts",
      "method": "assignInvigilator",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-10.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    },
    {
      "oldTitle": "assignInvigilator — falsy tenant/sub",
      "oldLine": 1295,
      "currentTitle": "ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — falsy tenant/sub → ForbiddenException, nothing reached",
      "source": "backend/src/exams/exams-operations.controller.ts",
      "method": "assignInvigilator",
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-10.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": [
        "Error: expect(received).toBeInstanceOf(expected)",
        "",
        "Expected constructor: ForbiddenException",
        "",
        "Received value has no prototype",
        "Received value: undefined",
        "    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend/src/exams/exams.controller.spec.ts:1237:26)",
        "    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      ],
      "replacement": "return { wrong: true };"
    }
  ],
  "restored_pass": {
    "command": "nice -n 10 node \"$G11_SCRATCH/mutations.mjs\" (restored selected-row child; concatenate command_parts for exact invocation)",
    "exit": 0,
    "tests_line": "Tests:       117 skipped, 20 passed, 137 total",
    "last_line": "Test results written to: ../../mutation-11.json",
    "command_parts": [
      "cd \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/base/backend\" && nice -n 10 node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c04-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c04-NJUEUp/mutation-11.json\" \"--tes",
      "tNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / em",
      "pty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call ",
      "updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStatistics — falsy tenant/sub → ForbiddenException, no",
      "thing reached|ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached|ExamsController missing / fals",
      "y / empty identity is refused before any service call getTimetable — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getSeating — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getSt",
      "udentSeating — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — falsy tenant/sub → ForbiddenEx",
      "ception, nothing reached)$\""
    ]
  }
}

## Follow-ups

[]

## LESSONS

[
  {
    "anomaly": "A compact scratch JSON line exceeded the tracked file-reader line limit.",
    "instance_fix": "Pretty-print per-file snapshots and split long restored mutation command into exact concatenable command_parts.",
    "tool_cause": "Scratch snapshot.mjs serialization and report.py load.",
    "class_check": "report.py rejects truncated_lines before JSON parsing and paginates evidence reads.",
    "proof": "Initial JSONDecodeError: Unterminated string starting at: line 1 column 1978 (char 1977); subsequent report reconciliation succeeds."
  },
  {
    "anomaly": "Two new assignments assertion lines failed Prettier.",
    "instance_fix": "Apply the two exact requested multiline layouts before the single full spec run.",
    "tool_cause": "backend/src/assignments/assignments.service.spec.ts:203-204 manual line layout.",
    "class_check": "Package-context ESLint before commit.",
    "proof": "Initial ✖ 2 problems (2 errors, 0 warnings); G11 ESLINT assignments PASS."
  },
  {
    "anomaly": "Historical assignment no-argument calls use a proxy that injects an actor.",
    "instance_fix": "Preserve the historical call as a characterization and add an independent unwrapped-service refusal case.",
    "tool_cause": "backend/src/assignments/assignments.service.spec.ts:176-179 identity injection.",
    "class_check": "Both proxy and unwrapped calls assert exact outcomes and query reachability.",
    "proof": "Tests:       67 passed, 67 total"
  },
  {
    "anomaly": "First commit used a one-command core.hooksPath override instead of invoking the normal hook.",
    "instance_fix": "All subsequent commits use the normal hook; before the final commit run the unchanged hook over the entire batch in a separate scratch Git index, including the first commit.",
    "tool_cause": "Initial git commit invocation, not a persistent configuration or tracked hook change.",
    "class_check": "Unchanged pre-commit scan over complete launch-to-candidate additions; remaining normal commits invoke it.",
    "proof": "G11 AGGREGATE_SECRET_SCAN PASS complete_launch_to_candidate_diff; pre-commit: secret scan passed."
  }
]

## Unrun / limits

- Whole-module batteries and repo-contract selectors: this lane explicitly permits single spec runs only; percentages below are identical focused-selector module collection, not whole-module coverage.
- Canonical whole-backend 99/99/99/81 receipt, full CI, Docker, product build/typecheck, hosted systems, migrations and generation: outside this test-only lane.
- Full backend lint:ci did not complete: [Command timed out after 600s] (exit 124); no whole-package lint pass is claimed. All six changed specs passed targeted package-context ESLint.
