PORTAL REAL TESTS p3: 0 assertion-free and 0 vacuous found, 0 rewritten, 0 left, product defects exposed 0

DELIVER: feature/b80-cloud8-pt-partition-3-20261218 (head SHA: the commit that adds this file; parent 3cb2ce2e9d)
No invariant clause ids used (none needed).

## Base
- `git fetch origin feature/first-school-integration-20261215` gave 6511fbb0d, not 3cb2ce2e9d.
  3cb2ce2e9d is its ancestor; the 6 commits after it are 3 commits plus their 3 reverts;
  `git diff 3cb2ce2e9d 6511fbb0d | wc -c` printed 0 (identical trees). As D-more.md says, the branch was created at exactly 3cb2ce2e9d.

## Partition 3
Sorted with `LC_ALL=C sort` (`.` = files directly in src): 0 `.`, 1 components, 2 contexts, 3 features, 4 hooks,
5 i18n, 6 integrations, 7 layouts, 8 lib, 9 pages, 10 routes, 11 store, 12 styles, 13 tests, 14 theme, 15 tours,
16 types, 17 utils. Index mod 4 = 3: features, layouts, store, tours (38 files in total).
Test files in them: 1, `features/employment/FR-020.capability-grants.test.ts` (2 blocks). layouts/store/tours: none.

## Measurement (script kept in the session scratchpad, not in the repo)
Per `it(`/`test(` block (brace-matched body): assertion-free = no `expect(`, `assert*(`, `.rejects`, `.resolves`,
`expectTypeOf(` and no call to a same-file helper that contains `expect(`; vacuous = `expect(<literal>)` or
`expect(<identifier>).toBeDefined()`, then read by hand.
- Result for p3: `TOTAL blocks=2 assertion_free=0 vacuous=0`.
- Read by hand: block 1 loops over the 8-entry `EMPLOYMENT_PORTAL_CAPABILITIES` (the list cannot be empty, so the loop is not vacuous),
  checking null/undefined/[] -> false; block 2 checks a named grant -> true, another capability -> false, and the role label `ADMIN` -> false. These are real tests.
- Detector check: the same script over all of `src` flags candidates in other partitions (e.g. `components/identity/__tests__/identity-FR-007.test.tsx`), so it is live.

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> exit 0, `Done in 1m 23.9s`
- `pnpm --filter @brightpath/portal exec vitest run src/features/employment/FR-020.capability-grants.test.ts` -> exit 0, `Tests  2 passed (2)` (run twice, both exit 0)
- `pnpm --filter @brightpath/portal run typecheck` -> exit 0, `PASS`
- `cd apps/portal && npx eslint src/features/employment/` -> exit 0, no output

## Mutation proofs (capability-grants.ts; saved copy restored after each, `git status` clean)
- M1 `return granted.includes(capability)` -> `return granted.length > 0`: exit 1, `Tests  1 failed | 1 passed (2)`
- M2 empty/missing grant `return false` -> `return true`: exit 1, `Tests  1 failed | 1 passed (2)`
- Restored: exit 0, `Tests  2 passed (2)`

## What changed
Only this report. No test or product file needed a change.

## Not run in the cloud
Nothing that was needed was skipped. Playwright e2e was not run because it is out of scope.

## Decisions for the CTO
1. The partitions are badly unbalanced. Portal test files by partition: p0=88, p1=3218, p2=8, p3=1 (p1 holds
   `components` and `integrations`, plus `pages` and `tests`). Re-partition p1 by file (for example sorted path index mod N),
   not by top-level directory. The heuristic over all of src flags 55 assertion-free and 99 vacuous-candidate blocks, almost all outside p3. They have not been checked by hand.
2. `employmentCapabilityGranted` (features/employment/capability-grants.ts) has no production importer: only its test
   uses it. It is either a seam that has not been wired up yet or dead code. Confirm whether the FR-020 portal case screens are meant to consume it.

## LESSONS
- Base head moved | the branch was created at the named commit after proving the trees are identical | the brief names the commit, but the branch head
  moves (the pairs of commits and reverts after 3cb2ce2e9d) | class check: workers compare `git diff --quiet <named> FETCH_HEAD` before stopping; a tree-equal moved head is not a different base | proof: diff printed 0 bytes
- The first attempt to move the branch used `git reset --hard` and was blocked by `.claude/hooks/guard-dangerous-bash.mjs` | it was redone with
  `git branch -D` + `git switch -c <branch> <sha>` | the hook is correct (it guards shared trees) | class check: RULES already prescribes `switch -c` | proof: the hook refusal message
- Partition by top-level directory gives a 1-file partition | none | D-more.md PT partition rule | class check: count files per
  partition before dispatching (the loop shown in Decision 1) | proof: counts above
