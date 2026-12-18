VERDICT: FIX — the 15 predicate restructures are sound, behaviour-preserving and properly proved, but the branch adds a forbidden `as any` and has no committed report, so the claims cannot be audited against it.

Branch feature/b80-cloud8-ten-partition-1-20261218 @ 820921d0c, BASE 3cb2ce2e9d (ancestor: yes). 3 commits, 34 files, no schema/controller/DTO/gate/spec-clause change.

## Findings
1. backend/src/messages/messages-send.service.spec.ts:444 (should-fix). The new test adds `service.sendMessage(dto as any, …)`. RULES.md forbids adding `as any` ("No suppressions"). The file already has 12 instances at BASE and eslint passes, but that does not excuse a new one. Replace it with a typed dto.
   Evidence: `git diff BASE..BRANCH | grep '^+.*as any'` → `+        service.sendMessage(dto as any, senderId, tenantId),`
2. Missing report (should-fix, process). There is no `docs/evidence/cloud-reports/b80-cloud8-ten-partition-1-20261218.md` on the branch, which RULES.md requires. As a result, the counts of "real fixed / restructured / sanctioned-global" are never stated. In my reading, all 15 are restructures: each write or read follows a tenant- or school-scoped proof of the same row. I found nothing to treat as a real cross-tenant hole, and no sanctioned-global entry was added.
   Evidence: `ls docs/evidence/cloud-reports | grep cloud8` → (none).
3. Baseline (note). The diff has 15 `-` lines and 0 `+` lines. The triage pin, allowlist and gates are untouched. Checker: `514 findings (TENANCY-001=507, TENANCY-002=7); 192 current / 192 recorded identities` (exit 0).
4. Behaviour preservation (note). Checked against callers:
   - timetable-activation.service.ts:64: organizationId is `timetable.organization_id` from the scoped findById (timetable.service.ts:97-101).
   - assessment-policy-supersede.helper.ts:61: `current` came from loadPolicyVersions(tx, tenantId, organizationId).
   - grades-upsert.service.ts:87: the tombstone was found with `tenant_id: data.tenant_id`.
   - alumni-employment.helper.ts:45: correctly goes through `alumni:{tenant_id}`, because alumni_employment.tenant_id is nullable.
   - platform-grant-issue.helper.ts:144: `tenant_id: null` in the read is equivalent to the removed post-read `target.tenant_id !== null` refusal (same ACCESS_GRANT_NOT_FOUND).
5. asset-categories.service.ts:177 (note). The "category in use" count now ignores assets from other tenants that reference this category id. Such cross-tenant FKs should not exist. If one did, delete would now proceed (and could fail on the FK) where it previously returned "in use". I accept this as the intended scoping.
6. Tests (note, good). The new `common/testing/scoped-row-store.spec-helper.ts` honours every `where` key, the way Prisma's extended unique filters do (P2025 on a foreign row). The 9 *.tenancy.spec.ts files are real negative tests: the foreign row stays unchanged.
   The fixture re-key in b78-patrol-platform-binding-race.spec.ts (select.tenant_id → select.status) keeps its meaning. The tenant-bound refusal is re-proved by platform-grant-target.tenancy.spec.ts, which neutralises the mirror.
7. Merge (note). This branch conflicts with tenancy-p0 and tenancy-p2 only in tenancy-invariants-baseline.json. The conflict is mechanical (union of deletions).

## Commands (worktree at the branch tip)
- `node scripts/check-tenancy-invariants.mjs --selftest` → exit 0; `node scripts/check-tenancy-invariants.mjs` → `…192 current / 192 recorded identities; …9270 tenant-scoped calls scanned` exit 0
- `node scripts/check-spec-traceability.mjs` → exit 0; `bash -n scripts/ci-local-gates.sh` → exit 0
- `jest --maxWorkers=3 --runTestsByPath <56 specs: changed + every spec naming a changed source basename>` → `Tests: 1081 passed, 1081 total` exit 0
- `NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json` → exit 0; `eslint <changed backend files>` → exit 0
- No expect() was removed; 4 exact-`where` assertions were re-targeted to include tenant_id. No floor or ratchet was touched. No god-file over cap.

## My mutation proofs (break, then restore by copying the saved file back; the tree was clean afterwards)
- asset-categories.service.ts: dropped `tenant_id` from the count → asset-categories.tenancy.spec `1 failed, 1 passed`. Restored → `2 passed`.
- platform-grant-issue.helper.ts: dropped `tenant_id: null` from the target read → platform-grant-target.tenancy.spec `1 failed, 1 passed`. Restored → `2 passed`.
- timetable-activation.service.ts: dropped `organization_id` from applyUpdate → timetable-activation.tenancy.spec `2 failed, 1 passed`. Restored → `3 passed`.

## Collisions
No clause ids or gate numbers were added, so there is nothing to collide on.

## Not run here
canonical-backend-verification (Docker), the full ci-local-gates.sh, and the full backend jest/coverage run.
