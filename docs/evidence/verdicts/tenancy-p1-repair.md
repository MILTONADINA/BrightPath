VERDICT: FIX - both old findings are repaired and every new fix is sound and mutation-proven, but commit 9c982dd82 grows the reviewed exception list (6 triage BASELINE rows, pin 298 -> 304) "FOR CTO REVIEW", so it must not merge until the CTO accepts those rows or the commit is dropped.

Branch feature/b80-cloud7-repair-tenancy-p1-20261218 @ cbd475347, BASE 3cb2ce2e9d (merge-base with origin/dev; ancestor: yes).
The range has 10 commits and 48 files (+1095/-254). The old verdict covered 820921d0c (feature/b80-cloud3-verdict-tenancy-p1-20261217). This review re-read the whole range and every hunk after 820921d0c.

## Old findings
1. REPAIRED - `as any` in messages-send.service.spec.ts. 286f1e70b passes a typed `CreateMessageDto` double (`typedDto`).
   Evidence: `git diff BASE..HEAD | grep -nE '^\+.*(as any|as unknown as|eslint-disable|ts-ignore|\.skip\(|\.only\(|\|\| true)'`. The only code hit is `Promise.resolve({ ...only(where) })` (a helper named `only`, not `.only(`). The other hits are prose in the report.
2. REPAIRED - report files. Both are present: docs/evidence/cloud-reports/b80-cloud8-ten-partition-1-20261218.md and b80-cloud7-repair-tenancy-p1-20261218.md.

## New findings (commits after 820921d0c)
1. scripts/check-tenancy-invariants.mjs:754-766 and scripts/tenancy-blindspot-triage.md (+6 rows) - BLOCKER until the CTO decides.
   - Six identities leave the shrink-only debt baseline and become permanent reviewed BASELINE allowances: recovery mailbox lookup, onboarding_state self-read, the platform-hod-audit isPlatformAdmin self-check, the job_queue dedupe read, and the two webhook_outbox retention sweeps.
   - TRIAGE_SIZE goes 298 -> 304 with a new TRIAGE_SHA256. Debt becoming sanctioned is the growth of an exception list (RULES.md "never weaken ... exception list"). The worker labels it "FOR CTO REVIEW" itself.
   - The reasons I spot-checked are factually right:
     - uq_job_queue_queue_dedupe_key is UNIQUE(queue, dedupe_key) (supabase/migrations/20261110124412_95_job_leases_and_schedules.sql:87).
     - The job-outbox read is at job-outbox.helper.ts:56.
     - isPlatformAdmin is at platform-hod-audit.service.ts:49-62.
   - Note for the CTO: the isPlatformAdmin row sanctions a role-label check (`role in [PLATFORM_ADMIN, 'super_admin']`), not a capability.
   - Repair: the CTO approves these six rows, or 9c982dd82 and 8d5ed7c9f are dropped/reverted (the six then return to baseline debt).
2. docs/evidence/cloud-reports/b80-cloud7-repair-tenancy-p1-20261218.md:1 - should-fix (process). It says "decisions needed: none". The partition report's first line says "6 triage rows FOR CTO REVIEW". The repair report must name that decision.
3. backend/src/finance/refund-create.helper.ts:96-99,246-263 (eea95f64c) - note, sound.
   - The reservation read is now `findFirst({ key, tenant_id })`. A key held by another tenant (or a null-tenant key) is no longer read.
   - The PK refuses the insert instead (P2002 -> ConflictException 409). Other errors are rethrown.
   - Externally this is equivalent to the old `prior.tenant_id !== tenantId` conflict, and it is fail-closed. A same-tenant insert race now gets 409 instead of a raw P2002.
4. backend/src/identity/platform-administrator-invitation.helper.ts:85-88 (6234049a1) - note, sound.
   - The actor self-read is now `{ id, tenant_id: null }`, so a tenant-bound account is refused with ACCESS_AUTHORITY_DENIED.
   - This is consistent with INV-AUTHZ-174 (PLATFORM grants only to tenant-less accounts). It narrows and never widens.
5. backend/src/institution/services/primary.service.ts plus controller/helper (038ed7c65) - note, sound.
   - Six `profiles.findUnique({id})` re-reads are replaced by the guard-derived `req.user.tenant_id` through `requireTenantId` (403 when missing, as before).
   - This is the repo-wide pattern (224 non-spec `requireTenantId(...user.tenant_id)` uses).
   - The controller change only touches argument passing: no decorator, route or DTO changed, so OpenAPI is unaffected (read in the diff).
   - primary.service.ts is 200 lines and the controller is under its cap.
6. note: no expect() line was removed in the range (`git diff BASE..HEAD | grep -cE '^-\s*expect\('` -> 0). Untouched in the range: ci-local-gates.sh, PLATFORM_INVARIANTS_SPEC.md and the tenancy allowlist. No clause ids were added, so there are no collisions to check.

## Commands (exit, last line)
- `npx jest --coverage=false --maxWorkers=4 --runTestsByPath <76 specs: changed + every spec naming a changed source basename>` -> 0, "Tests: 1644 passed, 1644 total"
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `node scripts/check-tenancy-invariants.mjs` -> "tenancy invariants: 506 findings (TENANCY-001=499, TENANCY-002=7); 178 current / 178 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9264 tenant-scoped calls scanned"
- `node scripts/check-spec-traceability.mjs` -> "PASS". `bash -n scripts/ci-local-gates.sh` -> 0.
- `npx eslint <backend files changed after 820921d0c>` -> 0 (only a synckit warning).

## My mutation proofs (saved copy in /tmp/claude-0/tp1-save, restored by cp, cmp identical, rerun green: 24/24 and 46/46)
- M1: refund reservation read without `tenant_id` -> refund-create.helper.coverage-r124.spec "1 failed, 11 passed, 12 total"
- M2: P2002 catch rethrows the raw error -> same spec "1 failed, 11 passed, 12 total"
- M3: invitation self-read without `tenant_id: null` -> BP-INVITATION-ISSUE-001.spec "1 failed, 11 passed, 12 total"
- M4: primary.service `requireTenantId(actor.tenant_id)` -> `actor.tenant_id as string` (6 sites) -> primary.service.spec "2 failed, 44 passed, 46 total"
- Restored: "Tests: 24 passed, 24 total" and "Tests: 46 passed, 46 total". `git status` showed only the untracked node_modules symlinks.

## Collisions
None. No clause id or gate number was added. Merge note (from the old verdict, still true): tenancy-invariants-baseline.json conflicts with tenancy-p0/p2. The same applies now to TRIAGE_SIZE/TRIAGE_SHA256 if another branch also re-pins the triage.

## Not run here
- Backend typecheck: `tsc --noEmit -p tsconfig.json` at 11000 MB was killed (exit 137) by the session-wide memory limit, which three parallel verifiers share.
- `node scripts/check-openapi-freshness.mjs`: the nest build was OOM-killed (exit 1, "failed with exit null"). No decorator or DTO changed.
- Canonical Docker backend verification, full ci-local-gates.sh, full backend jest/coverage.
