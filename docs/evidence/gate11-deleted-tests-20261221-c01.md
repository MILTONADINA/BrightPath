# Gate 11 deleted declarations — continuation c01

Status: PARTIAL (teacher, integrations and library complete; three assigned files remain).
Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch: 0ff3060c91.

TeacherService: 129 base declarations, 110 at launch, 118 after restoration. Eight unasserted zero-argument calls are restored with typed rejection or exact result/call assertions. Eleven other removed declarations have surviving behavior or renamed coverage; the complete line-bound inventory will be included as this continuation finishes.

Verification command:
    nice -n 10 pnpm --filter backend exec jest src/teacher/teacher.service.spec.ts --maxWorkers=2 --colors=false
    Tests:       118 passed, 118 total

Lint command:
    nice -n 10 pnpm --filter backend exec eslint src/teacher/teacher.service.spec.ts --max-warnings=0
    C01 TEACHER ESLINT PASS

Follow-up: backend/src/teacher/teacher-classes.service.ts:120 permits the out-of-signature zero-argument roster read with undefined predicates. The restored test records current behavior, not HTTP authorization; product source is outside this lane.

## Integrations

Four missing HTTP-error shapes are restored; the actual provider probe asserts the sanitized failure envelope and one mocked HTTP request, while Stripe remains refused at public admission. The focused spec returned `Tests:       49 passed, 49 total`; focused ESLint returned `C01 INTEGRATIONS ESLINT PASS`.

## Library

No spec edits required. Twenty-four removed declarations are FOLDED into the claimless identity matrix at backend/src/library/library.controller.spec.ts:460-470. Each route row at lines 407-449 makes the same controller call; the callback at lines 465-468 asserts ForbiddenException and no service call. The construction-only declaration is covered by `should list books` at line 94, which checks both result and exact delegated tenant/actor arguments.

Mapping rule: titles ending `user absent` or `null` map to `request with user absent`; `falsy tenant/sub` maps to that same matrix shape; `user-empty` maps to `request with user empty`. Route names are preserved. Full original-line-to-expanded-title mappings are retained in the final JSON inventory.

    nice -n 10 pnpm --filter backend exec jest src/library/library.controller.spec.ts --maxWorkers=2 --colors=false
    Tests:       61 passed, 61 total

Mutation rule fixed before execution: first twenty removed non-construction library declarations ordered by original line. These twenty source declarations map to sixteen distinct runtime matrix rows (four old `null` declarations duplicate old absent-user calls). Each production method body was replaced only in the owned scratch tree with `return { wrong: true };`; all selected rows failed at spec line 465, and exact original production bytes were restored.

    nice -n 10 node /Users/milton/.hermes/cache/scratch/g11-c01.MW5MEt/mutations.mjs
    C01 FOLDED_SAMPLE held=20/20 unique_rows=16 production_bytes_restored=true
    C01 RESTORED_FOLDED Tests:       45 skipped, 16 passed, 61 total
