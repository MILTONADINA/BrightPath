# G64: replace assertion-free and vacuous backend tests with real proofs (pre-flight row G6.4), one partition per worker

Your prompt gives PARTITION (0 to 5). BASE: `feature/first-school-integration-20261215` at commit 3cb2ce2e9d (fetch the branch, then create your branch at exactly that commit). DELIVER: `feature/b80-cloud6-real-tests-p<PARTITION>-20261218`.

## Situation

Pre-flight row G6.4 requires that tests prove behaviour. A census found about 2,383 test blocks under `backend/src` with no assertion and 26 vacuous tests (assertions that cannot fail, for example `expect(true).toBe(true)`, `expect(x).toBeDefined()` on a value the test itself just constructed, a mock asserted against itself, or a test whose only expectation is that a module "is defined"). Such tests inflate counts and hide regressions.

## Your partition

List the top-level directories of `backend/src` sorted with `LC_ALL=C sort`; number them from 0; your partition is every directory whose index modulo 6 equals PARTITION. Work only inside those directories (spec files only: `*.spec.ts`, `*.spec-helper.ts`; never product code; if a real test exposes a product defect, do NOT fix the product: keep the failing expectation out of the suite as a clearly named `it.todo`-free report entry in your report with file:line, the expected and the actual behaviour).

## Do

1. Measure first with a script you keep in your report (not in the repo): for every `it(`/`test(` block in your partition, does its body contain an `expect(` (or an `await expect`, an `assert`, a `rejects`/`resolves`, a supertest `.expect(`), directly or through a helper it calls in the same file? Count assertion-free blocks and vacuous ones per file.
2. For each such block, highest-risk files first (auth, authorization, tenancy, money, identity, release-authority before pure formatting helpers): read the code under test and the test's title, then make the test prove what its title says with real assertions on real behaviour: the returned value or thrown error code, the exact arguments of the persistence call INCLUDING the tenant and school predicates (the backend's Prisma client bypasses row-level security, so a missing tenant predicate is a real defect: assert them), the refusal path, the audit/denial record. If the title claims a requirement row (feature id and row label) but the test cannot honestly prove it, keep the assertions you can make and add `NOT_PROVEN` plus the true reason to the title. If a block is a duplicate of a stronger test in the same file, delete the weaker one only when the stronger covers every case (say which). Never weaken or delete a real assertion; never add a skip/only/todo; no `as any` or other suppressions (build properly typed fixtures; reuse the module's existing spec helpers).
3. Mutation spot-check: for at least one in five rewritten files, break the behaviour the new assertion covers (in a scratch copy or by a temporary edit you revert by copying the saved file back) and show the test fails.
4. Run each touched spec file (`cd backend && npx jest <path> --coverage=false`), then all touched files together twice; backend typecheck for specs is not run by jest (it transpiles only), so also run `cd backend && NODE_OPTIONS=--max-old-space-size=6656 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` if the repo's tsconfig includes specs (check; if specs are excluded, type-check your changed specs with the spec tsconfig the repo provides, or say that none exists); eslint on changed files from `backend/`.
5. Commit in small commits per directory and push after each (partial work must survive your hard stop).

First line of your report: `REAL TESTS p<PARTITION>: <n> assertion-free and <v> vacuous blocks found, <r> rewritten, <d> removed as duplicates, <k> left (why), product defects exposed <m>`; then the list of exposed product defects with file:line; the mutation spot-checks; LESSONS.
