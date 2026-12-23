# b85 ledger integrity: academic-6 and academic-11

Written 2026-12-22 before any change to the ledger, on head 584e3b74ee.

## Red lines before the change

`python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .` (section [66]):

    FAIL: ledger[6] regression_test backend/src/academic/courses.service.spec.ts changed since CLOSE
    FAIL: ledger[11] regression_test backend/src/academic/terms.service.spec.ts changed since CLOSE

`python3 -B scripts/masterpiece/loop.py status` (section [48], `scripts/ci-local-gates.sh:2127`), exit 2:

    ERROR: ledger integrity failed: ledger[6] regression_test backend/src/academic/courses.service.spec.ts changed since CLOSE; ledger[11] regression_test backend/src/academic/terms.service.spec.ts changed since CLOSE

The one check (`scripts/masterpiece/ledger_integrity.py:102-121`) is reached from two sections: [48] through
`loop.py:2321-2326`, and [66] directly (`scripts/ci-local-gates.sh:2330-2335`).

## 1. The ledger and the two entries

The ledger is `scripts/masterpiece/state.json`, array `ledger`.

| index | id | line | finding | regression test | pinned body_sha256 |
|---|---|---|---|---|---|
| 6 | academic-6 | state.json:3928 | courses list returned a bare array of at most 100 rows with no completeness signal (`courses.service.ts:77`) | `backend/src/academic/courses.service.spec.ts` | 224a4d158614a0ad68c5b7552b95bda999090e47cce06d3bba8673a145f2d04d |
| 11 | academic-11 | state.json:3998 | terms list capped at 100 ascending, newest terms dropped (`terms.service.ts:42`) | `backend/src/academic/terms.service.spec.ts` | 476fb1d4812ba84570e5e7eea019f0c935dd51899f9aa0cd12d3741bcfaa0435 |

Both fixes are commit ba1803c7e7 (PR #494, INV-TRUTH-004). Proving tests:

- academic-6: `describe('findAll')` at `courses.service.spec.ts:257`.
- academic-11: `describe('findAll')` at `terms.service.spec.ts:252`, including
  `INV-TRUTH-004: 101 terms give a newest-first page of 100 with hasMore` (line 272).

Recorded revert proofs (state.json, re-pinned 2026-12-22 on beb703c6ec): academic-6 reverted 3 failed of 23,
restored 23 passed; academic-11 reverted 2 failed of 29, restored 29 passed.

## 2. What changed since CLOSE

The pins equal the two files at c1017d8dae (this morning's re-pin). They do **not** equal the files at
4469c7f68e, the base the brief's `git diff` names; that base is older than the current pins. Since CLOSE the
only commit touching either file is ad0f20b679.

| file | old expectation | new expectation | class |
|---|---|---|---|
| courses spec, `findAll — branch edge cases` | rejects `ForbiddenException`; `profiles.findUnique` called with `id: undefined` | rejects with name and message; `findUnique` not called; no Prisma call at all | stricter |
| terms spec, `update with no arguments ...` | rejects `TypeError`; no findFirst, update or transaction | rejects `Tenant context required`; same three, plus no Prisma call at all | stricter |
| terms spec, 5 new cases (update x3, findOne, remove without tenant) | none | typed refusal before any query | added |

No assertion is weakened. The `findAll` paging tests that prove academic-6 and academic-11 are outside every
changed hunk.

## 3. What the workflow says

- `PLATFORM_INVARIANTS_SPEC.md:16299` (INV-VERIFY-075, falsified by): "a closed finding whose test body changed
  after CLOSE without a new revert-proven test". A new revert proof is therefore what permits the new pin.
- `MASTERPIECE_WORKFLOW.md:298-304` and `lifecycle-contract.json:209`: every CLOSED regression test unchanged
  since CLOSE and revert-proven.
- There is no tool that writes a pin (`body_sha256` is only read, by `ledger_integrity.py`). The repository's
  practice is a two-field edit of `state.json` after replaying the revert proof: CTO ruling in job
  20261208-185614 ("the sanctioned operation is to RE-CLOSE the entry with evidence"), and on this batch
  dfb49663ed, ba74516d1a and c1017d8dae among others.
- Path taken: **A**.

## 4. Revert proofs on this head

Product code equal to 584e3b74ee. Each mutation was made and undone by exact edit; `git status --short` printed
nothing after each restore. Command:
`nice -n 15 pnpm --dir <checkout> --filter backend exec jest src/academic/<spec> --maxWorkers=2`.

academic-6, `courses.service.ts` `findAll` returning `result.data` when no page or limit is given (pre-ba1803c7e7):

    ● CoursesService › findAll › INV-TRUTH-004: a call without page/limit returns the paged envelope, never a 100-row bare array
    ● CoursesService › findAll › should return flattened courses with programs
    ● CoursesService › findAll › should return null programs when course has no program_courses
    Tests:       3 failed, 20 passed, 23 total
    restored, three fresh processes, each:  Tests:       23 passed, 23 total

academic-11, `terms.service.ts` `findAll` returning the ascending `take: 100` array (pre-ba1803c7e7):

    ● TermsService › findAll › should return terms for tenant
    ● TermsService › findAll › INV-TRUTH-004: 101 terms give a newest-first page of 100 with hasMore
    Tests:       2 failed, 32 passed, 34 total
    restored, three fresh processes, each:  Tests:       34 passed, 34 total

## 5. After the re-binding

    ledger_integrity.py:  PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)
    loop.py status:       ledger_integrity: PASS (0 reasons)
