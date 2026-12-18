REPAIR tenancy-p1-repair: 1 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: CTO review of the six reverted identities (now counted TENANCY-001 debt) at a later date, per the CTO ruling

DELIVER feature/b80-cloud7-repair-tenancy-p1-repair-20261218. BASE = tip of feature/b80-cloud7-repair-tenancy-p1-20261218 @ cbd475347 (as reviewed by the verdict). Head = the commit that adds this report.
Verdict: docs/evidence/verdicts/tenancy-p1-repair.md on origin/feature/b80-cloud3-verdict-tenancy-p1-repair-20261217.

## What changed
1. BLOCKER (verdict new finding 1): d79d6f3fd reverts 9c982dd82 with a new revert commit, as the CTO ruled
   (a builder may not grow the reviewed exception list). Nothing else on the branch is reverted.
   - scripts/tenancy-invariants-baseline.json: the six identities are counted debt again (recovery public_users.findMany,
     onboarding_state.findFirst, platform-hod-audit user_roles.findFirst, job_queue.findFirst, webhook_outbox updateMany/deleteMany).
   - scripts/check-tenancy-invariants.mjs and scripts/tenancy-blindspot-triage.md are byte-identical to 9c982dd82^
     (`git diff 9c982dd82^ HEAD --stat -- <both files>` prints nothing). That also undoes the blank-line touch-up
     8d5ed7c9f, which only existed because of the reverted insert. TRIAGE_SIZE/TRIAGE_SHA256 back to the pre-9c982dd82 pin.
   - 038ed7c65 (primary.service) also edited the baseline afterwards; the revert merged cleanly and keeps its deletions.
2. SHOULD-FIX (verdict new finding 2): the old report b80-cloud7-repair-tenancy-p1-20261218.md said "decisions needed: none".
   I appended a dated correction line naming the 6 FOR-CTO-REVIEW rows and this revert (history not rewritten).
3. Notes 3-6 (sound, no repair needed): refund reservation, invitation self-read, primary.service tenant, no expect() removed.

## Commands (exit, last line)
- `node scripts/check-tenancy-invariants.mjs` -> 0, "tenancy invariants: 506 findings (TENANCY-001=499, TENANCY-002=7); 184 current / 184 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9264 tenant-scoped calls scanned"
  (verdict before revert: 178/178 identities and 316 triaged; +6 / -6 as expected)
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `node scripts/check-spec-traceability.mjs` -> 0, "PASS"; `bash -n scripts/ci-local-gates.sh` -> 0
- No source, test, gate, floor or clause changed, so no jest re-run beyond the checker is affected; no clause ids added (no collisions).

## Mutation proof
- Deleted the job_queue.findFirst identity from the baseline -> `check-tenancy-invariants.mjs` exit 1,
  "NEW   TENANCY-001|backend/src/queues/job-outbox.helper.ts|job_queue.findFirst|where:queue,dedupe_key grew 0 -> 1".
  Restored (cp) -> exit 0. Proves the identity is counted debt again, not a sanctioned row.

## Not run in the cloud environment
- Canonical Docker backend verification (no daemon), full ci-local-gates.sh, full backend jest/coverage, backend tsc
  (no TypeScript file changed in this repair).

## Decisions needed from the CTO
- Later review of the six identities: accept each as a reviewed BASELINE row (CTO-authored), or fix them. Verdict note:
  the isPlatformAdmin row would sanction a role-label check (`role in [PLATFORM_ADMIN, 'super_admin']`), not a capability.
- Merge note: tenancy-invariants-baseline.json still conflicts with tenancy-p0/p2 (verdict); the triage pin no longer moves on this branch.

## LESSONS
- anomaly: a builder moved debt into the reviewed exception list and the checker accepted it because the pin was re-computed in
  the same commit | instance fix: revert d79d6f3fd | tool cause: scripts/check-tenancy-invariants.mjs TRIAGE_SIZE/TRIAGE_SHA256 pin
  is self-attested by whoever edits the triage | class check: NOT added - it needs a CTO-owned signer or CODEOWNERS rule on
  scripts/tenancy-blindspot-triage.md and a reserved clause id, neither given to this task | proof: n/a (decision for the CTO).
- anomaly: a repair report said "decisions needed: none" while its base carried a FOR CTO REVIEW item | instance fix: correction
  line | tool cause: no check ties report line 1 to "FOR CTO REVIEW" commit subjects | class check: not added (no clause reserved) | proof: n/a.
