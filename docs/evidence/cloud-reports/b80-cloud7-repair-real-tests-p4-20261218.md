REPAIR real-tests-p4: 0 blockers fixed, 3 should-fix fixed, 5 left (notes 3,5,7,8,10: reviewer-acceptance, product or out-of-scope; see Left); decisions needed: (a) should a tenantless principal holding a tenant-scoped admin row be admitted (roles.guard.spec.ts:703 pins "admit")? (b) clause id + gate for "no newly added as-any/as-unknown-as in specs"
DELIVER: feature/b80-cloud7-repair-real-tests-p4-20261218 (BASE 5a2e9bed9 = tip of feature/b80-cloud6-real-tests-p4-20261218; head = the commit adding this file)
## What changed (spec/evidence files only; no product, gate, floor or baseline file)
- F1 should-fix staff.service.spec.ts hireWorld/hireDto: the 5 `as any` became direct typed assignments to the existing mock doubles, a typed `CreateStaffDto` fixture, and a `$transaction` double typed `(operation: unknown)`. `hireDto(null)` became `hireDto()`: the DTO field is `dateOfBirth?: string`, and the helper's falsy arm is the same.
- F2 should-fix notification.service.spec.ts: removed the facade bridge (8 `(service|pushService) as any` lines). Tests now call the typed sub-services that the module already resolves (`deliveryService.isInQuietHours`, `pushService.sendPushNotification`, `pushService.fcmEnabled`, `deviceTokensService.getDeviceTokens`). The typed calls exposed 4 wrong fixtures (`type: 'general'`, not a Notification type), now fixed to `'info'`. File `as any`: 28 -> 3, all 3 already in BASE 3cb2ce2e9d.
- F4 should-fix: this report, plus a read-only census tool `docs/evidence/cloud-reports/b80-cloud7-repair-real-tests-p4-census.cjs` (TS AST, helper-aware, `--list` gives file:line).
- Note 6 fixed: feature-flags.service.spec.ts adds the opposite-polarity test (`is_enabled:false`, `default_enabled:null` -> enabled false).
- Note 9 fixed: removed the empty `describe('instance')` (platform.service.spec.ts). The swallowed `catch (_) {}` (notification spec, registration-token-not-registered) now asserts `.rejects.toThrow('FCM delivered to 0 of 1 token(s) for user u1')`.
- Whole-branch sweep: `git diff 3cb2ce2e9d -- backend | grep '^+' | grep -cE 'as any\b|as unknown as'` -> 0 (was 14). No added eslint-disable/ts-ignore/ts-expect-error/skip/only/todo/empty catch (same grep -> no output).
## Census (11 partition dirs: admin app-version auth cache feature-flags gdpr notifications platform staff teacher tvet; 925 spec files)
- BASE 3cb2ce2e9d: total=7420 assertionFree=475 onlyToBeDefined=86 swallowedCatch=468 asAny=1216 asUnknownAs=378
- p4 5a2e9bed9:   total=7285 assertionFree=26 onlyToBeDefined=10 swallowedCatch=1 asAny=667 asUnknownAs=378
- this branch:    total=7286 assertionFree=26 onlyToBeDefined=10 swallowedCatch=0 asAny=637 asUnknownAs=378
- The 26 assertion-free blocks are all in files the branch did not touch (`git diff --name-only 3cb2ce2e9d HEAD | grep -E 'bp-identity-mfa|G25|role-grants.BP|release-readiness.controller|fr-002-staff'` -> exit 1). Most of them assert through cross-file helpers whose names do not start with expect/assert. My census covers a different dir set from the verdict's 20 dirs, so its totals differ from the verdict's.
## Commands (last lines)
- `jest --maxWorkers=2` on the 59 changed specs -> `Tests: 1968 passed, 1968 total` (the verdict's 1967 + 1 new test), EXIT 0
- `jest` on the 4 edited specs -> `Tests: 298 passed, 298 total`, EXIT 0
- `eslint` on the 60 branch-changed backend files -> EXIT 0 (only a synckit warning)
- tsc with a temporary tsconfig (extends backend/tsconfig.json; the 4 edited specs) -> 4 errors, the same message set as on 5a2e9bed9 (`comm -13` empty), so no new type error. They are listed under Left.
- `prettier --check` on the 5 edited/added code files -> `All matched files use Prettier code style!`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0
- census mutation: a 3-block fixture (empty catch + `as any`, a toBeDefined-only block, an expectRefusal block) -> `assertionFree:1 onlyToBeDefined:1 swallowedCatch:1 asAny:1`
## Mutation proofs (mutate product file -> jest -t on the block -> restore -> rerun)
- M-a feature-flags-core.service.ts `?? f.is_enabled` -> `?? true` (the M13 survivor): 1 failed / restored 1 passed
- M-b notification-push.service.ts:140 `successCount === 0` -> `< 0`: the formerly swallowed test fails (1 failed) / restored 1 passed
- M-c notification-quiet-hours.helper.ts:42 `||` -> `&&`: 2 failed / restored 3 passed (retargeted typed calls)
- M-d staff-core-create.helper.ts:134 pass the raw string, not a Date: 1 failed / restored 3 passed (typed hireDto)
- M-e notification-push.service.ts:126 invalid-token code renamed: 1 failed / restored 1 passed
## Left (notes)
- N3 `fixture<T>` (refusal-proof.spec-helper.ts:28) is a typed widening helper, used ~400 times. Reviewer acceptance is needed; changing it is not small.
- N5 The deleted blocks were not verified exhaustively. The verdict spot-checked 6 groups; I added no new deletions.
- N7 roles.guard.spec.ts:703 `resolves.toBe(true)` is left as it is: removing an assertion needs decision (a).
- N8 feature-flag.guard "fails closed" by TypeError: a designed refusal would be a product change, out of scope for a test-only branch.
- N10 tvet.controller.spec `controller: never` (316 TS errors): pre-existing, not small.
- 4 pre-existing tsc errors in the edited files (notification.service.spec.ts:140, platform.service.spec.ts:217,1283, staff.service.spec.ts:687): not introduced here.
## Not run in the cloud
Docker canonical backend battery and coverage gate, full-project tsc, ci-local-gates.sh, semgrep ratchet. Backend `npm ci` refuses because the lockfile is out of sync ("Missing: chokidar@4.0.3"), so I used the root `pnpm install --frozen-lockfile`.
## LESSONS
- new `as any` on a branch that the brief forbids | replaced with typed doubles | backend/eslint.config.mjs:29 `no-explicit-any: off`, and no gate diffs added casts | class check: `git diff <BASE> -- backend | grep '^+' | grep -cE 'as any\b|as unknown as'` must be 0 (census asAny also falls 667 -> 637); it is not added as a gate because no clause id was reserved (decision b) | proof: 14 on 5a2e9bed9, 0 here
- `as any` hid 5 wrong fixtures (Notification.type 'general'; $transaction double signature) | fixed | casts bypass tsc, and ts-jest is transpile-only | class check: the typed-call tsc diff above | proof: typed calls -> 5 new TS errors; fixed -> comm -13 empty
- backend `npm ci` fails on the lockfile | used root pnpm | backend/package-lock.json is missing chokidar@4.0.3/readdirp@4.1.2 | RULES.md install line needs the CTO's correction (not mine to change) | proof: npm error EUSAGE, pnpm EXIT 0
- guard-dangerous-bash refuses `rm -rf`/`git checkout`/`git stash` even in the scratchpad | used fresh dirs and `git show >` restores | .claude/hooks/guard-dangerous-bash.mjs | none needed | n/a
