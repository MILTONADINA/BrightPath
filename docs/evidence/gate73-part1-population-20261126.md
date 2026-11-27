# Gate [73] part 1: pre-existing migrations identified by name and content (2026-11-26)

Scope: `scripts/check-migration-review.mjs`, `scripts/migration-review-baseline.json`,
`scripts/fixtures/migration-review/*.test.mjs`, clause `INV-TENANCY-030` in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, and this document. No
migration, no `scripts/ci-local-gates.sh`, no baseline entry and no finding
rule was changed. Basis: `docs/evidence/gate73-migration-review-debt-20261126.md`
(commit `064f6394f0`). All runs were local; no database or remote was touched.

## What was wrong

The checker treated every migration named before `reviewFrom` (`20261110184417`)
as pre-existing, pinned only by the count and sha256 of the sorted file NAMES.
`58b8f8663d` renumbered 362 reviewed migrations below the cutoff, which took
them out of review (about 544 findings hidden; the gate reported 7 findings plus
a pin mismatch). A file's content was never bound, so an edited pre-existing
file was accepted, and the only defence against a back-dated new file was the
name-set pin.

## What changed

- The pre-existing population is `preexisting.files` in the baseline: 264
  `{name, sha256}` pairs, sha256 of the file bytes. They are the `*.sql` files
  below `20261110184417` in `git ls-tree 68076acae8 supabase/migrations/`. Each
  hash was taken from `git show 68076acae8:<path>` and compared with the file
  at HEAD: 264 of 264 are byte-identical under the same name.
- `preexisting.count` (264) and `preexisting.sha256` pin the list. The digest is
  sha256 over the name-sorted lines `<sha256>  <name>\n`, which is the same as
  `shasum -a 256` of that text. It is
  `3f52824fdcfc84838c6c5cb9ed0c33c43743aeb1d61c77cc9e5a26d3b1de14d5`, and the
  shell and the checker's `populationDigest` produce the same value.
- Rule (`classifyPopulation`): a migration is pre-existing only when its name
  AND content match a pair. Everything else is reviewed:
  - a new file with any timestamp, including one dated before every existing file;
  - a pre-existing file under a new name; its old name also fails the pin as missing;
  - a pre-existing file whose bytes changed; it also fails the pin as changed.
  A list that does not match its count or digest, or that has a malformed or
  duplicate pair, fails, and nothing is treated as pre-existing.
- `reviewFrom` is removed from the committed baseline. `evaluate()` refuses any
  baseline that carries `reviewFrom` with a value other than `'0'`. Existing
  callers still pass `reviewFrom: '0'` as a review-all literal: the FR-007/FR-015
  test files and `scripts/check-migration-review.system-email.test.mjs`. Nothing
  else reads the field.
- `historyDebt(replayed, preexistingFiles)` now takes the Set of pre-existing
  file names instead of a timestamp, and throws on a non-Set.
- `historyDebtCeiling` is pinned at 43, the value measured under the content
  population. It was `null`, with 80 debt tables printed under the cutoff.
- `entries: []` and `ceiling: 0` are unchanged.

## Gate result after the change (expected FAIL)

`node scripts/check-migration-review.mjs` exits 1 with 1237 problem lines. All
1237 are review findings; there is no population or debt problem.

| | count |
|---|---|
| migrations at HEAD | 675 |
| pre-existing by name and content | 264 |
| reviewed files | 411 |
| reviewed tables | 940 |
| FR-015 history debt (pre-existing) | 43 (ceiling 43) |

| rule | findings | evidence document |
|---|---|---|
| RLS_DISABLED | 0 | 0 |
| POLICY_MISSING | 0 | 0 |
| USING_POLICY_MISSING | 0 | 0 |
| WITH_CHECK_MISSING | 0 | 0 |
| INDEX_MISSING | 227 | 227 |
| RESTORE_PATH_MISSING | 902 | 902 |
| SCOPE_INVALID | 62 (60 MISSING_TENANT_WITHOUT_CLOSED_CLASS, 2 CLOSED_CLASS_WITHOUT_OWNER) | 62 (60 / 2) |
| HISTORY_NOT_APPEND_ONLY | 38 | 38 |
| DYNAMIC_DDL | 8 | 8 |
| total | 1237 | 1237 |

Every count matches the evidence document.

## Proofs run

- `node scripts/check-migration-review.mjs --selftest` passes. The selftest now
  includes the population cases from `populationSelftest()`:
  - (a) back-dated new file reviewed;
  - (b) a renamed file is reviewed and fails the pin, unless it is listed under its new name;
  - (c) a one-byte change fails the pin and the file is reviewed;
  - (d) the digest is stable (pinned literal), order-independent and binds content;
  - a list edited without its digest fails, and a timestamp cutoff is refused.
- `FR-007.migration-review.test.mjs`: 21 tests, 21 pass (floor 16). It had 16
  tests, 2 failing at `064f6394f0`.
- `FR-015.history-append-only.test.mjs`: 9 tests, 9 pass (floor 8).
- `scripts/check-migration-review.system-email.test.mjs`: 5 of 5 pass, unchanged.
- Changed existing cases:
  - The back-dating ratchet case now asserts that the back-dated file is reviewed. It used to assert that the name pin broke.
  - The committed-baseline case asserts that there is no `reviewFrom`, the source is `68076acae8`, the count is 264, feature 14 is not listed and the ceiling is 43.
  - The live-chain case no longer asserts zero problems, because the gate is expected to fail in this part. It asserts that the population pin holds on the live chain (264 pre-existing, no population problem), that every problem is a reviewed finding, and that the debt is within its ceiling. Gate [73] itself still runs the full check and fails.
- Mutations, both in a scratch copy of `supabase/migrations`:
  - Renaming `20260529000000_job_queue.sql` to `20260529000001_job_queue.sql`
    reports the old name as missing and reviews `job_queue` under the new name.
  - Appending one byte to `20260529000000_job_queue.sql` reports
    `changed content` and reviews `job_queue`.
- `run_proof` lines in `.github/workflows/gate-integrity.yml` and
  `workflow-guard-tests.yml` that read the spec pass at or above their floors:
  - `check-governance-bootstrap-source` 29 (floor 29)
  - `check-masterpiece-lifecycle` 33 (floor 28)
  - `session-custody-channel-policy` 9 (floor 9)
  - `verify-session-custody-claims` 11 (floor 9)

  None of those workflows names the checker, the baseline or the fixtures.
- `node --test scripts/script-tests-registered.test.mjs`: 9 of 10 pass. It
  fails the same test as an `origin/dev` export, with the same output apart
  from durations.
