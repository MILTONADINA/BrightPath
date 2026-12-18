VERDICT: FIX — all 19 baseline removals are sound and behaviour-preserving, but the alumni organizer-scope predicate added to the event update write has no test that fails when it is removed.

Branch feature/b80-cloud8-ten-partition-4-20261218 @ 487507caa, BASE 3cb2ce2e9d (ancestor: yes). 18 commits, 36 files, +201/-60.
Verifier: independent cloud worker, 2026-12-18. Product, test, gate and spec files unchanged by this verdict.

FINDINGS
1. backend/src/alumni/alumni-events.service.ts:130 — should-fix (BLOCKS ACCEPT). `AND: [eventOrganizerScopeWhere(scope)]` on alumni_events.update
   is untested. Mutation (delete that line) -> `npx jest src/alumni/alumni.service.spec.ts src/alumni/alumni-events.service.spec.ts`
   exit 0, "Tests: 97 passed, 97 total". The only new assertion (alumni.service.spec.ts:1008) pins id + tenant_id. The cloud report's
   "alumni 1/79" mutation reverted the whole hunk, so the tenant_id assertion killed it, not the organizer scope. Repair: assert the
   update where carries the organizer relation filter for a non-tenant-wide scope and `{}` for a tenant-wide one.
   Shape check: eventOrganizerScopeWhere returns `{}` (tenant-wide) or `{ users: { is: { staff: { is: { organization_id: { in }, deleted_at: null }}}}}`,
   so it can only narrow. No OR, nothing widens. findEventById (line 105) already applies the same scope, so the write is defence in depth.
2. backend/src/communication/announcement-audience.guard.ts:264-272 — note. This is the one real fix (TENANCY-002). The fallback role read now goes
   through resolveActorRoleRows (tenant-scoped, select role + organization_id) and rolesEffectiveInOrganization. The only production caller,
   announcement-organization-visibility.helper.ts:48, always passes roleRows, so the fallback was unreachable in production, as the report
   says. New behaviour: with organizationId undefined, only tenant-wide (NULL-org) roles count. That narrows access and fails closed.
   Own mutation (pass `undefined` for organizationId) -> guard spec exit 1, "Tests: 1 failed, 28 passed, 29 total". Restored -> 29 passed.
3. The 18 "restructured" sites are behaviour-preserving. Each write or read now repeats a predicate that the preceding lookup already applied
   to the same row (I read every pre-read):
   - subjects-enrollments, security-incidents-write, tvet-industry, secondary-subject-combination, guardians-links (`current` re-read with
     tenant+scope), misc-guardian-verification, settings-integration-store and organization-init: pre-read by id + tenant_id.
   - file-confirmation: the intent was found by tenant + requested_by.
   - notifications-system: existing was found by tenant + recipient + type.
   - passkey: FOR UPDATE row by user_id + `tenant_id IS NOT DISTINCT FROM`. `sameTenant(null)` -> Prisma `tenant_id: null` keeps the IS NULL
     semantics.
   - resend ledger: the key embeds tenantId and create always writes tenant_id.
   - assignment-submit: findUnique gains tenant_id next to the compound unique.
   - library-fine-appeal: the fine was already tenant-checked.
   Every predicate value comes from the server-derived tenantId/userId/scope, never from the request body.
4. Checker count 9270 -> 9269 tenant-scoped calls. This is the user_roles.findMany that moved into resolveActorRoleRows (already counted).
   No `where` was hoisted into a variable to blind the AST probe. Every changed where is an inline literal (read in the diff).
5. Baseline: `git diff BASE..HEAD -- scripts/tenancy-invariants-baseline.json` shows 19 deletions and 0 additions (207 -> 188).
   tenancy-identity-lifecycle-allowlist.json, the checker, ci-local-gates.sh and PLATFORM_INVARIANTS_SPEC.md are unchanged. No clause ids
   were added, so there is no collision check to do.
6. "3 sanctioned-global" (report). None was sanctioned: all three stay baselined debt and no allowlist entry was added. Each is truly
   cross-tenant control-plane:
   - job-drain-fairness.helper.ts:48: worker-wide oldest pending job.
   - provisioning-attempt-reconciliation.service.ts:73: cron residue count.
   - finance-org-mgmt.service.ts:105: org-group institutions. note (pre-existing): gated by a @Roles(PLATFORM_ADMIN) role label, not a
     capability (report's CTO decision 1).
7. Spec edits only strengthen expectations: 13 `where: {id}` / `{key}` lines become id/key + tenant_id (+recipient/user). `git diff | grep -cE '^-\s*expect\('` -> 0.
   No suppression was added. grep for eslint-disable|ts-ignore|as any|as unknown as|.skip/.only/.todo/|| true/prisma-scan-allow on
   added lines -> no match. One `prisma-scan-allow-unbounded` comment was removed together with its unbounded call.
8. note: backend typecheck OOMs at the RULES heap (6656 MB, "JavaScript heap out of memory", exit 134) and passes at 11000 MB. This is
   environment or tooling, not this branch (the worker reports the same).

COMMANDS (exit, last line)
- `cd backend && npx jest <18 changed specs>` -> 0, "Tests: 444 passed, 444 total"
- `npx jest <32 specs that import a changed source file>` -> 0, "Tests: 534 passed, 534 total"
- `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` -> 0 (no output)
- `node scripts/check-tenancy-invariants.mjs` -> 0, "tenancy invariants: 510 findings (TENANCY-001=504, TENANCY-002=6); 188 current / 188 recorded identities; ... 9269 tenant-scoped calls scanned"
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `bash -n scripts/ci-local-gates.sh` -> 0. `node scripts/check-spec-traceability.mjs` -> 0, "PASS"
- OpenAPI freshness: not run, because no controller or DTO changed.

OWN MUTATIONS (cp saved file -> mutate -> jest -> cp back, cmp identical; restored run green)
- Whole-file revert to BASE, per source file, killed by these specs:
  - subjects-enrollments 1 failed/44
  - alumni-events 1/163 (tenant_id only, see 1)
  - assignment-submit 1/25
  - passkey-registration 1/33 (passkey-ceremony-commit.spec)
  - announcement-audience 2/29
  - file-confirmation 1/18
  - resend-ledger 2/7
  - guardians-links 1/17
  - secondary-subject-combination 4/115
  - library-fine-appeal 1/18
  - misc-guardian-verification 2/29
  - notifications-system 1/13
  - organization-init 1/11
  - security-incidents 1/10
  - settings-integration-store 1/2
  - tvet-industry 1/62
- Fine-grained mutations:
  - file claim minus requested_by: 1 failed/6.
  - passkey ceremony update minus user_id: 1/33.
  - notifications update minus recipient_id: 1/10.
  - alumni minus organizer AND: SURVIVED (97 passed). This is finding 1.

NOT RUN HERE: canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; full backend jest/coverage; `npm ci` (fails:
"Missing: readdirp@4.1.2 from lock file"), so the pnpm-installed backend node_modules were used.
