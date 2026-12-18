TENANCY p1: 32 findings examined, 1 real unscoped calls fixed, 22 restructured, 6 sanctioned-global listed, baseline 207 -> 178 (6 triage rows FOR CTO REVIEW; no new clause ids used)

DELIVER: feature/b80-cloud8-ten-partition-1-20261218, head = the commit that adds this file (parent 038ed7c65). BASE: 3cb2ce2e9d (named commit; origin's base branch has since moved to 6511fbb0d, 3cb2ce2e9d is its ancestor, branch created at exactly 3cb2ce2e9d).
Partition: 145 distinct baseline paths (LC_ALL=C order), index%6==1 -> 25 files, 32 findings (all TENANCY-001).

WHAT CHANGED
(a) real gap fixed (1): identity/platform-administrator-invitation.helper: the issuing operator's own profile read had no tenant predicate, so a profile that became tenant-bound while holding a live PLATFORM grant could still invite tenant administrators (INV-AUTHZ-174). Read now carries tenant_id: null -> ACCESS.AUTHORITY.DENIED before any row.
(b) restructured so the scope is on the call (22): update/count where now names tenant (and school where the caller has it): assessment-policy-supersede (tenant+school), alumni-employment (via alumni.tenant_id: row tenant_id is nullable), asset-categories assets.count, class-soft-delete, counseling-session-actions, grades-upsert, canonical-gateway-settings CAS, integrations-webhooks key bind, lms-offline-lease, messages-send, misc-staff-assignment-write, timetable-activation (tenant+school), tvet-unit-instructor x2, platform-grant-issue (tenant_id: null in the read replaces the post-read check), refund-create (idempotency read tenant-scoped; a key held by another tenant -> P2002 at insert -> the same 409), primary.service x6 (methods take req.user and requireTenantId instead of re-reading the profile).
(c) sanctioned-global, recorded as BASELINE rows in scripts/tenancy-blindspot-triage.md, TRIAGE_SIZE 298->304 + TRIAGE_SHA256 re-pinned, FOR CTO REVIEW (commit 9c982dd82; revert it to return them to debt): recovery.service public_users.findMany (unauthenticated identity-opaque lookup), onboarding-otp onboarding_state.findFirst (own row, pre-tenant), platform-hod-audit user_roles.findFirst (own platform-role self-check), job-outbox job_queue.findFirst (DB UNIQUE (queue, dedupe_key) is tenant-less; keys server-derived), webhook-retention webhook_outbox updateMany/deleteMany (retention worker).
Left (3): security-write user_sessions findFirst/update (caller-owned session; tenant_id nullable for platform operators), users-locale-preferences profiles.findUnique (self existence check, tenant-less operators too). Need a decision on the identity-owned class (see below).
New test support: backend/src/common/testing/scoped-row-store.spec-helper.ts (delegate honouring every where key, P2025 on a miss). Every fix has a cross-tenant (and cross-school where applicable) negative.

COMMANDS (last lines)
- node scripts/check-tenancy-invariants.mjs -> "tenancy invariants: 506 findings (TENANCY-001=499, TENANCY-002=7); 178 current / 178 recorded identities; ... 316 triaged BASELINE" exit 0 (before: 529 / 207 / 310)
- node scripts/check-tenancy-invariants.mjs --selftest -> "selftest OK: 38 probe and ratchet cases hold" exit 0
- node scripts/check-ratchet-maintenance-policy.mjs -> "PASS: 31 maintenance/proposal paths are registered and shrink-only"
- node scripts/check-spec-traceability.mjs -> "PASS"; node scripts/check-openapi-freshness.mjs -> exit 0 (no controller decorator/DTO change)
- backend tsc --noEmit (heap 11264, see LESSONS) -> exit 0, no output
- npx eslint <touched files> -> exit 0
- jest x2 each batch: alumni/classes/counseling/assets/sync "Tests: 4218 passed"; grades/finance/integrations/lms/messages/misc/timetable/tvet + auth/role-grants/identity "Tests: 14984 passed" (both runs); identity/release-authority/role-grants/tenancy-lifecycle "Tests: 4041 passed"; finance "Tests: 6755 passed"; institution "Tests: 1187 passed".

MUTATION PROOFS (predicate removed -> failing; restored -> passing), all via a copy/restore script:
assessment tenant 3/3 fail, school 2/3; alumni 2/2; classes 2/2; counseling 2/2; assets 1/2; grades 2/233; gateway 3/35; webhooks 2/2; lms 2/7; messages 1/20; misc 3/33; timetable tenant 2/3, school 2/3; tvet update 2/11, re-read 1/11; platform-grant 1/2 (mirror step neutralised so the read is proven alone); platform-admin-invitation 1/12; refund read 1/12, refund P2002 mapping 1/12; primary.service (previous file restored) 1/1; triage row deleted -> "blind-spot triage has 303 rows, pinned size is 304" exit 1.

NOT RUN IN CLOUD: canonical backend verification (docker daemon unavailable: `docker info` exit 1); full ci-local-gates.sh; coverage floor run.

DECISIONS FOR THE CTO
1. Review the 6 triage rows (commit 9c982dd82) or revert it.
2. Identity-owned rows (user_sessions of the caller, the caller's own profile) where tenant may legitimately be null: a closed class (like IDENTITY_LIFECYCLE) or a common resolveActor helper? 3 findings here wait on it.
3. platform-administrator-invitation now refuses a tenant-bound operator: confirm that is the intended reading of INV-AUTHZ-174.

LESSONS (anomaly | instance fix | tool cause | class check | proof)
- tsc OOM at the briefed 6656 MB heap (exit 134, twice) | ran at 11264 -> exit 0 | RULES.md typecheck line; scripts/check-openapi-freshness.mjs:99-104 already says the backend exhausts 6 GB and uses 12288 | none added on this branch: the brief should say 12288 | exit 134 vs 0 recorded above.
- Positional triage citation broke gate [91] when 4 lines were added above a triaged call (misc-staff-assignment-write.helper.ts:118) although identities are position-free | kept the file's line count (school predicate stays on the read) | scripts/check-tenancy-invariants.mjs triage citation rule (cited line +3) | the gate itself caught it (FAIL printed) | reproduced once, gone after.
- Spreading a WhereInput builder into an update's unique where type-errors (id widens to UuidFilter); ts-jest and the mutation runs passed | moved to AND then to tenant-only | ts-jest transpile-only | tsc gate (exit 2 -> 0) | tsc log.
- My row-insert script sorted three blank separator lines to the block top | restored (8d5ed7c9f) | my scratch script | not a gate concern (blank lines are not rows; pin unchanged) | pin recomputed identical.
- I ran check-openapi-freshness before reading it for remote calls | read afterwards: local only (placeholder URLs, DB 127.0.0.1:1) | operator slip | none | n/a.
