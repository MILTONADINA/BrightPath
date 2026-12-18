VERDICT: FIX — every predicate is correct, server-derived and behaviour-preserving and the baseline only shrank, but 8 of the 18 fixed sites (10 of 24 calls) have no test that fails when the new predicate is removed, and one site changes the conflict path without a test.

Branch feature/b80-cloud8-ten-partition-5-20261218 @ c7e63f61f, BASE 3cb2ce2e9d (ancestor: yes), 19 commits, 35 files.
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file changed by me.

## Findings
1. should-fix — fixed predicates that no test kills. For each one I removed only the new predicate and ran the module's specs. Every mutant below still PASSED:
   - backend/src/audit/audit-search-snapshot.service.ts:83 (tenant_id on prior lookup): `jest src/audit/` → Tests: 544 passed, 544 total
   - backend/src/finance/mpesa-canonical-settings.helper.ts:148 (CAS tenant_id): `jest src/finance/mpesa src/finance/payment-gateway src/settings` → Tests: 694 passed, 694 total
   - backend/src/grades/grade-upsert-one.helper.ts:78: `jest src/grades/` → Tests: 1926 passed, 1926 total
   - backend/src/notifications/report-card-email.service.ts:144,157: `jest src/notifications/` → Tests: 444 passed, 444 total
   - backend/src/tvet/tvet-logbook.service.ts:153: `jest src/tvet/` → Tests: 1673 passed, 1673 total
   - backend/src/university/university-research-reminders.service.ts:177-178 (tenant + organization): `jest src/university/` → Tests: 2422 passed, 2422 total
   - backend/src/subscriptions/dunning-dispatch.helper.ts:92 (retry reservation): `jest src/subscriptions/` → Tests: 251 passed, 251 total
   - dunning-dispatch.helper.ts:168/187: the two lines were mutated together and 1 test failed (dunning-dispatch-failures.spec.ts:56 pins only the failure-path write). Nothing pins the success-path write at :168 by itself.
   Repair: add an exact-`where` assertion or a cross-tenant negative for each of these sites.
2. should-fix — backend/src/audit/audit-search-snapshot.service.ts:76-89 changes behaviour and has no test. On BASE, reusing an intent_id under another scope (operator vs tenant, or a principal now in another tenant) found the prior row and threw intentReused() (409) before any work. Now that row is invisible, so the method runs audit_logs.count, then create, which hits @@unique(principal_id,intent_id) (schema.prisma:22131) with P2002. The global mapper still returns 409 (prisma-error.mapper.spec.ts:12), but with a different message and after an unbounded count. No disclosure follows, because the digest includes scope. Pin the cross-scope reuse outcome with a test, or catch P2002 there and map it to intentReused().
3. note — the parents GET (parents-profile.service.ts:126) now hides a legacy NULL-tenant notification_preferences row until a write claims it. This matches the existing users read path (users-notification-preferences.service.ts:33), so I accept it as intended.
4. note — security-preferences.service.ts:111 dropped the `!userId` early return. tenantOf(userId) now runs first. Callers pass the authenticated sub, so I found no reachable regression.
5. note — classification. These are real cross-tenant fixes with killing negative tests:
   - parents notification preferences: BASE upserted by the globally unique user_id, so it could overwrite another tenant's row, and it created NULL-tenant rows. Its read was user-only.
   - security-preferences read.
   The other 16 sites hold an id already taken from a tenant-scoped read, or (files GC) the row's own tenant. They are defence in depth that the checker can now see, and they are behaviour-preserving: P2025 or count 0 is unreachable for the same-tenant id.
6. note — the restructure is honest. The new helper users/notification-preferences-tenant-bind.helper.ts:13-61 is a byte-equivalent extraction of the BASE users-service branch logic (find own/legacy → claim → update, else create with P2002 → Forbidden). The scanned call count fell 9270 → 9268 because of that extraction: 5 calls plus 1 parents upsert became 4 helper calls. No `where` was moved into a variable to hide it from the checker, and I found no sanctioned-global entry.
7. note — every predicate value is server-derived: requireTenantId(req.user.tenant_id), resolveTenant(userId), profile.tenant_id, and grades dto.tenant_id, which grades-tenant-guard.ts:38 overwrites from the caller's profile.

## Commands (wt at branch tip)
- `node scripts/check-tenancy-invariants.mjs` → exit 0; 505 findings, 183 current / 183 recorded identities (BASE: 529, 207/207); 9268 calls scanned
- `node scripts/check-tenancy-invariants.mjs --selftest` → selftest OK: 38 probe and ratchet cases hold
- Baseline diff BASE..tip: 24 lines removed, 0 added (207 − 24 = 183). tenancy-identity-lifecycle-allowlist.json, PLATFORM_INVARIANTS_SPEC.md and ci-local-gates.sh are unchanged.
- `npx jest` on the 68 changed specs plus specs naming a changed file → Test Suites: 68 passed, 68 total; Tests: 1135 passed, 1135 total
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → PASS (exit 0)
- `tsc --noEmit -p tsconfig.json` with max-old-space-size=6656 → V8 heap OOM twice (exit 134; other verifiers shared the host). With 10240 → exit 0, no diagnostics.
- No suppression, skip/only, `as any` or deleted assertion in the range. The parents.service.spec upsert assertions were re-targeted to findFirst/create with exact wire fields.

## Mutation proofs (each file saved, mutated, run, then copied back; tree clean after)
- Killed:
  - subjects-withdraw.controller.ts:91 → 1 failed
  - billing-upgrade-requests.service.ts:174 → 2 failed
  - files-storage-gc.helper.ts:434 → 2 failed
  - parents-profile.service.ts:126 → 1 failed (new tenancy spec)
  - tenant-bind helper OR filter → 1 failed
  - security-preferences.service.ts:115 → 2 failed
  - alumni-records.service.ts:93 → 1 failed
  - misc-ip-whitelist.service.ts:103 → 1 failed
  - dunning :168+:187 together → 1 failed
- Survived: see finding 1.
- Mutation-run defect (my tooling): my first script lost its save path after `shift`, so several mutants stayed in the tree until I copied them back from the saved copies. The dunning file's save had been overwritten, so I copied the committed blob (`git show HEAD:<path>`) back. Both dunning mutations were then re-run from a clean file. `git status` was clean before typecheck and commit. Each survivor was measured on a clean copy of its own file. Mutants still left in other directories at the time could only have added failures, never hidden one.

## Clause-id / gate collisions
The branch adds no clause id and no gate, so there is nothing to collide.

## Not run here
- Canonical Docker backend verification and the coverage gate: no Docker daemon in this environment.
- OpenAPI freshness: the only controller change is a `where` inside a method body (subjects-withdraw.controller.ts:91). No decorator or DTO changed, so the spec output cannot change; not executed.
- Real-Postgres behaviour of the extended unique-where (`id` + `tenant_id`) on Prisma 7: unit specs only.
