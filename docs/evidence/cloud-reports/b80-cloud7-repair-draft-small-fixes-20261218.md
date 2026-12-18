REPAIR draft-small-fixes: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none

- BASE: feature/b80-cloud8-draft-prs-899-900-902-903-895-892-20261218 @ 9d9cc8934 (matches the verdict).
- DELIVER: feature/b80-cloud7-repair-draft-small-fixes-20261218; fix commit ccbea63d4, this report on top of it.

## What changed
1. Finding 1 (should-fix, test gap): academic-calendar-prisma-validation.spec.ts: the term update payload now also
   sends a date-only `end_date: '2026-04-30'` and asserts `data.end_date` equals `new Date('2026-04-30T00:00:00.000Z')`.
   The real offline Prisma client then refuses a raw string as well. No product code changed.
2. Same-class sweep (INV-VERIFY-013): I mutated every academicCalendarDate end_date write the branch adds. The year
   create (service:51) and term create (helper:66) writes were already killed (2 failures each). The year update write
   (academic-years.service.ts:119) SURVIVED (1815/1815 passed). academic-calendar-dates.spec.ts "academic year
   update writes each bound" now sends and asserts end_date too.
3. Verdict note 9 (pre-existing): in ci-local-gates.sh:1976 the 'blueprint reconciliation mutation proofs' floor
   was raised from 23 to 24, the measured count. This tightens it.
- Not changed: note 3 (activation read outside the write transaction) is acceptable per the verdict. Note 6
  (selftest not cited by name) passes traceability. Note 7 (WELFARE D4 anchor names a missing file) is pre-existing
  and outside this range; check_specs.py has the same 4 errors at BASE.

## Commands (last lines)
- `npx jest src/academic` (restored tree): `Tests: 1815 passed, 1815 total`, exit 0
- `npx jest src/academic/academic-calendar-prisma-validation.spec.ts`: `Tests: 4 passed, 4 total`, exit 0
- `npx jest src/academic/academic-calendar-dates.spec.ts`: `Tests: 8 passed, 8 total`
- `NODE_OPTIONS=--max-old-space-size=11000 tsc --noEmit -p tsconfig.json` (backend): exit 0, no output
- eslint --max-warnings=0 on the 2 changed specs: exit 0; `prettier --check` on them: `All matched files use Prettier code style!`
- `bash -n scripts/ci-local-gates.sh`: exit 0
- `node scripts/check-spec-traceability.mjs`: `PASS`, exit 0 (526 clauses, 108 gates, 0 UNENFORCED)
- python_test_floor (sourced from the gate) 'blueprint reconciliation mutation proofs' 24: `PASS (24 tests, floor 24)`, exit 0

## Mutation proofs (restored by cp from a saved copy each time; git status shows only intended files)
- M6 term update `end_date: input.end_date as string` -> prisma-validation spec `1 failed, 3 passed` (exit 1). Restored: src/academic 1815 passed.
- Year update end_date -> raw `input.end_date`: BEFORE `1815 passed` (survivor); AFTER `1 failed, 1814 passed`
  ("academic year update writes each bound as a UTC-midnight Date"). Restored: 1815 passed.
- Year create / term create end_date -> raw value: `2 failed, 1813 passed` each (already killed, no change needed).
- Floor 24 with one test disabled (23 run): `FAIL: ... (exit 0, 23 tests, floor 24)`, status 1. Restored: PASS 24.

## Not run in the cloud
- Docker canonical backend verification (no daemon); full ci-local-gates.sh; coverage floors; semgrep ratchet.
- tsc at the RULES heap of 6656 MB: not attempted. The verdict saw it OOM; 11000 MB passes.

## Decisions needed from the CTO
- None for this repair. Carried over from the verdict: raise the RULES.md typecheck heap (6656 MB OOMs).

## LESSONS
- Partial-bound test | anomaly: a case named "writes each bound" asserted one bound, so the second write went
  untested twice (term and year update) | instance fix: both cases now send and assert end_date | tool cause: the
  verifier's mutation list only mutated the line named in the finding (verdict M6), and nothing enumerates every
  changed write | class check: a mutation of every `academicCalendarDate(` write in src/academic, each killed
  (proved both ways above) | not built as a gate: a whole-repo mutation runner is a CTO-scale decision.
- Floor drift | anomaly: a python floor was below its real count (23 vs 24) | fix: set to 24 | tool cause:
  python_test_floor (ci-local-gates.sh:1054) only checks `>=`, so an added test never surfaces | class check
  proposed: a floor==count audit over every python_test_floor/node_test_floor call | not built (needs a clause id
  this task does not reserve).
