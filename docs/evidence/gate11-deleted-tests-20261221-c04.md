# Gate [11] deleted-test audit — continuation c04

Status: PARTIAL for the six assigned files only. No parent-audit completion, floor change, release approval or canonical backend receipt is claimed.

Original declarations: 6743a871c1. Launch tree: 0ff3060c91. Work order is the supplied g11-list-c04.txt, not a newly sorted list. Missing declarations are matched by describe path/title/occurrence using the existing audit AST probe; every missing declaration receives a reviewed disposition. The JSON includes all original, launch and current declarations, not just old catch hits.

Reviewed 5/6; FOLDED 0; RENAMED 3; DELETED WITH REASON 10; DELETED WITHOUT REASON 6; restored 6. Deleted-without-reason is the launch finding count; every such row below is restored. Current unexplained deletions: 0.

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

Detector after: not measured yet. Production ratchet floor remains unchanged; the requested count command is a measurement, not a gate pass.

## Twenty folded-row mutation sample

null

## Follow-ups

[]

## LESSONS

[]

## Unrun / limits

- Whole-module batteries and repo-contract selectors: this lane explicitly permits single spec runs only; percentages below are identical focused-selector module collection, not whole-module coverage.
- Canonical whole-backend 99/99/99/81 receipt, full CI, Docker, product build/typecheck, hosted systems, migrations and generation: outside this test-only lane.
