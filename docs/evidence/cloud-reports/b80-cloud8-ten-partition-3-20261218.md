TENANCY p3: 37 findings examined, 0 real unscoped calls fixed, 25 restructured, 3 sanctioned-global listed, baseline 207 -> 182
No new invariant clause ids used. No OWNER-ONLY cell touched. Base: 3cb2ce2e9d (named commit; the base branch tip has since moved to 6511fbb0d: 3 commits plus 3 reverts of them). Branch head: the commit adding this file (code head 245776786).

What changed (24 partition files, 14 commits). Every rewrite takes its predicate from the principal or a server-derived value, never the request body:
- Write keyed by id after a scoped read; the write now carries the scope itself: research_projects.update, alumni_event_versions.update (+organization_id), welfare_records.update, guardians.update, prefect_board.update, notifications.update x2 (+recipient_id), api_keys.update, sms_settings.update, tvet_equipment.update.
- stock_corrections.findFirst({variance_id}) now carries tenant_id. webauthn_ceremonies.update (lease claim) now carries kind, user_id and tenant_id, matching its FOR UPDATE read.
- IdempotencyInterceptor: findFirst, update, updateMany and deleteMany now predicate tenant_id (JWT tenant, or null for the anonymous namespace) beside the namespaced key. A row under the same key for another tenant is invisible, and the request fails closed instead of replaying it. New cross-tenant negative test.
- finance-idempotency check and the Stripe refund reservation: idempotency_keys.findUnique({key}) is now {key, tenant_id}.
- JssAssessmentsService: 7 whole-row profiles.findUnique({id:userId}) calls are replaced by resolveJssCallerTenant. It is extracted from resolveJssScoreTenant, so the one read selects tenant_id only and stays on the triaged line jss-tenant-guard.ts:87. New spec.
- Baseline shrank only through `--update` after each file.

Left in baseline (12), listed for CTO review. None was added to an allowlist or triage, and no pin was changed:
- Platform/control plane (c): role-grant.resolver profiles.findMany (liveness of PLATFORM-operator profiles); platform-transfer-list profiles.findMany (/platform list across tenants); pg-queue-enqueue job_queue.groupBy (ops queue counts; readQueueStatus has no caller outside pg-queue.service, so it looks like dead code).
- Pre-authentication: passkey finishPasskeyAuthentication webauthn_ceremonies.findFirst. It reads by a server-issued ceremony id, and no principal tenant exists yet.
- Caller's own identity row (JWT sub), the same class as the 230 BASELINE triage rows: misc-auth-otp public_users.findUnique, secondary-prefect requireTenantId, users-organization myOrganizationId.
- Cascade guards that are tenant-blind on purpose, as documented in the code: lab_maintenance.count (lab-delete-guard.helper.ts:30-40); academic_programs.count and university_courses.count (university-department-delete.helper.ts:55-58). A tenant predicate would let a drifted child row be cascade-erased.
- TENANCY-002 conversation-relationship-current.helper.ts:51: the role set only picks which counterparts need the relationship proof (listAuthorizedRelationshipConversationRecipientIds), and that proof authorizes. Adding organization_id without using it would only satisfy the checker.
- TENANCY-002 organization-init-authz.guard.ts:57: `role` is selected only for the deny log.

Commands (each last line):
- node scripts/check-tenancy-invariants.mjs -> exit 0: "504 findings (TENANCY-001=497, TENANCY-002=7); 182 current / 182 recorded identities; ... 310 triaged BASELINE"
- npx jest <14 touched module paths>, run twice -> exit 0 both times: "Tests: 7534 passed, 7534 total" (698 suites)
- npx eslint <touched backend files> -> exit 0
- tsc --noEmit -p tsconfig.json with --max-old-space-size=12288 -> exit 0, 0 errors. The prescribed 6656 OOM-aborted twice (exit 134), see LESSONS.
- npx jest -c jest.repo-contract.config.js idempotency-interceptor.pglite.repo-contract.test.ts -> "Tests: 5 passed"

Mutation proofs: for each fix the scope was reverted, then restored. Format: spec file, mutant result -> restored result.
- research-projects.service.spec: 1 failed -> 27 passed
- alumni-event-version.helper.cov.spec: 1 failed -> 20 passed
- asset-stock-count.helper.cov.spec: 1 failed -> 2 passed
- passkey-authentication.helper.spec: 1 failed -> 10 passed
- idempotency.interceptor.spec: 2 failed -> 57 passed
- welfare-records.service.spec: 1 failed -> 13 passed
- finance-idempotency.service.spec: 1 failed -> 7 passed
- stripe-refund-reservation.helper.spec: 1 failed -> 25 passed
- guardian-import specs: 1 failed -> 34 passed
- jss-assessments.service.spec: 2 failed -> 3 passed
- secondary specs: 2 failed -> 102 passed
- notification.service.spec, read and delete: 1 failed -> 147 passed, each
- security-apikeys.service.spec: 1 failed -> 11 passed
- settings-comms-whatsapp-claim spec: 1 failed -> 34 passed
- tvet-equipment.service.spec: 1 failed -> 3 passed
The checker is also a mutant check: restoring any old where would re-add an identity the shrunk baseline no longer holds.

Not run in the cloud: canonical Docker backend verification (no Docker daemon), the full ci-local-gates, and backend `npm ci` (EUSAGE: lockfile out of sync for npm 10.9.9; the pnpm workspace install was used instead).

Decisions for the CTO:
1. organization-init-authz.guard.ts:62-66 and :87-90 log user id, tenant id and role on denial, and organization-init-authz.guard.spec.ts:136-146 asserts that. CLAUDE.md rule 8 says to log denials without protected identifiers. Should the log be redacted (which closes the TENANCY-002 finding) and that spec re-targeted?
2. Should the caller-identity, pre-auth and cascade-guard classes become triage BASELINE rows through a reviewed pin update (TRIAGE_SIZE/SHA)? I did not raise any pinned count.
3. The triage reason at jss-tenant-guard.ts:87 still names resolveJssScoreTenant(); the read now lives in resolveJssCallerTenant (citation line unchanged). Re-word it at the next pin update.

LESSONS:
- Base branch moved | built at the named commit with switch --detach + switch -c (the hook refuses reset --hard) | RULES.md says "stop if differs", while D-more says "create at exactly that commit" | none added; the two need one wording | n/a
- My --update tightened the baseline for uncommitted sibling files, so one commit carried another file's baseline line (0b0d5ed6d/ac08ea2f5, 5d214e171/245776786) | committed the sibling straight after | --update measures the whole working tree | commit each file before editing the next | shown by the "baseline unchanged" output of the follow-up commits
- tsc OOM at the prescribed 6656 MB heap | ran with 12288 | RULES.md typecheck command | the heap needs re-measuring for this tree | exit 134 x2, then exit 0
