# Row close: feature 12 FR-005 (acceptance implementation_refs bound to the D3/D4 change), 2026-11-28

Branch `feature/rowclose-12-acceptance-refs-20261128`, from the dev tip `f1f8335526`.
Spec: `features/feature-12-department-acceptance.md`.

## FR-005 (`BP-BLUEPRINT-0171-001`)

**Kind:** (a). The documents specify the missing behaviour.

**Why it was uncredited:** `implementation_refs` were read from git, but nothing tied a named commit to the row's own D3/D4 change. Any real commit by another author could be named, so the implementer's evidence would count as independent (independent verification 2026-11-27).

**Sentences relied on**

- `features/feature-12-department-acceptance.md:40` (FR-005): "The validator MUST receive the implementation author of each row as an input (`DepartmentAtomicRow.implementation_authors`, taken from the commit/receipt identities of the D3/D4 change, never from a free-text field) and MUST mark any evidence item whose author is in that set `NOT_INDEPENDENT`; a row whose only evidence for a category is `NOT_INDEPENDENT` stays `APPLICABILITY_PENDING` for that category."
- `features/feature-12-department-acceptance.md:99` (Key Entities): "`implementation_authors` (commit/receipt identities of its D3/D4 change)".
- `features/feature-12-department-acceptance.md:406` (C5): "the declared D2 write paths contain only the pure helper and its spec, and D3 to D5 only the `departments` module files and specs. | The task catalogue is the graph's authority".
- `features/feature-12-department-acceptance.md:528` (traceability): "Implementation boundary (D3/D4)" is `backend/src/departments/departments.service.ts`.
- `features/feature-12-department-acceptance.md:231` (O-12-1): "Evidence is NOT_INDEPENDENT when produced by the same human as the implementation or within the same agent session tree".
- `BLUEPRINT.md:1480-1482` (5.3): "Each accepted family must have a requirement-to-recovery traceability chain and an explicit applicability row for every global criterion. Independent evidence must cover at least ...".
- `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`: `PRODUCT-D3-` and `PRODUCT-D4-BPA-DEPARTMENT-ACCEPTANCE` declare `write_paths` (the 17 `backend/src/departments/**` files) for requirement `BP-BLUEPRINT-0171-001`. D2 declares only the helper and its spec.

**What was built**

- `backend/src/common/graph-department-acceptance-boundary.helper.ts` (new). `parseImplementationBoundaries(tasksJson)` maps each requirement to the sorted, unique `write_paths` of the D3 and D4 tasks that name it. If the catalogue is missing, cannot be parsed or has an index that does not resolve, it fails with `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT` and row key `tasks`.
- `graph-department-acceptance-identity.helper.ts`. `ImplementationIdentitySource` now takes `(ref, boundary)`. `gitCommitIdentitySource` returns identities for a named commit only when all three of these hold; otherwise it returns none:
  - `git diff-tree --no-commit-id --name-only -r --root <sha>^{commit}` lists at least one boundary path. A merge commit lists nothing without `-m`, so it never binds.
  - `git merge-base --is-ancestor <sha> HEAD` succeeds.
  - The existing `^{commit}` peel succeeds.
  `resolveDepartmentRows(inputs, source, boundaries)` refuses two kinds of row as malformed input naming the row key: a row whose requirement has no D3/D4 boundary (`no D3/D4 implementation boundary for the requirement`), and a row naming a commit that is not a change to that boundary (`commit:<sha> is not a D3/D4 change of this row`).
- `graph-department-acceptance-report-runner.ts`. `tasksJson` is a new report input. The CLI reads `docs/product/PRODUCT_DEVELOPMENT_TASKS.json` through the existing reader only when `--rows` is given. The wrapper `backend/scripts/department-acceptance-report.ts` is unchanged (it is outside the job lanes) and still type-checks.
- `PLATFORM_INVARIANTS_SPEC.md` INV-VERIFY-091 "Enforced by" now describes the binding.
- Tests:
  - Fixtures `fixtureTasksJson`, `FIXTURE_D2/D3/D4_PATH`.
  - `graph-department-acceptance-boundary.helper.spec.ts`: parser behaviour and every malformed branch.
  - `graph-department-acceptance-fr005.repo-contract.test.ts` (host-only, gate [84]): against the real catalogue, the boundary for `BP-BLUEPRINT-0171-001` equals the union of the D3 and D4 write paths and excludes the D2 helper.

**Proof test title** (`backend/src/common/graph-department-acceptance-rows-fr003-006.spec.ts`; the old `NOT_PROVEN (...)` title is replaced):

"BP-BLUEPRINT-0171-001 FR-005: the validator receives each row's implementation authors as an input read from the commit identities of its own D3/D4 change (a named commit must change a D3/D4 write path the task catalogue declares for the row's requirement, be a non-merge commit in HEAD's history, and is never a free-text field), marks evidence by any of them NOT_INDEPENDENT, and a category whose only evidence is NOT_INDEPENDENT stays APPLICABILITY_PENDING"

The test runs these real helpers with a fake git object store:
- the implementer's D3 commit;
- another author's real commit that touches only the D2 path;
- a merge commit;
- a boundary commit that is not in HEAD's history.

Only the first one resolves. A row naming any of the others, alone or next to the real commit, is malformed. A row whose requirement has no boundary is refused before git is asked. A missing catalogue fails closed (`... MALFORMED_INPUT tasks`).

**Mutation results** (`npx jest src/common/graph-department-acceptance-rows-fr003-006 -t 'BP-BLUEPRINT-0171-001 FR-005'`)

| Mutation in `graph-department-acceptance-identity.helper.ts` | Result |
|---|---|
| M1: return identities without the boundary check | `Tests: 1 failed, 50 skipped, 51 total` |
| M2: drop the `merge-base --is-ancestor ... HEAD` call | `Tests: 1 failed, 50 skipped, 51 total` |
| M3: drop the missing-boundary refusal | `Tests: 1 failed, 50 skipped, 51 total` |
| Restored | `Tests: 50 skipped, 1 passed, 51 total` |

M3 first survived, because the empty boundary still caused a refusal through the source. The test now asserts the refusal reason and that git is never asked, and M3 fails it.

**Real git check** (wrapper run with `ts-node`, real catalogue, real git):
- `62201359c5` (last non-merge commit touching `departments.service.ts`) resolved, and the verdict table was computed.
- `3d5dd17b2a` (a real commit outside the boundary) and the merge `f1f8335526` both printed `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT BP-BLUEPRINT-0171-001|backend:GET /api/v1/departments/:id` and exited 2.

**CTO must regenerate:** nothing. There is no endpoint, DTO, migration or generated file.

**Open questions**

1. The row can still leave out one of its own D3/D4 commits. A row that names only one real boundary commit by author X, while the implementer's own boundary commit goes unnamed, still resolves to X alone. FR-005 says "the D3/D4 change" but does not define where that change starts. The question for the owner: is a row's D3/D4 change (i) exactly the commits it names, as built, or (ii) every non-merge commit in HEAD's history that touched the row's D3/D4 write paths?
   - Answer (i) needs nothing further.
   - Answer (ii) means deriving the authors from `git log HEAD -- <boundary>` instead of the names, which is more conservative and treats every historic author of the departments module as an implementer.
2. The independence rule compares commit-author, commit-committer and `Claude-Session` identities (O-12-1). Agent sessions that share a parent are only detected when the trailer is present.

**Environment note:** `npx tsc --noEmit -p tsconfig.build.json` reports 19 errors, all `'restricted_at' does not exist in type 'clinic_visitsWhereInput'`. That is a stale generated Prisma client on this host, in files this change does not touch. No error names a file changed here, and a project-config type check of the changed specs and the wrapper exits 0.
