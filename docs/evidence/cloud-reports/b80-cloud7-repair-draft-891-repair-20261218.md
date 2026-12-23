REPAIR draft-891-repair: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none (old notes 2-4 of the draft-891 verdict still stand for the CTO)

DELIVER: feature/b80-cloud7-repair-draft-891-repair-20261218 (BASE feature/b80-cloud7-repair-draft-891-20261218 @ 656ed8d20)
Head SHA: the commit that adds this file (see `git log -1` on the branch).

## What changed
- should-fix 1 (RULES: no `as unknown as`): backend/src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts:65-66.
  The stub is now typed: `const statements: Pick<RecordBoundaryStatementCohortService, 'page'> = { page };`
  and passed as `statements as never`, the form the sibling statement-cohort.controller.delegation.spec.ts:77 already uses.
  The double cast hid the stub's shape from the compiler; the annotation now checks `page` against the real signature.
- Other instances on the branch: `git diff 3cb2ce2e9d HEAD -- . ':!docs' | grep -E '^\+' | grep -cE 'as unknown as|as any|eslint-disable|ts-ignore|ts-expect|\.skip\(|\.only\(|\.todo\(|\|\| true'` -> `0`.
- Note 2 (grant read tenant predicate): no change; the verdict shows it is pinned by the role-grants suite.

## Commands (last lines)
- `npx jest src/record-boundaries/finance/statement-cohort.BP-STATEMENT-VIEW-001.spec.ts` -> exit 0, `Tests: 13 passed, 13 total`
- `npx jest src/record-boundaries/finance src/auth/role-grants/role-grant-rebinding.spec.ts src/release-catalogue src/auth/public-surface-census.G25.spec.ts --maxWorkers=3` -> exit 0, `Tests: 534 passed, 534 total` (53 suites)
- spec file typecheck (temporary tsconfig extending backend/tsconfig.json with only this file, types jest+node; removed afterwards) -> `tsc=0`, 0 `error TS`
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proof
- Stub mutated to `{ page: 42 }` -> tsc exit 2: `error TS2322: Type 'number' is not assignable to type '(tenantId: string, studentId: string, scope: ActorOrganizationScope, query: RecordBoundaryStatementPageQueryDto) => Promise<...>'`.
  Restored by cp, `cmp` equal -> tsc exit 0. Under the old `as unknown as` the stub's shape was unchecked.

## Could not run here
- Canonical Docker backend battery (no Docker daemon); full ci-local-gates.sh.

## LESSONS
- anomaly: a forbidden `as unknown as` in an added spec line passed the draft review and its first verdict
  | instance fix: typed Pick stub (above)
  | tool cause: backend/tsconfig.json excludes `**/*.spec.ts` and ts-jest is transpile-only, so nothing types spec stubs, and no gate scans added spec lines for the RULES suppression list
  | class check: NOT added here (would be a new gate needing a reserved clause id; this task reserves none). Proposed: a diff-scoped scan of added lines for the RULES suppression list in ci-local-gates.sh under a CTO-reserved clause
  | proof: the grep above over BASE..HEAD finds 1 hit before this commit and 0 after
