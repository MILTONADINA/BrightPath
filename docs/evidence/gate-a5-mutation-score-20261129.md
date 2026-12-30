# Gate A5: backend mutation score (scorecard row A5, INV-VERIFY-070)

Date: 2026-11-29. Branch: feature/batch38-gates-20261129.

## The clause

INV-VERIFY-070 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`): "The PR MUST pass
full Tier A, keep A5 on the changed files, and pass a diff-scoped detector run with K = 4
when the diff touches a categorical-high path (tenant predicates, money, auth or session,
official-record writes)". Its "Enforced by" line was `PROCESS`; it now cites gate `[94]` for
the A5 part and keeps PROCESS for the PR-size and K-by-path part. Row A5
(`docs/architecture/MASTERPIECE_WORKFLOW.md`): "Backend mutation score, diff-scoped over an
allowlisted module set recorded in the receipt. Thresholds ratchet up only, from the first
measured run; report Stryker high and low at 80 and 60."

## What was built

- Stryker `@stryker-mutator/core`, `jest-runner`, `typescript-checker`, each pinned at
  exactly 10.1.1 as backend devDependencies (`pnpm-lock.yaml` and `backend/package-lock.json`).
  The root `stryker.conf.js` (vitest, portal paths, break 50, incremental on) was not reused.
- `backend/stryker.masterpiece.conf.mjs`: jest runner, coverageAnalysis perTest, thresholds
  high 80 / low 60 / break null, incremental off, concurrency 2, timeoutMS 60000 and
  timeoutFactor 3. `mutate` and the jest spec list come from the gate script (BP_MUTATE,
  BP_SPECS); the config throws when either is absent or empty.
- `backend/mutation-allowlist.json`: five modules and, for each, the only specs that run.
- `scripts/check-mutation-score.mjs` and `scripts/check-mutation-score.test.mjs` (25 hostile
  `node:test` fixtures, no Stryker process).
- Section `[94]` in `scripts/ci-local-gates.sh`, with its test floor 25.
- `scripts/canonical-backend-verification.mjs`: additive `mutation` receipt field.

Two things the first runs showed that shaped the config:
1. The TypeScript checker over the whole backend program (about 7,900 source files) was killed
   by the heap limit at 6 GB. The config therefore generates `tsconfig.mutation.generated.json`
   whose `include` is only the mutated files (their imports are followed); the script deletes it
   after the run. The checker still ran out of memory at 4 GB on the Prisma-importing helper, so
   the script passes `NODE_OPTIONS=--max-old-space-size=12288`.
2. Stryker's dry run executes every test the jest config matches, which is the whole backend
   suite. The allowlist names the specs per module and the config overrides jest `testRegex`
   with exactly those, so the whole suite is never run.

## The allowlist (five files, each under 200 lines)

| file | lines | category | specs executed |
|---|---|---|---|
| src/auth/leaf-school-resolution.helper.ts | 114 | auth / tenant | leaf-school-resolution.helper.spec.ts, leaf-school-resolution.verification.spec.ts, role-grants/request-school-capability-grants.helper.spec.ts |
| src/auth/native-session-cutoff.helper.ts | 56 | session | auth/native-session.spec.ts (the helper has no spec of its own) |
| src/common/student-relation-scope.helper.ts | 42 | tenant predicate | common/student-relation-scope.helper.spec.ts |
| src/finance/finance-platform-audit.helper.ts | 38 | official-record write (audit row in the delete's transaction) | finance/finance-platform-audit.helper.spec.ts |
| src/financial/financial-currency.helper.ts | 45 | money | financial/financial-currency.helper.spec.ts, finance/currency-explicit.fr-009.spec.ts |

Allowlist sha256 (sorted paths joined by newline): `ab7d807bcc403f2c6cc2c6af836096d086fcd6c7d95093b639b20111d5a2387a`.

## First measurement (`node scripts/check-mutation-score.mjs --all --record`)

Stryker reported "Done in 35 minutes and 54 seconds" (host load average 27 to 50). Concurrency 2
was kept: nothing timed out. Baseline `backend/.mutation-score-baseline.json` holds these true values:

```
file | score | band | killed | survived | no-coverage | timeout
src/auth/leaf-school-resolution.helper.ts | 80.95% | high | 17 | 4 | 0 | 0
src/auth/native-session-cutoff.helper.ts | 50% | low | 6 | 6 | 0 | 0
src/common/student-relation-scope.helper.ts | 50% | low | 1 | 0 | 1 | 0
src/finance/finance-platform-audit.helper.ts | 28.57% | low | 2 | 5 | 0 | 0
src/financial/financial-currency.helper.ts | 0% | low | 0 | 3 | 0 | 0
```

Every surviving or uncovered mutant (each is a test-writing task; none was excluded):

```
survivor: src/auth/leaf-school-resolution.helper.ts:71 Survived ArrayDeclaration -> "[\"Stryker was here\"]"
survivor: src/auth/leaf-school-resolution.helper.ts:112 Survived ConditionalExpression -> "false"
survivor: src/auth/leaf-school-resolution.helper.ts:112 Survived ConditionalExpression -> "false"
survivor: src/auth/leaf-school-resolution.helper.ts:112 Survived StringLiteral -> "\"\""
survivor: src/auth/native-session-cutoff.helper.ts:52 Survived BooleanLiteral -> "before[0].ended"
survivor: src/auth/native-session-cutoff.helper.ts:54 Survived ConditionalExpression -> "true"
survivor: src/auth/native-session-cutoff.helper.ts:54 Survived ConditionalExpression -> "false"
survivor: src/auth/native-session-cutoff.helper.ts:54 Survived EqualityOperator -> "capability[0]?.provider_pending === false"
survivor: src/auth/native-session-cutoff.helper.ts:54 Survived OptionalChaining -> "capability[0].provider_pending"
survivor: src/auth/native-session-cutoff.helper.ts:54 Survived BooleanLiteral -> "true"
survivor: src/common/student-relation-scope.helper.ts:40 NoCoverage ObjectLiteral -> "{}"
survivor: src/finance/finance-platform-audit.helper.ts:4 Survived StringLiteral -> "\"\""
survivor: src/finance/finance-platform-audit.helper.ts:31 Survived StringLiteral -> "\"\""
survivor: src/finance/finance-platform-audit.helper.ts:32 Survived StringLiteral -> "\"\""
survivor: src/finance/finance-platform-audit.helper.ts:34 Survived ObjectLiteral -> "{}"
survivor: src/finance/finance-platform-audit.helper.ts:35 Survived StringLiteral -> "\"\""
survivor: src/financial/financial-currency.helper.ts:28 Survived StringLiteral -> "\"\""
survivor: src/financial/financial-currency.helper.ts:43 Survived StringLiteral -> "\"\""
survivor: src/financial/financial-currency.helper.ts:44 Survived StringLiteral -> "\"\""
```

Lines are `file:line status mutator -> replacement`. Four of the five modules are below the
Stryker low band (60); only leaf-school-resolution is in the high band (80.95).

## How the gate fails closed

`[94]` first runs the 25 fixtures, then `node scripts/check-mutation-score.mjs`. Before any
Stryker run it fails on: an allowlist below 5 files, duplicate entries, an allowlisted file or
spec that no longer exists, a missing or malformed baseline, a baseline whose allowlistSha256 does
not match its own list (hand edit), an allowlist entry removed, an allowlisted file with no
baseline score, and any score in the working baseline below the baseline at the merge base with
`origin/dev`. After the run it fails on: a missing or empty report, a mutated file with no report
entry or no scoreable mutant, a Pending mutant, and any per-file score below its baseline
(exact integer comparison of detected/valid, never rounded). With no allowlisted file changed it
prints "no allowlisted file changed" and the allowlist hash, after those integrity checks pass.
`--all --record` is the only way to write the baseline and refuses when a score drops.

## The receipt field

`scripts/canonical-backend-verification.mjs` writes `mutation: {allowlistSha256, stryker, scores}`
into the canonical backend receipt (null when the repository has no baseline), read from the
tracked `backend/.mutation-score-baseline.json`, and `check` fails when the recorded field differs
from the baseline. The change is additive; `scripts/canonical-backend-verification.test.mjs`
gained one test (floor 20 to 21 in `[...]` registration).

Limit: the receipt records the baseline scores in force at that HEAD, not a fresh measurement of
the unchanged files; the fresh measurement is gate `[94]` on the files a branch changes.

## Verification run in this session

- `node --test --test-reporter=tap scripts/check-mutation-score.test.mjs`: 25 tests, 25 pass.
- `node --test --test-reporter=tap scripts/canonical-backend-verification.test.mjs scripts/canonical-backend-verification-deps.test.mjs`: 31 tests, 31 pass.
- `node scripts/check-spec-traceability.mjs`: 389 clauses, 101 gates, 375 mechanical, 14 PROCESS, 0 UNENFORCED (before: 100 gates, 374 mechanical, 15 PROCESS, 0 UNENFORCED).
- `bash -n scripts/ci-local-gates.sh`: exit 0.
- `node scripts/check-mutation-score.mjs` (diff mode, no allowlisted file changed): exit 0; with the baseline moved away it exits 1 ("baseline is missing"); with one hash digit edited it exits 1 ("allowlistSha256 does not match its own allowlist").
- `npx tsc --noEmit -p tsconfig.json` in backend: exit 2 with ONE error, not zero:
  `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14): error TS2352`. That file is
  untouched by this change (last commit a679b63bdd); this change adds no TypeScript. It is left for
  its owner: the fix is a typed mock, and a cast is not allowed here.
