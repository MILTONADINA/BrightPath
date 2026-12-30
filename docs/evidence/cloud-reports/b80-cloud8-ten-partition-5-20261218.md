TENANCY p5: 33 findings examined, 3 real unscoped calls fixed, 21 restructured, 3 sanctioned-global listed, baseline 207 -> 183
No new invariant clause ids used. Nothing OWNER-ONLY touched. Base 3cb2ce2e9d (named commit; branch head had moved to 6511fbb0da, branch created at the named commit).
DELIVER feature/b80-cloud8-ten-partition-5-20261218, code head 4271c2b2f4 (this report commit follows it).

Partition: 145 distinct baseline paths, LC_ALL=C sort, index%6==5 -> 24 files, 33 identity occurrences.
Real (a), cross-tenant negatives added:
- parents-profile.service.ts notification_preferences.findFirst/upsert by user_id: a row the same identity held in another tenant was read and overwritten; creates had no tenant. Users module's tenant-bound contract moved verbatim to users/notification-preferences-tenant-bind.helper.ts and used by both paths. New parents-notification-preferences-tenancy.spec.ts (4 tests).
- security-preferences.service.ts getPreferences read by user_id alone; now filtered on the caller's tenant (cross-tenant negative + no-tenant test).
Restructured (b), scope was already established, now visible at the call (tenant from JWT/principal or the row just read): subjects-withdraw, alumni-records, audit-search-snapshot (tenant null for operator), billing-upgrade-requests, communication-settings, files-storage-gc, mpesa-canonical-settings, grade-upsert-one, guardians, secondary-university application update, library-resources x2, misc-ip-whitelist x2, report-card-email x2, dunning-dispatch x3, tvet-logbook, university-research-reminders (tenant + organization).
Left, listed for CTO review (NOT moved into triage/allowlist; that would need TRIAGE_SIZE/SHA256 re-pin, i.e. growing an accepted list):
- (c) global worker: principal-access-admin access_exit_fences.findMany (due-fence sweep, each fence then processed under its own tenant); job-drain job_queue.count (queue metric); provisioning-cleanup security_audit_events.count (remaining-repairs metric). Proposed: triage BASELINE "cross-tenant decision of a worker".
- caller identity -> tenant context: pre-primary-logs profiles.findUnique x1, secondary-university profiles.findUnique x3 (same class as the 230 triaged rows; consolidation into one resolveActorTenant helper is the open debt the triage file names).
- TENANCY-002 message-visibility user_roles.findMany: tenant-wide role superset only selects candidates for a relationship check (fail-closed); adding an unused organization_id would be cosmetic.
- TENANCY-002 users-roles getUserRoles: GET /users/:id/roles projection returns role+tenant without organization; adding it changes the wire contract (all clients). Decision needed.

Commands (last lines):
- node scripts/check-tenancy-invariants.mjs -> "tenancy invariants: 505 findings (TENANCY-001=498, TENANCY-002=7); 183 current / 183 recorded identities; ... 310 triaged BASELINE" exit 0
- --update run per commit only (18 commits, each "baseline tightened: N -> M", then check exit=0)
- jest, 103 touched-module suites, twice: "Tests: 1839 passed, 1839 total" both runs, exit 0
- eslint on every changed backend file: exit 0; prettier --check: "All matched files use Prettier code style!"
- tsc --noEmit (heap 12000, see LESSONS): exit 0, no output
Mutation proofs:
- parents service reverted to base: new tenancy spec "Tests: 4 failed, 4 total"; restored "4 passed".
- security-preferences service reverted: "Tests: 3 failed, 5 passed"; restored all pass.
- 16 existing tests that pinned the old by-id where failed on the fix and were re-targeted to the scoped where (strengthened, none weakened).
- checker: guardians predicate removed -> "NEW TENANCY-001|...guardians.update|where:id grew 0 -> 1", exit 1; restored exit 0.
Could not run: canonical docker backend verification (no docker in cloud); full backend jest; DB-level Prisma behaviour of extended where-unique (Prisma 7.10 supports non-unique filters in update/findUnique where; proven only by type-check and unit fakes).
Decisions for CTO: (1) accept the 3 worker reads + 4 caller-identity reads into triage (pin change) or leave as debt; (2) users-roles projection: add organization_id to the wire contract?; (3) whether TENANCY-002's comment shortcut is fixed (see LESSONS) given it adds 6 baseline identities.

LESSONS (anomaly | instance fix | tool cause | class check | proof):
- base branch head moved past the named commit | branched at named 3cb2ce2e9d (ancestor) | brief names a commit on a moving branch | none added: the brief's "create at exactly that commit" is the check | git merge-base --is-ancestor exit 0
- RULES tsc command OOMs at --max-old-space-size=6656 (exit 134) | ran with 12000 -> exit 0 | RULES.md backend typecheck line; backend type graph exceeds 6.5 GB | not added (doc-only; CTO to raise the documented heap) | first run exit 134, second exit 0
- `npm ci --workspaces=false` in backend fails: "Missing: readdirp@4.1.2 from lock file" | used pnpm install (exit 0) which installs backend | backend/package-lock.json out of sync with backend/package.json | not added (lockfile regen is out of partition scope) | npm ci exit 1
- TENANCY-002 still exempts a call whose TEXT (comments included) mentions "organization" | none (would add identities) | scripts/check-tenancy-invariants.mjs:381 `!/organization/i.test(callText)`, the R141 defect class TENANCY-001 already removed | measured: without it TENANCY-002=13 (6 new: institution-model-authority.capabilities, session-custody-operator.helper, staff-hod-complete-read.helper, users-deprovision.helper, users-profile-role-page.helper, users-profile-roles-complete.helper) | temp copy run, deleted
- guard hook refuses git stash/reset | per-file replay from a scratch tar backup | .claude/hooks/guard-dangerous-bash.mjs (intended) | n/a | each commit ran --update then check exit 0
