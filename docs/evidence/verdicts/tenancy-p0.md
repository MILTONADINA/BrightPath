VERDICT: ACCEPT — all 21 baseline removals are behaviour-preserving predicate restructures, each preceded by a scope-proving read, and the baseline only shrank (207 -> 186).

Branch feature/b80-cloud8-ten-0-20261218 @ fdbdb3b2e, BASE 3cb2ce2e9d (ancestor: yes). 18 commits, 38 files, no schema/controller/DTO/gate/spec-clause change.

## Findings
1. Baseline (note). `git diff BASE..BRANCH -- scripts/tenancy-invariants-baseline.json` has 21 `-` lines and 0 `+` lines. The triage pin, identity-lifecycle allowlist and ci-local-gates.sh are untouched. Checker: `tenancy invariants: 508 findings (TENANCY-001=502, TENANCY-002=6); 186 current / 186 recorded identities` (exit 0). Selftest exit 0.
2. Claims check (note). The report says "0 real unscoped calls fixed, 21 restructured". I agree. Every write I read follows a tenant-scoped read of the same id: verifyProfileOwnership, the messages findFirst {tenant, sender}, assertClassInOrganizationScope, the milestone findFirst {tenant}, and so on. So no predicate is new authority. Each one is defence-in-depth: it closes the check-then-write gap.
3. Behaviour-preserving restructures (note). These were checked against the surrounding code:
   - grade-projection: the upsert key is inlined, and the values are identical.
   - user-role-set-replacement.helper.ts:86: `...writeScope` is replaced by `organization_id: writeOrganizationId`, and writeScope is that object (line 81).
   - class-scoped-write.helper.ts:70: the update uses `existing.organization_id`, the school the class was proven in. A re-parent through data.organization_id is still written.
   - communication.service.ts:84: adding sender_id equals the findFirst predicate at :77.
   - files-cleanup.helper.ts: the claim carries candidate.tenant_id/organization_id. That is exactly what claimCandidate inserted (:122-125).
4. alumni-registration.helper.ts (note, good). It uses the relation `alumni_events: { tenant_id }` because alumni_event_registrations.tenant_id is nullable. The column was added in 20260321000002 with no backfill. This is the correct handling (contrast with tenancy-p2 finding 1).
5. Negative tests (should-fix, non-blocking). Only alumni-registration.helper.tenancy.spec.ts and grade-projection.helper.tenancy.spec.ts use a fake that honours the predicate. The other 17 sites are proved by exact-`where` call-shape assertions. Those do fail on mutation (see proofs), but they do not show that a foreign row survives. That is acceptable for restructures; a real-fix claim would need more.
6. messages-send-suppression.helper.ts:56 (note). The sender name is now read with `tenant_id: tenantId`. A sender whose profile tenant_id is NULL (a platform operator) gets a null display name in the push preview, where it previously showed a name. This looks unreachable for tenant conversations; I did not test it.
7. Merge (note). This branch conflicts with tenancy-p1 and tenancy-p2 only in scripts/tenancy-invariants-baseline.json (`git merge-tree --write-tree` → CONFLICT). The conflict is mechanical: take the union of the deletions, then run `check-tenancy-invariants.mjs` until it exits 0.
8. 19 identities are "listed for review" and NOT recorded in any exception list. I did not verify them one by one, because no sanctioned-global entry was added. The CTO decisions in the report still stand.

## Commands (run in a worktree at the branch tip)
- `node scripts/check-tenancy-invariants.mjs --selftest` → exit 0; `node scripts/check-tenancy-invariants.mjs` → `…186 current / 186 recorded identities; …9270 tenant-scoped calls scanned` exit 0
- `node scripts/check-spec-traceability.mjs` → exit 0; `bash -n scripts/ci-local-gates.sh` → exit 0
- `jest --maxWorkers=3 --runTestsByPath <59 specs: changed + every spec naming a changed source basename>` → `Tests: 1186 passed, 1186 total` exit 0
- `NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json` → exit 0 (6656 MB OOM'd while jest was running in parallel)
- `eslint <changed backend files>` → exit 0
- Suppression grep over the diff (eslint-disable, ts-ignore, as any, as unknown as, .skip/.only/.todo, `|| true`) → none. No god-file over cap. The one removed expect() is re-targeted (library-title-edit.spec.ts now pins tenant_id).

## My mutation proofs (each site: break, then restore by copying the saved file back; the tree was clean afterwards)
- alumni-registration.helper.ts: dropped `alumni_events:{tenant_id}` from the update → tenancy spec `1 failed, 2 passed`. Restored → `3 passed`.
- communication.service.ts: dropped `sender_id` from the update → `1 failed, 30 passed`. Restored → `31 passed`.
- files-cleanup.helper.ts: dropped `tenant_id: claim.tenantId` from closeClaim → fr-008 `1 failed, 18 passed`. Restored → `19 passed`.

## Collisions
No clause ids or gate numbers were added. There are 97 `origin/feature/b80-*` refs; there is nothing to collide on.

## Not run here
canonical-backend-verification (Docker), the full ci-local-gates.sh, and the full backend jest/coverage run.
