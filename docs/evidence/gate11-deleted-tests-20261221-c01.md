# Gate 11 deleted declarations — continuation c01

Status: PARTIAL (teacher complete; five assigned files remain).
Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch: 0ff3060c91.

TeacherService: 129 base declarations, 110 at launch, 118 after restoration. Eight unasserted zero-argument calls are restored with typed rejection or exact result/call assertions. Eleven other removed declarations have surviving behavior or renamed coverage; the complete line-bound inventory will be included as this continuation finishes.

Verification command:
    nice -n 10 pnpm --filter backend exec jest src/teacher/teacher.service.spec.ts --maxWorkers=2 --colors=false
    Tests:       118 passed, 118 total

Lint command:
    nice -n 10 pnpm --filter backend exec eslint src/teacher/teacher.service.spec.ts --max-warnings=0
    C01 TEACHER ESLINT PASS

Follow-up: backend/src/teacher/teacher-classes.service.ts:120 permits the out-of-signature zero-argument roster read with undefined predicates. The restored test records current behavior, not HTTP authorization; product source is outside this lane.
