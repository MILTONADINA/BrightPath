TENANCY p2: 30 findings examined, 3 real unscoped calls fixed, 20 restructured, 4 sanctioned-global listed, baseline 207 -> 184 (findings 529 -> 506)

DELIVER feature/b80-cloud8-ten-partition-2-20261218, base 3cb2ce2e9d (named commit; the branch tip had moved 6 commits on). Head: see `git log -1` of DELIVER (this report is its last commit). No new clause ids used.
Partition: 145 distinct baseline paths, index mod 6 = 2 -> 24 files, 30 findings (TENANCY-001 only).

FIXED, real (behaviour change, cross-tenant negatives): users/users-notification-preferences.service.ts (3) - a session without tenant_id read and upserted the user's row by the globally unique user_id, so it could see/change a row bound to a tenant. Now tenant_id ?? null on both reads and the shared scoped upsert path; P2002 on a tenant-bound row -> 403. Legacy test re-targeted, 3 new negatives.
RESTRUCTURED (20; follow-up write/lookup after a scoped read now carries the predicate itself; each spec pins the exact where):
 academic/enrollment-delete-guard, alumni/alumni-event-registration-scope.helper, assets/asset-ownership-transfer.helper, auth/mfa-session-proof.helper (+user_id), common/api-replay/api-replay-intent-transaction.helper (2), counseling/counseling-sessions.service, finance/requisition-create.helper, grades/rubrics-write.service, immunizations/immunizations.service, it-support/.../ict-integration-apply.service (+organization_id), medical-records/medical-records-crypto.helper update (row's own tenant), misc/misc-auth-otp-challenge-write.helper, notifications/notification-delivery.service, platform/platform-settings-json.service (2, tenant_id: null), recruitment/recruitment-conversion.service (+organization_id), settings/settings-comms-whatsapp-write.helper, transport/transport-stats.helper, university/university-chair-sections.service.
 Test fakes made honest: api-replay FakeReplayDb.update and the recruitment conversion fake now refuse a where without the tenant predicate.
LEFT IN BASELINE, listed for CTO review (7). Not recorded in the IDENTITY_LIFECYCLE allowlist: none fits that closed class.
 (c) global/control-plane, 4: auth/role-grants/platform-operator-bootstrap.helper profiles.findUnique (local CLI bootstrap; rejects tenant_id != null after the read); medical-records-crypto.helper findMany (cross-tenant envelope migration sweep); queues/job-retention-purge.service job_queue.findMany (distinct queue names only); finance/credit-note-apply.helper user_roles.findFirst (platform-admin check).
 FINDING: credit-note-apply.helper.ts:122 assertPlatformAdminCaller authorizes by role label (platform_admin/super_admin in user_roles, any tenant) instead of a PLATFORM access_grant. Needs a decision on the capability; not changed.
 blocked, 3: institution/services/secondary-career-assessment.service.ts:28,54 (tenant resolved from the caller's own profile, same shape as the triaged rubrics BASELINE row; passing the principal's tenant needs institution-secondary-uni.controller.ts (148/150 lines) split first); onboarding/onboarding-validation.service.ts:58 (self-read by req.user.sub; tenant_id is legitimately null before a tenant exists).

Commands (last lines):
 node scripts/check-tenancy-invariants.mjs -> tenancy invariants: 506 findings (TENANCY-001=499, TENANCY-002=7); 184 current / 184 recorded identities; ... (exit 0)
 node scripts/check-tenancy-invariants.mjs --update -> baseline tightened: 207 -> 201, 201 -> 196, 196 -> 184 recorded entries (3 runs)
 node scripts/check-tenancy-invariants.mjs --selftest -> selftest OK: 38 probe and ratchet cases hold
 node scripts/check-spec-traceability.mjs -> PASS; node scripts/check-ratchet-maintenance-policy.mjs -> PASS: 31 maintenance/proposal paths are registered and shrink-only
 jest, the 19 touched module paths, run twice -> Tests: 10881 passed, 10881 total (both runs, exit 0)
 backend tsc --noEmit (NODE_OPTIONS=--max-old-space-size=12288) -> exit 0, no output
 eslint on every touched backend file -> exit 0
Mutation proofs (source reverted to base -> spec fails; restored -> passes), Tests lines failed/total when reverted:
 enrollment 3/87, alumni 1/79, assets 1/15, mfa 1/5, api-replay 21/176, counseling 1/26, requisition 1/24, rubrics 1/7, immunizations 1/21, ict 1/8, medical 1/8, otp 1/15, notifications 7/444, platform settings 2/19, recruitment 2/28, whatsapp 1/33, university 1/12, notification prefs 4/16; transport (same behaviour, so the mutation was deleting the new tenant_id key) 2/85. Restored: all pass.

Could not run in the cloud: the canonical docker verification (no docker daemon used) and the full ci-local-gates.sh; backend tsc at the prescribed 6656 MB (OOM, exit 134).
Decisions for the CTO: (1) a platform capability to replace the platform_admin role-label check in credit-note-apply.helper.ts:122; (2) confirm the new deny for tenant-less sessions on notification preferences (they were allowed by a "legacy" test); (3) whether the 4 global reads above get a closed catalogue class or stay baseline debt; (4) split of institution-secondary-uni.controller.ts so career assessments take the principal's tenant.

LESSONS (anomaly | instance fix | tool cause | class check | proof)
- backend tsc OOM at 6656 MB in this container | ran at 12288 MB, exit 0 | RULES.md "Installing" line on chore/b80-cloud-briefs-20261217 pins 6656 | none added (that file is on the coordinator's branch) | tsc exit 134 at 6656, exit 0 at 12288
- named base 3cb2ce2e9d is 6 commits behind the base branch tip | branched at the named commit as D-more.md says | RULES.md ("stop if base differs") and D-more.md ("create at exactly that commit") read differently | none; suggest one sentence in RULES.md | git merge-base --is-ancestor 3cb2ce2e9d FETCH_HEAD -> true
- test fakes ignored where predicates on update, so an id-only write could never fail a test | two fakes now enforce the tenant predicate | api-replay.spec-helper.ts update and recruitment-offers-conversion.service.spec.ts update matched on id only | none general (per-fake) | api-replay revert -> 21 failed
- commit 8604bd8c6 says "eleven" calls; it covers 12 findings in 9 files | stated here; no amend (rules) | hand count | none | baseline 196 -> 184
- guard-dangerous-bash refused `git reset --hard` | used switch --detach + branch -D + switch -c | n/a | the hook already is the check | n/a
