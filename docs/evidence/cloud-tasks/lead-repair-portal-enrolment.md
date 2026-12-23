# b86 cloud repair: portal enrolment (memberships screen)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/portal-enrolment-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `55957cf48bdbda91ac2fd273dcc249a9e84e7905`; otherwise stop and report.
> Then, on your own branch, merge `origin/dev` (it must contain `5e4c37e812`) and `origin/feature/enrolment-read-helper-s1-20261222`
> (it must be at `616c58c53f59c4e93b7d5b46222f4bbe6f381a27`; if it moved, stop and report).
> Deliver ONE new branch `feature/cloud-portal-enrolment-fix1-20261222`; push only that branch; open no pull request; merge nothing into any other branch.
> Commit `docs/evidence/cloud-portal-enrolment-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The verdict being repaired

A verifier on the Mac judged head `55957cf48b`: FIX (0 blocking): criterion 3 unproven, the piece turns gate sections [36] and [99] red; this head is not joinable.
Gate state of the judged head: red: [36 (head only: the piece), 99 (head only: the piece), 51 (red on the base too; passes on the merged tree with dev, fixed by 7b27b1fe9e), 68 (red on the base too; files not in the piece; dev reworded both in 5c2504d6d2), 89 (red on the base too; passes on the merged tree with dev)]; green: [3, 5a, 8, 9 typecheck, 10, 14, 15b changed files, 21 discovery and outcome claims, 23, 33, 34, 37, 38, 39, 41 checkers run, 44, 45a, 48 reachability, 49, 52, 53, 57, 59, 64, 67, 75, 85, 87, 90, 92, 93, 97, portal release calls]

Its findings, word for word:

```json
[
 {
  "id": "F1",
  "marked": "follow-up (not money, tenant or permissions), but it keeps criterion 3 unproven: fix before ACCEPT",
  "where": "apps/portal/src/tests/enrolment-memberships/published-paths.test.ts:1-8",
  "finding": "Gate [36] is red because of the piece: the suite imports only vitest and reads the sources through import.meta.glob, which the checker does not count as touching product code.",
  "probe": "node scripts/check-portal-orphan-tests.mjs apps/portal/src -> FAIL: 1 portal test file(s) reference no product code",
  "fix": "Add `import { ENROLMENT_PATHS } from '@/lib/api/enrolment-memberships/operations';` and assert on it (probed: gate passes, test passes)."
 },
 {
  "id": "F2",
  "marked": "follow-up (not money, tenant or permissions), but it keeps criterion 3 unproven: fix before ACCEPT",
  "where": "apps/portal/src/pages/academic/enrolment-memberships/useEnrolmentWrite.ts:30",
  "finding": "Gate [99] is red because of the piece: the new crypto.randomUUID() call is not in docs/security/inventories/crypto-inventory.json.",
  "probe": "node scripts/security-inventories.mjs --check -> crypto-inventory.json is stale",
  "fix": "node scripts/security-inventories.mjs --write and commit (the only drift is this one entry)."
 },
 {
  "id": "F3",
  "marked": "follow-up; settle before the screen is routed",
  "where": "apps/portal/src/lib/api/enrolment-memberships/reads.ts:30-45; backend/src/common/student-list-scope.helper.ts:120-123",
  "finding": "Criterion 2 holds for enrolling and for classes but not strictly for listing learners. GET /students takes no school, so the learner choice is every school the caller may already read, unlabelled. A person with a profile school A who also reads school B (tenant-wide or multi-school role rows, or a batch grant at B) sees B learners on the screen for A. No permission is exceeded (same rows as the student list) and the server refuses to authorize or enrol them. A grant-only person with several grant schools and no profile school gets no current school and no request at all.",
  "probe": "studentListScopeWhere(rows [], grantedSchoolIds [b, a]) -> {\"organization_id\":{\"in\":[\"school-a\",\"school-b\"]}}; reads.ts sends only page, limit, search. Refusal of a foreign learner: assertLearnerAtSchool, enrolment-create-helper.ts, and BP-ENROLMENT-CREATE-001.spec.ts (passing).",
  "fix": "Backend work outside this lane: a school filter on GET /students (rows carry no school id, so the portal cannot filter)."
 },
 {
  "id": "F4",
  "marked": "follow-up; routing prerequisite (builder states it)",
  "where": "docs/evidence/portal-enrolment-store-decision.md",
  "finding": "A learner enrolled here is read by no attendance, grade, fee-obligation, student-list or withdrawal path, which use student_enrollments. Not blocking only because nothing mounts the screen; routing it for a school that uses fees would make it a money matter.",
  "probe": "git grep enrolment_memberships over backend/src: only create, batch, cohort capacity and learner onboard read it."
 },
 {
  "id": "F5",
  "marked": "follow-up",
  "where": "apps/portal/src/lib/api/enrolment-memberships/reads.ts (published filter, cursor loop, learner `more` flag)",
  "finding": "Three behaviours have no test: the published-status filter, following the class cursor, and the learner-list truncation notice. All three mutants survive.",
  "probe": "mutants \"class status filter removed\", \"class cursor paging dropped\" (39 passed), \"learner more flag dropped\" (39 and 21 passed)."
 },
 {
  "id": "F6",
  "marked": "follow-up (read from the code, not probed)",
  "where": "apps/portal/src/pages/academic/enrolment-memberships/MembershipPanel.tsx:51-64",
  "finding": "If a prerequisite is authorized while an enrolment is still pending, the enrolment success handler clears every field, including the record just handed over. The record id stays shown in the first panel.",
  "probe": "none"
 }
]
```

## Task (CTO: all of this in the same repair, before any routing)

1. SCHOOL SCOPE, not optional: the learner list has no current-school filter (F3). Give it an explicit school predicate,
   with a failing test first that a second school's learners in the same tenant are not listed. The school is checked against
   what the caller may read; a caller-named school is never trusted by itself.
2. THE STORE (owner decision 2026-12-22): the enrolment store is memberships behind ONE read helper, no backfill, no stored
   row moved (F4). The piece reads through that helper (head `616c58c53f`) and writes nothing beside it. Say which of the
   attendance, grade, fee-obligation, student-list and withdrawal paths now see a learner enrolled here, with a test each.
3. F1 ([36]): make that test drive product code. F2 ([99]): run `node scripts/security-inventories.mjs --write`, never edit
   the inventory by hand.
4. F5 and F6: repair them if they stay inside this lane; otherwise list them under `not_done`.
5. Say in your report which of gates [51], [68], [89] are still red on `origin/dev` ITSELF (run them on dev): a red on dev is
   repaired on dev first, not here.

No allow marker, no baseline moved, no assertion weakened. Run your own tests and every section of
`scripts/ci-local-gates.sh` the changed files feed that needs no Docker ([36], [43], [44] at least, because backend files
change). Report `verdict`, `red`, `green`, `gates_on_head`, `dev_reds`, `lane`, `commits`, `waits_on`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it (OpenAPI with
`pnpm --filter backend swagger:export` where a route or DTO changes), in their own commit.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.
